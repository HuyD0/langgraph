# The deck's website, in Terraform

Makes the public website for [the platform deck](../../deploy/deck/README.md) on Azure Container Apps, and the
identity GitHub uses to deploy each new deck to it. Nothing here holds data or a secret.

| It makes | Why |
|---|---|
| A resource group | Everything below is in it, so one command removes it all |
| An express Container Apps environment | Sleeps when nobody visits. Keeps no logs, so there are none to pay for |
| A container app | The deck, at most one small copy |
| An identity for GitHub, with no password | Azure trusts this repository's `main` branch, and only to change this one app |

Anyone with the address can open the site. Don't put a work copy's own deck here.

It costs nothing while asleep. Awake, it uses the subscription's free monthly amount first:
[what it costs](../../deploy/deck/README.md#what-it-costs).

**Express mode has no custom domains** ([what it supports](https://learn.microsoft.com/azure/container-apps/express-overview)).
The address is one Azure makes up, and it changes if the environment is rebuilt.

## Set it up

You need Terraform 1.9 or newer, the Azure CLI, and the right to hand out roles in the subscription (Owner, for
example). The [deck's image](../../deploy/deck/README.md#1-get-the-image) must be published and public.

**1. Fill in your own values.** Git ignores both copies:

```bash
cd infra/deck
cp terraform.tfvars.example terraform.tfvars
cp backend.hcl.example backend.hcl      # where the state is kept; you need Storage Blob Data Contributor there
```

For the image's digest: `docker buildx imagetools inspect ghcr.io/<name>/daily-drill-deck:latest`.

**2. Build it.** Terraform shows its plan and waits for you to type `yes`:

```bash
az login
terraform init -backend-config=backend.hcl
terraform apply
terraform output -raw url      # open this
```

**3. Send new decks there.** Until you do this, GitHub keeps deploying wherever it did before:

```bash
terraform output -json github_variables | python3 -c '
import json, subprocess, sys
for name, value in json.load(sys.stdin).items():
    subprocess.run(["gh", "variable", "set", name, "--body", value], check=True)'
gh workflow run deck-image.yml --ref main
```

The run's Summary page says "The deck is deployed", with the address.

## Moving from a site made by hand

Do the three steps above first. The old site keeps running until you remove it. When the new one works, delete
the old container app and its deploy identity by name, not their resource group if anything else lives there.
A learner's place and answers are saved in their browser for one address, so they start again at the new one.

## Good to know

- **The image is GitHub's to change.** Terraform sets it only when it makes the app, and ignores it after that.
- **To remove it all:** delete the `AZURE_CLIENT_ID` variable in GitHub, so the workflow stops deploying, then
  `terraform destroy`.
- **Tests** build nothing and sign in to nothing: `terraform init -backend=false && terraform test`.
