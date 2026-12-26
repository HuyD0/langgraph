# Daily Drill on Kubernetes

One container image with the course, the platform deck and the server, and the Kubernetes files to run it.
They are written with Azure Kubernetes Service (AKS) in mind, but use nothing that only Azure has. Nothing
here names a company, a cluster or an address: your values go in a small folder in your own repository.

To host only the platform deck, use [deploy/deck](../deck/README.md) instead: it needs no sign-in or database.

```
browser ──▶ your gateway ──▶ sign-in proxy ──▶ Daily Drill ──▶ Postgres
            (web address)    (who is this?)    (one pod)   └─▶ the model
```

You bring everything except the Daily Drill pod.

## Try it on your computer

```bash
sh deploy/app/check.sh
```

It needs only Docker. It builds the image, starts a small Kubernetes and a Postgres inside Docker, applies
these files and tries them. It takes about three minutes the second time, and removes everything at the end. CI runs the
same script when these files or the server change.

## What you need first

| Piece | What it must do |
|---|---|
| **A sign-in proxy** | Sign people in and pass their email on. Read the next section: the app's safety depends on it |
| **A network policy engine in the cluster** | Enforce `networkpolicy.yaml`. AKS Automatic has one. On AKS Standard it is off unless someone chose one; Microsoft recommends Cilium ([AKS network policies](https://learn.microsoft.com/azure/aks/use-network-policies)) |
| **A gateway** | Give the app its web address. The example uses Gateway API, which must be turned on in the cluster, and the gateway must accept routes from the `daily-drill` namespace. On AKS: [Gateway API with the application routing add-on](https://learn.microsoft.com/azure/aks/app-routing-gateway-api) |
| **A Postgres database** | Keep everyone's progress, for example Azure Database for PostgreSQL. The app makes its own tables, in a schema named `drill`, so its user must be allowed to create a schema |
| **A model** | Any address that speaks the OpenAI chat format. Without one the course still works, but the AI tutor doesn't |
| **A container registry** | Hold the image, for example Azure Container Registry |

## Sign-in: the part to get right

The app **believes** the `x-forwarded-email` header. Whoever can reach the app and set that header can read
and change that person's progress. Two things keep that safe, and you need both:

1. **Only the proxy can reach the app.** `networkpolicy.yaml` lets in only pods labelled
   `app.kubernetes.io/name: sign-in-proxy`, in the same namespace. If your proxy runs somewhere else, change
   that rule in your own folder. Never widen it to the whole cluster.
2. **The proxy throws away any `x-forwarded-email` the browser sent**, then sets its own from the sign-in.

Check both once the app is running (step 4) and the course opens through your proxy, and before you let anyone in:

- **Other pods are kept out.** Copy `k8s/network-check` beside your own folder and give it your namespace and
  image. Then run the commands below. The answer must start with `BLOCKED`. `REACHED THE APP` means nothing
  enforces the policy. Anything else, such as `Forbidden` or an image error, means the check didn't run.

  ```bash
  kubectl apply -k <your network-check folder>
  sleep 40; kubectl -n daily-drill logs outsider
  kubectl -n daily-drill delete pod outsider
  ```
- **The browser can't choose who it is.** Sign in as yourself and open `/api/health` with a tool that also
  sends `x-forwarded-email: someone.else@example.com`. The `owner` in the answer must still be you.

If your company has the app check a signed token itself instead of trusting a header, set `DRILL_IDENTITY`:
see [PORTING.md](../../docs/PORTING.md#sign-in-from-your-own-identity-provider). Put your function in an image
built on top of this one, somewhere on `PYTHONPATH` (`/app/src` is).

## Set it up

**1. Build the image and push it to your registry.** Give each build its own tag. Most AKS nodes are Intel or AMD, so
say so when you build on an Apple computer:

```bash
docker build --platform linux/amd64 -f deploy/app/Dockerfile \
  --build-arg VERSION="$(git rev-parse --short HEAD)" -t <registry>/daily-drill:<tag> .
docker push <registry>/daily-drill:<tag>
```

In a work copy the image includes your company's lessons (`content-packs/internal`), so push it only to a private
registry. The private folders git ignores are left out.

**2. Copy `k8s/example`** to your own private repository. Replace every `example` value: the image, the model, the
gateway and the web address. Then change its `../base` line to one of these:

```yaml
# from GitHub, at the same commit you built the image from
- https://github.com/<owner>/<repository>//deploy/app/k8s/base?ref=<commit>
# or from a checkout next to yours (a relative path: kustomize refuses one that starts with /)
- ../../<checkout>/deploy/app/k8s/base
```

**3. Make the namespace and the secret.** The files expect a secret named `daily-drill`:

| Key | Needed? | Value |
|---|---|---|
| `DRILL_DATABASE_URL` | Yes. The pod won't start without it | `postgresql+psycopg://<user>:<password>@<host>:5432/<database>?sslmode=require` |
| `DRILL_HOSTED_API_KEY` | Only if the model wants a key | The key |

If the password has characters such as `@`, `/` or `%`, percent-encode them. Keep the values in a vault, never in git,
and have a tool make the secret from it. The
[Key Vault add-on for AKS](https://learn.microsoft.com/azure/aks/csi-secrets-store-configuration-options) makes it only
while a pod mounts the vault. So in your own folder, add a `SecretProviderClass` whose `secretObjects` names
`daily-drill`, and a patch that mounts it in the app's Deployment. External Secrets Operator needs no mount.
Changing the secret doesn't restart the app: run `kubectl -n daily-drill rollout restart deploy/daily-drill`.

**4. Look, then apply:**

```bash
kubectl diff -k <your folder>
kubectl apply -k <your folder>
kubectl -n daily-drill rollout status deploy/daily-drill
```

`httproute.yaml` uses Gateway API. Microsoft's support for the older NGINX ingress on AKS ended in November 2026
([ingress in AKS](https://learn.microsoft.com/azure/aks/concepts-network-ingress)). Applying a route doesn't prove the
gateway took it: `kubectl -n daily-drill describe httproute daily-drill` must show `Accepted` as `True`.

## Good to know

- **It runs as one copy, on purpose.** Each person's questions per minute are counted in memory, and the day's
  tokens are added up under a lock that a second copy wouldn't share. One copy means a short pause if its node
  fails. Updates start the new copy before stopping the old one.
- **A database outage pauses the app but doesn't restart it.** It comes back when the database does.
- **Learners' work isn't private, so tell them.** Their progress and the questions they type are saved under
  their email, and anyone who can read the database can see them. The server also has the model write a weekly
  note about each learner for managers. `DRILL_TEAM_SUMMARIES=0` stops the notes, not the saving.
- **Traces are off.** To keep them, set `DRILL_TRACING=1` and `MLFLOW_TRACKING_URI`
  ([SERVER.md](../../docs/SERVER.md#what-gets-measured)). If that server needs a login, put its key in the secret
  and patch the Deployment to pass it on, because the app gets only the two keys above. When tracing can't connect,
  the app carries on and logs `MLflow tracing is off for now`.
- **A daily total covers everyone.** `DRILL_HOSTED_DAILY_TOKENS` is shared by the whole team, so raise it for a
  big one.
- **Outgoing traffic isn't limited**, because these files can't know your database's or model's address.
  Add that rule in your own folder if your company requires it.
- **It fits strict clusters**: not root, a read-only disk apart from `/tmp`, no Linux capabilities, and no key to Kubernetes.

**Not tried yet:** a real AKS cluster, a real sign-in proxy, Azure Database for PostgreSQL, or a gateway carrying real
traffic. `check.sh` covers the rest with stand-ins.
