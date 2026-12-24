#!/bin/sh
# Build the deck's image, start it on this computer, and read the page back from it.
# Run from the repository's top folder, with Docker running:
#
#     sh deploy/deck/check.sh
#
# It prints one line per check and ends with "the deck's image is fine". The container it starts is
# removed again; the image stays, named daily-drill-deck:check (or the name given as the first word).
# The pull-request check (.github/workflows/deck-image.yml) runs this same file.
set -eu

image="${1:-daily-drill-deck:check}"
port="${DECK_CHECK_PORT:-8089}"
name="deck-check-$$"
tmp="$(mktemp -d)"

fail() { echo "FAILED: $1" >&2; exit 1; }
finish() { docker rm -f "$name" >/dev/null 2>&1 || true; rm -rf "$tmp"; }
trap finish EXIT
trap 'exit 130' INT TERM HUP   # Ctrl+C or a cancelled run still cleans up, in every shell

docker build --no-cache -f deploy/deck/Dockerfile -t "$image" .
[ "$(docker image inspect --format '{{.Config.User}}' "$image")" = "101" ] || fail "unexpected runtime user"
# Only this computer can reach it (127.0.0.1). It is kept after it stops, so that its own words
# can be shown if it never starts; "finish" removes it.
docker run -d --name "$name" -p "127.0.0.1:$port:8080" "$image" >/dev/null

url="http://127.0.0.1:$port"
tries=0
until curl -fsS -o /dev/null "$url/" 2>/dev/null; do
    tries=$((tries + 1))
    if [ "$tries" -ge 30 ]; then
        echo "--- what the web server said ---" >&2
        docker logs "$name" >&2 || true
        fail "the web server did not answer within 30 seconds"
    fi
    sleep 1
done
echo "ok: the web server answers at $url/"
docker exec "$name" wget -q --spider http://127.0.0.1:8080/deck.html || fail "container health probe failed"

# 1. The page it serves is, byte for byte, the page the app serves: deck.html inside its wrapper.
python3 src/drill/server/wrapper.py src/drill/content/deck.html > "$tmp/want.html"
curl -fsS --compressed -D "$tmp/headers.txt" -o "$tmp/got.html" "$url/"
cmp -s "$tmp/want.html" "$tmp/got.html" || fail "the page at / is not src/drill/content/deck.html inside its wrapper"
head -c 15 "$tmp/got.html" | grep -q '^<!doctype html>$' || fail "the page does not start with <!doctype html>"
grep -q 'name="viewport" content="width=device-width' "$tmp/got.html" || fail "the page has no phone viewport line"
echo "ok: / is the deck, with its doctype and phone viewport line"

# 2. It arrives squeezed (gzip) and with the protective headers.
header() { grep -i "^$1:" "${2:-$tmp/headers.txt}" | tr -d '\r' | cut -d' ' -f2-; }
[ "$(header content-encoding)" = "gzip" ] || fail "the page was not sent with gzip"
[ "$(header vary)" = "Accept-Encoding" ] || fail "vary is '$(header vary)', expected Accept-Encoding"
[ "$(header content-type)" = "text/html; charset=utf-8" ] || fail "content-type is '$(header content-type)'"
[ "$(header x-content-type-options)" = "nosniff" ] || fail "x-content-type-options is missing"
[ "$(header referrer-policy)" = "no-referrer" ] || fail "referrer-policy is missing"
[ "$(header content-security-policy)" = "frame-ancestors 'none'" ] || fail "content-security-policy is missing"
[ "$(header cache-control)" = "no-cache" ] || fail "cache-control is missing"
[ -z "$(header server | grep '/' || true)" ] || fail "the server header gives the nginx version away"
# Embedded media is already compressed. Check the actual gzip stream through a proxy.
curl -fsS -D "$tmp/via.txt" -o "$tmp/via.gz" -H 'Accept-Encoding: gzip' -H 'Via: 1.1 a-proxy' "$url/"
[ "$(header content-encoding "$tmp/via.txt")" = "gzip" ] || fail "proxy response lacks gzip encoding"
[ "$(header vary "$tmp/via.txt")" = "Accept-Encoding" ] || fail "proxy response lacks Vary: Accept-Encoding"
gzip -dc "$tmp/via.gz" > "$tmp/via.html" || fail "invalid gzip response through a proxy"
cmp -s "$tmp/want.html" "$tmp/via.html" || fail "the page through a proxy differs from the built deck"
[ "$(wc -c < "$tmp/via.gz")" -lt "$(wc -c < "$tmp/want.html")" ] || fail "gzip did not reduce the download"
echo "ok: sent with gzip (through a proxy too) and the protective headers"

# 3. /deck.html is the same page; anything else is not found.
curl -fsS --compressed -o "$tmp/got2.html" "$url/deck.html"
cmp -s "$tmp/want.html" "$tmp/got2.html" || fail "/deck.html is not the same page as /"
for path in /index.html /index.html.gz /50x.html /nope /.env; do
    status="$(curl -s -o /dev/null -w '%{http_code}' "$url$path")"
    [ "$status" = "404" ] || fail "$path answered $status, expected 404"
done
echo "ok: /deck.html is the same page; every other address is not found"

# 4. A browser that already has the page is told "not changed" instead of getting it again.
etag="$(header etag)"
[ -n "$etag" ] || fail "the page has no ETag"
status="$(curl -s -o /dev/null -w '%{http_code}' --compressed -H "If-None-Match: $etag" "$url/")"
[ "$status" = "304" ] || fail "a second ask with the page's ETag answered $status, expected 304"
echo "ok: a second visit gets 'not changed'"

# 5. The web server is not running as root.
uid="$(docker exec "$name" id -u)"
[ "$uid" != "0" ] || fail "the web server runs as root"
echo "ok: the web server runs as user $uid, not root"

# 6. No record is kept of who visited: after all the visits above, the log holds none of them.
visits="$(docker logs "$name" 2>&1 | grep -c '"GET ' || true)"
[ "$visits" = "0" ] || fail "the web server logged $visits visits; access_log must stay off"
echo "ok: no record is kept of who visited"

echo "the deck's image is fine: $image"
