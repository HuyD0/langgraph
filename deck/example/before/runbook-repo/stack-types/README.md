# Stack types

Terraform for each layer of a Databricks environment. A stack's code does not
live in the stack's own repo: before `init`, a Spacelift hook (the
`runbook-context`) clones this repo and copies `stack-types/$STACK_TYPE/*`
into the run's working folder, which is the __DECK_REPO_CONFIG_TITLE__'s
`environments/<env>/` folder.
Which branch it clones is the stack's own variable `RUNBOOK_REF`, normally
`__DECK_BRANCH__` (the admin wrapper's `stacks.tf`). To see a branch's plan, change it
on one stack, trigger a run, discard the run if it waits for Confirm, and
change it back: every other stack keeps `__DECK_BRANCH__`.

| `STACK_TYPE` | Layer | Provider | Creates |
|---|---|---|---|
| `databricks-foundation` | Azure | `azurerm` | Resource group, VNet, subnets, NSG, NAT, workspace, Access Connector, UC storage: all this layer's own code |
| `databricks-service` | Databricks | `databricks`, account level and workspace level | Metastore assignment, groups and workspace access, storage credential, external location, catalog, schemas, grants; and, through the workspace module, the cluster policy and the SQL warehouses |

The service layer reads the foundation layer's outputs through Spacelift
dependency output references, which arrive as `TF_VAR_*`. The layers read the
config themselves: each layer's config.tf reads the environment folder's YAML
with `yamldecode`. Nothing is copied into variables, and there are no tfvars files.

Remote state: `backend "azurerm" {}` is empty on purpose. The admin stack
passes the storage account, container and key through `TF_CLI_ARGS_init`, so
one copy of the code serves every environment.

## The workspace module

The service layer does not make the cluster policy or a SQL warehouse itself.
It reads each team's `warehouses.yml` (`databricks-service/config.tf`, which
also gives a key that was left out its default) and hands the result to the
workspace module of the __DECK_REPO_MODULE_TITLE__ (`module "workspace"` in
`databricks-service/main.tf`). The module lists what a warehouse may carry and
the rules for the values (its `variables.tf`) and makes the warehouse (its
`warehouses.tf`). In a plan, what it makes has an address that starts with
`module.workspace.`.

The module pin (`?ref=v0.2.1` in `databricks-service/main.tf`) is deliberate
and hard-coded: moving it is a change of its own, by pull request. A release of
the module changes nothing until the pin moves; read the branch's plan before
that merge.
