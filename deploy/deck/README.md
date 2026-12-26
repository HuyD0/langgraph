# The platform deck on its own, in a container

The deck ("The platform, one ticket at a time") is one web page. This folder turns it into a small
container image: the page behind a web server, and nothing else. Use it to put the deck on a host
such as [Azure Container Apps](https://learn.microsoft.com/azure/container-apps/overview) without
running the whole Daily Drill server.

| File | What it is |
|---|---|
| `Dockerfile` | Makes the page (the same one the app serves at `/deck.html`) and puts it behind nginx, a small web server |
| `Dockerfile.dockerignore` | Limits the build to the deck, its course styling, the wrapper and server settings |
| `nginx.conf` | The web server's settings: the page at `/` and `/deck.html`, on port 8080 |
| `check.sh` | Builds the image, starts it and reads the page back |

The wrapper embeds the artwork and the silent train loop from
`src/drill/server/scenes/cab.mp4` in the same page. The browser can play the
cab locally without a separate video endpoint.
First Train uses the courier in `src/drill/server/scenes/courier.webp` and
shares the reviewer painting with Friday’s practice. The three recordings
and `mouth.json` in `src/drill/server/scenes/first-train/` travel together.
The timing file tells the portrait when Nao speaks. Keep all four files in
the Dockerfile and its matching ignore file.
Night Watch uses that courier, the reviewer and the empty track, plus
`src/drill/server/scenes/switchboard.webp`. The labels, controls and train
are drawn by the game. Keep the board in both Docker build lists.
Friday’s practice uses three additional paintings in `src/drill/server/scenes/`
and the dialogue clips under `friday/`. Keep each clip in the Dockerfile and
its matching ignore file so the exercise works offline with the same voices.

## What to know first

- The build needs the Alpine package repositories or an approved mirror. Both stages
  apply package updates. Build with `--no-cache`, scan the resulting image and promote
  that same digest. The web server runs as UID 101 and checks `/deck.html` on port 8080.

- **Anyone with the address can open it.** There is no sign-in. The deck is already public in this
  repository, so nothing new is shown. A deck built with a work copy's own words is different:
  don't host that one this way.
- **Nothing is saved on the server.** The thumbs under each question don't show here. A learner's place and answers stay in their own browser, and
  the web server keeps no record of who visited.
- **You create it once, with your own Azure sign-in.** After that, a merge to `main` can deploy
  each new deck by itself, if you give the repository a narrow Azure identity (see
  "Deploy on every merge" below). No password or key is stored in GitHub for that.
- **The last card's "Practise in Daily Drill" link leads nowhere here.** In the app it opens the
  platform track. On its own, the deck has no Daily Drill beside it.

## Private build from a work copy

Keep a deck with internal words behind your organization's access controls. The web server
in this image has no sign-in. Do not use the public hosting instructions below for it.

First [build the internal deck](../../docs/PORTING.md#keeping-the-work-copy-in-step) from the same
checkout as the full app. From the repository root, use a new directory for each build.

```sh
python3 deploy/deck/context.py .drill/deck-build
(cd .drill/deck-build && sh ../../deploy/deck/check.sh daily-drill-deck:private-check)
```

The first command requires the work copy's `UPSTREAM`, pack, words and generated deck. It
checks the deck against its sources, then copies the Dockerfile and its allowed inputs into
the new folder with the internal page in place of the public page. No other pack files go
to Docker. The second command builds and tests a local image on port 8089. Neither command
publishes an image. Keep the build folder, image and cache private.

For a private deployment, build from that folder and pin the resulting image by digest.
Compare its page at `/` with the full app's `/deck.html` after decompression. The default
Docker build from the repository root always uses the public deck.

## What it costs

Azure Container Apps' Consumption plan gives each subscription a free amount every month: the
first 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests
([Billing in Azure Container Apps](https://learn.microsoft.com/azure/container-apps/billing)).

With the settings in step 3 (a quarter of a CPU, half a GiB of memory, at most one copy), that
free amount works out to about 200 hours a month of the deck being awake. It goes to sleep about
five minutes after the last visit, and a sleeping app uses none of the free amount. The first
visit after a sleep is slow: it can take ten seconds or more while Azure starts the deck again.

Three things can still cost money:

- **The deck being awake for more than about 200 hours in a month.** Anyone with the address can
  visit, robots too. Past the free amount Azure does not stop the app. It charges for the extra time.
- **Other apps.** Every app in the same subscription shares the one free amount.
- **Logs.** The logs an environment keeps (a Log Analytics workspace) are billed on their own.

To be told if it ever starts to cost,
[create a budget](https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets)
with a small amount and your email address. A budget only sends an email. It does not stop the
app. Also look at **Cost analysis** in the Azure portal after a few days.

## Reading the commands

In the commands below, swap each `<...>` for your own value, and leave out the `<` and `>`.

## 1. Get the image

When a change to the deck is merged into `main`, the **deck image** workflow
(`.github/workflows/deck-image.yml`) builds the image and publishes it to GitHub's container
registry (where GitHub keeps images). It has two names:

    ghcr.io/<github name>/daily-drill-deck:latest
    ghcr.io/<github name>/daily-drill-deck:<tag>

`<github name>` is your GitHub name in lower case. The first name always means the newest deck.
The second is one exact deck: its tag is the commit and the run's number.

To see both names written out: open the repository's **Actions** tab, click **deck image** in the
list on the left, then click the newest run on `main` with a green tick. Its **Summary** page says
"The deck's image is published", with the names under it. A pull request's run only checks the
image: it publishes nothing and shows no name.

No run on `main` yet, or you want a new image without a new change? On that same page click
**Run workflow**, leave the branch on `main`, and click the green **Run workflow** button.

## 2. Let Azure read the image (once)

A new image on GitHub starts **private**, even when the repository is public. Pick one:

- **Make it public** (simplest). On GitHub: your profile, **Packages**, `daily-drill-deck`,
  **Package settings**, then under **Danger Zone**, **Change visibility**, **Public**.
  This cannot be undone: a public package can't be made private again.
- **Keep it private.** Make a GitHub token that can only read packages:
  [a classic token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#creating-a-personal-access-token-classic)
  with only `read:packages` ticked. In the terminal, type `read -s GHCR_TOKEN`, press Enter, paste
  the token and press Enter again (nothing shows; this keeps the token out of the terminal's
  history). Then add these to the `create` command in step 3:
  `--registry-server ghcr.io --registry-username <github name> --registry-password "$GHCR_TOKEN"`.
  When the token's date passes, Azure can no longer fetch the image and the deck stops opening.
  Make a new token, do the `read -s GHCR_TOKEN` step again, then run
  `az containerapp registry set --name deck --resource-group <group> --server ghcr.io --username <github name> --password "$GHCR_TOKEN"`.

## 3. Create the container app (once)

**Prefer Terraform?** [infra/deck](../../infra/deck/README.md) makes the app and the identity that deploys to it, with a
public image. It replaces this step and "Deploy on every merge" below, and one command removes it all.
To do it by hand instead, carry on here.

You need the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli). Sign in. A
browser window opens:

    az login

It ends by asking which subscription to use. Press Enter to keep the one marked `*`, or type the
number of the one your environment is in and press Enter. Then list the environments you already
have:

    az containerapp env list --output table

The table shows each environment's name and its resource group. An empty table when you know you
have an environment means you are in another subscription: `az account list --output table` shows
them, `az account set --subscription "<its name>"` switches, then list again.

With those two names:

    az containerapp create \
      --name deck \
      --resource-group <group> \
      --environment <environment> \
      --image ghcr.io/<github name>/daily-drill-deck:latest \
      --ingress external \
      --target-port 8080 \
      --min-replicas 0 \
      --max-replicas 1 \
      --cpu 0.25 \
      --memory 0.5Gi \
      --query properties.configuration.ingress.fqdn \
      --output tsv

The last two lines make it print the deck's address. Open `https://<that address>/` on your phone.

**If `create` stops with an error about the image**

- It says `UNAUTHORIZED` or `DENIED`: Azure is not allowed to read the image. Do step 2, then run
  the same `create` command again.
- It says `manifest unknown` or `not found`: the image line is wrong. Copy the name again from the
  run's Summary page (step 1), then run `create` again.

Running `create` again is safe: it does not make a second app.

No environment at all yet? `az containerapp up` makes one (and a resource group and a Log
Analytics workspace) in one command:
[Deploy with az containerapp up](https://learn.microsoft.com/azure/container-apps/containerapp-up).

## 4. A newer deck

**Nothing to do.** Each time the app wakes up, Azure fetches the newest image called `latest`
([Microsoft's note on this](https://learn.microsoft.com/azure/container-apps/managed-identity-image-pull)).
The app goes to sleep about five minutes after the last visit, so a newly published deck shows on
the first visit after that.

To switch right now instead of waiting for a sleep, give the app the exact name from the run's
Summary page (step 1):

    az containerapp update \
      --name deck \
      --resource-group <group> \
      --image ghcr.io/<github name>/daily-drill-deck:<tag>

The app then stays on that exact deck. To follow the newest again, run the same command with
`latest` in place of the tag.

To see which image the app runs now:

    az containerapp show --name deck --resource-group <group> --query "properties.template.containers[0].image" --output tsv

Forgot the group's name or the deck's address? `az containerapp list --output table` shows both.

## Deploy on every merge (optional, set up once)

With this set up, each merge to `main` that changes the deck publishes the image, points the
container app at that exact image, and reads the page back from the app's address. The run's
Summary page then says "The deck is deployed". Without it, the deploy job is skipped and step 4
above still works.

GitHub signs in to Azure with its own short-lived token (OIDC). Azure trusts that token only from
this repository's `main` branch, and the identity it signs in as may change the deck's container
app and nothing else.

1. Make the identity, trust `main`, and let it change only the deck's app. Put your GitHub name
   and repository (as GitHub writes them) in place of `<owner>/<repo>`:

       az identity create --name deck-deployer --resource-group <group>
       az identity federated-credential create --identity-name deck-deployer --resource-group <group> \
         --name github-main --issuer https://token.actions.githubusercontent.com \
         --subject repo:<owner>/<repo>:ref:refs/heads/main --audiences api://AzureADTokenExchange
       az role assignment create --role Contributor \
         --assignee-object-id "$(az identity show --name deck-deployer --resource-group <group> --query principalId --output tsv)" \
         --assignee-principal-type ServicePrincipal \
         --scope "$(az containerapp show --name deck --resource-group <group> --query id --output tsv)"

2. Give the repository the names it needs. These are ids, not secrets, so they go in as
   repository **variables** (Settings, Secrets and variables, Actions, Variables), or with `gh`:

       gh variable set AZURE_CLIENT_ID --body "$(az identity show --name deck-deployer --resource-group <group> --query clientId --output tsv)"
       gh variable set AZURE_TENANT_ID --body "$(az account show --query tenantId --output tsv)"
       gh variable set AZURE_SUBSCRIPTION_ID --body "$(az account show --query id --output tsv)"
       gh variable set DECK_RESOURCE_GROUP --body "<group>"

   Add `DECK_APP` too if the app is not called `deck`.

3. Try it: Actions, **deck image**, **Run workflow** on `main`.

To stop deploying by itself, delete the `AZURE_CLIENT_ID` variable. To take the access away for
good: `az identity delete --name deck-deployer --resource-group <group>`.

## Optional: try it on your computer

1. Start [Docker Desktop](https://docs.docker.com/get-started/get-docker/).
2. In the repository's top folder, build the image and check it. The last line it prints is
   "the deck's image is fine":

       sh deploy/deck/check.sh

   The check also requests the page through a simulated proxy, unpacks the gzip response
   and compares it with the built deck. The embedded movie and voices are already compressed,
   so the percentage saved varies with the media in the page.

3. Start it. Only this computer can open it:

       docker run --rm -p 127.0.0.1:8080:8080 daily-drill-deck:check

4. Open http://localhost:8080/ in your browser.
5. To stop it, press Ctrl+C in the terminal.

## Take it down

    az containerapp delete --name deck --resource-group <group>

This removes the app only. The environment and anything else in the resource group stay.
