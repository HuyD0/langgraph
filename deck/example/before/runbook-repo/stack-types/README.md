# Stack types

Terraform for each layer of a Databricks environment. A stack's code does not
live in the stack's own repo: before `init`, a Spacelift hook (the
`runbook-context`) clones this repo and copies `stack-types/$STACK_TYPE/*`
into the run's working folder, which is the __DECK_REPO_CONFIG_TITLE__'s
`environments/<env>/` folder.

| `STACK_TYPE` | Layer | Provider | Creates |
|---|---|---|---|
| `databricks-foundation` | Azure | `azurerm` | Resource group and the workspace module (VNet, subnets, NSG, NAT, workspace, Access Connector, UC storage) |
| `databricks-service` | Databricks | `databricks`, account level and workspace level | Metastore assignment, groups and workspace access, storage credential, external location, catalog, schemas, grants, cluster policy, SQL warehouses |

The service layer reads the foundation layer's outputs through Spacelift
dependency output references, which arrive as `TF_VAR_*`. The layers read the
config themselves: each layer's config.tf reads the environment folder's YAML
with `yamldecode`. Nothing is copied into variables, and there are no tfvars files.

Remote state: `backend "azurerm" {}` is empty on purpose. The admin stack
passes the storage account, container and key through `TF_CLI_ARGS_init`, so
one copy of the code serves every environment.

The module pin (`?ref=vX.Y.Z` in `databricks-foundation/main.tf`) is deliberate
and hard-coded: bumping it is a change of its own, by pull request.
