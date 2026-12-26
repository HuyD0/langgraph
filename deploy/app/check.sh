#!/bin/sh
# Builds the image and tries it, with the real Kubernetes files, in a throwaway cluster:
#
#     sh deploy/app/check.sh
#
# Needs only Docker. The cluster is k3s, a small complete Kubernetes, running inside one container,
# with a Postgres beside it. Everything is removed at the end, and your own kubectl settings are never read.
# KEEP=1 leaves it running, to look around in: docker exec -it drill-check-k3s kubectl get pods -A
set -eu
cd "$(dirname "$0")/../.."

k3s_image="rancher/k3s:v1.35.12-k3s1@sha256:e3b28e9af06f7e25ca4a056d340ef52ca43d47f85b68455b723d72ef4e96a49a"
postgres_image="postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325"
net=drill-check; k3s=drill-check-k3s; pg=drill-check-postgres
tmp="$(mktemp -d)"

clean() {
    docker rm -fv "$k3s" "$pg" >/dev/null 2>&1 || true
    docker network rm "$net" >/dev/null 2>&1 || true
}
finish() {
    code=$?
    if [ "$code" != 0 ] && docker inspect "$k3s" >/dev/null 2>&1; then
        echo "--- what the cluster says" >&2
        kube get pods -o wide >&2 || true
        kube describe pod -l app.kubernetes.io/name=daily-drill 2>/dev/null | tail -25 >&2 || true
        kube logs deploy/daily-drill --tail=40 >&2 || true
    fi
    [ "${KEEP:-}" = 1 ] || clean
    rm -rf "$tmp"
    exit "$code"
}
fail() { echo "FAILED: $1" >&2; exit 1; }
kube() { docker exec "$k3s" kubectl -n daily-drill "$@"; }

# until_ok <seconds> <what it is waiting for> <command...>
until_ok() {
    left="$1"; what="$2"; shift 2
    until "$@" >/dev/null 2>&1; do
        left=$((left - 2)); [ "$left" -gt 0 ] || fail "gave up waiting: $what"
        sleep 2
    done
}

# ask <pod> <email, or - for none> <method> <path> [json]: prints the status, then the answer.
ask() {
    kube exec "$1" -- python -c '
import sys, urllib.error, urllib.request
_, who, method, path, *body = sys.argv
headers = {"content-type": "application/json", **({} if who == "-" else {"x-forwarded-email": who})}
data = body[0].encode() if body else None
request = urllib.request.Request("http://daily-drill" + path, data, headers, method=method)
try:
    with urllib.request.urlopen(request, timeout=20) as answer:
        print(answer.status, answer.read().decode())
except urllib.error.HTTPError as refused:
    print(refused.code, refused.read().decode())
' "$2" "$3" "$4" ${5+"$5"}
}
blocked() {
    kube exec stranger -- python -c '
import socket, sys
try:
    socket.create_connection(("daily-drill", 80), timeout=4)
except TimeoutError:
    sys.exit(0)
except ConnectionRefusedError:
    sys.exit(0)
sys.exit(1)'
}
ready() { [ "$(kube get deploy daily-drill -o 'jsonpath={.status.readyReplicas}')" = 1 ]; }
not_ready() { ! ready; }

clean
trap finish EXIT
trap 'exit 1' INT TERM

echo "building the image..."
docker build -q -f deploy/app/Dockerfile --build-arg VERSION="$(git rev-parse --short HEAD 2>/dev/null || echo check)" -t daily-drill:check . >/dev/null

# 1. What the image is, before Kubernetes adds anything.
[ "$(docker run --rm daily-drill:check id -u)" = 10001 ] || fail "the image runs as root"
left="$(docker run --rm daily-drill:check sh -c 'ls -d .git .env* .databricks* tests docs .drill 2>/dev/null; command -v uv' || true)"
[ -z "$left" ] || fail "the image holds files it should not: $left"
echo "ok: the image does not run as root, and holds no git history, settings file or tests"

# 2. A cluster, and a database outside it.
docker network create "$net" >/dev/null
password="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
docker run -d --name "$pg" --network "$net" -e POSTGRES_PASSWORD="$password" -e POSTGRES_DB=drill "$postgres_image" >/dev/null
docker run -d --name "$k3s" --network "$net" --privileged --tmpfs /run --tmpfs /var/run "$k3s_image" \
    server --disable=traefik,servicelb,metrics-server,local-storage >/dev/null
until_ok 120 "the cluster to start" docker exec "$k3s" kubectl get --raw /readyz
until_ok 60 "the database to start" docker exec "$pg" pg_isready -h 127.0.0.1 -U postgres
docker save daily-drill:check | docker exec -i "$k3s" ctr images import - >/dev/null
docker cp -q deploy/app/k8s "$k3s:/k8s"
docker exec "$k3s" sed -i -e "s|registry.example.com/||" -e "s|\"0000000\"|check|" /k8s/network-check/kustomization.yaml

# 3. With no secret the app must not start, because it would save progress on a disk that is wiped.
docker exec "$k3s" kubectl apply -k /k8s/test >"$tmp/apply.txt"
until_ok 90 "the pod to be refused without its secret" sh -c \
    "docker exec $k3s kubectl -n daily-drill get pods -l app.kubernetes.io/name=daily-drill -o jsonpath='{.items[*].status.containerStatuses[*].state.waiting.reason}' | grep -q CreateContainerConfigError"
echo "ok: without the database's address the app does not start"

# 4. With it, the app starts under Kubernetes' strictest pod rules, and saves to Postgres.
pg_ip="$(docker inspect "$pg" --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}')"
kube create secret generic daily-drill "--from-literal=DRILL_DATABASE_URL=postgresql+psycopg://postgres:$password@$pg_ip:5432/drill" >/dev/null
kube wait --for=condition=Ready pod/sign-in-proxy pod/stranger pod/model --timeout=120s >/dev/null
kube rollout status deploy/daily-drill --timeout=180s >/dev/null || fail "the app did not start"
health="$(ask sign-in-proxy - GET /api/health)"
case "$health" in *'"store":"postgresql"'*) ;; *) fail "not saving to Postgres: $health" ;; esac
case "$health" in *'"hosted":"stand-in"'*) ;; *) fail "the model's settings did not arrive: $health" ;; esac
case "$(ask sign-in-proxy - GET /)" in "200 "*"</html>"*) ;; *) fail "the course page did not load" ;; esac
echo "ok: the app starts, saves to Postgres and serves the course"

# 5. Who may ask: nobody unnamed, each person sees only their own, and only the proxy gets through.
doc=/api/docs/data/users/check/progress
case "$(ask sign-in-proxy - GET $doc)" in "401 "*) ;; *) fail "a request that names nobody was answered" ;; esac
case "$(ask sign-in-proxy ana@example.com PUT $doc '{"mark":"ana-was-here"}')" in "200 "*) ;; *) fail "progress was not saved" ;; esac
case "$(ask sign-in-proxy ana@example.com GET $doc)" in *ana-was-here*) ;; *) fail "saved progress did not come back" ;; esac
case "$(ask sign-in-proxy ben@example.com GET $doc)" in *ana-was-here*) fail "one person can read another's progress" ;; "200 "*) ;; *) fail "the second person got no answer" ;; esac
until_ok 40 "the network policy to keep other pods out" blocked
# The pod the README has people run must tell the two cases apart.
outsider() {
    docker exec "$k3s" kubectl apply -k /k8s/network-check >/dev/null
    until_ok 60 "the outsider pod to say: $1" sh -c "docker exec $k3s kubectl -n daily-drill logs outsider | grep -q '^$1'"
    kube delete pod outsider >/dev/null
}
outsider "BLOCKED"
kube delete networkpolicy daily-drill >/dev/null
outsider "REACHED THE APP"
docker exec "$k3s" kubectl apply -k /k8s/test >/dev/null
until_ok 40 "the network policy to work again" blocked
echo "ok: people must be named, see only their own progress, and other pods can't get in"

# 6. The tutor answers through the model it was given.
case "$(ask sign-in-proxy ana@example.com POST /api/ask '{"prompt":"In one sentence, what is a token?"}')" in
    *"small piece of text"*) ;; *) fail "the tutor did not answer" ;; esac
echo "ok: the tutor answers"

# 7. Progress outlives the pod.
kube delete pod -l app.kubernetes.io/name=daily-drill --timeout=90s >/dev/null
kube rollout status deploy/daily-drill --timeout=180s >/dev/null
case "$(ask sign-in-proxy ana@example.com GET $doc)" in *ana-was-here*) ;; *) fail "progress was lost with the pod" ;; esac
echo "ok: a new pod still has everyone's progress"

# 8. A database outage takes the app out of service without restarting it, and it comes back by itself.
docker stop -t 5 "$pg" >/dev/null
until_ok 120 "the app to stop taking people while the database is down" not_ready
sleep 60  # three rounds of the restart check
restarts="$(kube get pods -l app.kubernetes.io/name=daily-drill -o 'jsonpath={.items[0].status.containerStatuses[0].restartCount}')"
[ "$restarts" = 0 ] || fail "a database outage restarted the app $restarts times"
docker start "$pg" >/dev/null
[ "$(docker inspect "$pg" --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}')" = "$pg_ip" ] || fail "the test's database came back at another address"
until_ok 120 "the app to come back after the database did" ready
case "$(ask sign-in-proxy ana@example.com GET $doc)" in *ana-was-here*) ;; *) fail "progress was lost in the outage" ;; esac
echo "ok: a database outage pauses the app, and it comes back by itself"

echo "the app's image and Kubernetes files are fine"
