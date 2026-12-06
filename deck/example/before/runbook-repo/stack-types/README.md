# Stack types

Terraform for each layer of a Databricks environment. A stack's code does not
live in the stack's own repo: before `init`, a Spacelift hook (the
`runbook-context`) clones this repo and copies `stack-types/$STACK_TYPE/*`
into the run's working folder, which is a config repo's
`environments/<env>/` folder.
Which branch it clones is the stack's own variable `RUNBOOK_REF`, normally
`__DECK_BRANCH__` (the admin wrapper's `stacks.tf`). To see a branch's plan, change it
on one stack, trigger a run, discard the run if it waits for Confirm, and
change it back: every other stack keeps `__DECK_BRANCH__`.

Every team's config repo uses this one repo: each team's stacks copy in the
same code. A change here can reach every team's workspaces at their next run,
not only the one you are working on.

| `STACK_TYPE` | Layer | Provider | Creates |
|---|---|---|---|
| `databricks-account` | Account | `databricks`, account level | The environment's two account groups, and the deployer's place in the admin group |
| `databricks-foundation` | Azure | `azurerm` | Resource group, VNet, subnets, NSG, NAT, workspace, Access Connector, UC storage: all this layer's own code |
| `databricks-service` | Databricks | `databricks`, account level and workspace level | Metastore assignment and workspace access for the groups, storage credential, external location, catalog, schemas, grants; and, through the workspace module, the cluster policy and the SQL warehouses, each with who may use it |

Account, then foundation, then service is the order the layers make sense in,
not one pipeline. Spacelift declares one dependency: the service stack depends
on its environment's foundation stack, which hands it the workspace's outputs
through dependency output references (they arrive as `TF_VAR_*`). The account
stack has its own lifecycle and no declared dependency: the service stack looks
its groups up by name, so a new group is applied there first.

The layers read the config themselves: each layer's `config.tf` reads the
environment folder's YAML with `yamldecode`. Nothing is copied into variables,
and there are no tfvars files.

Remote state: `backend "azurerm" {}` is empty on purpose. The admin stack
passes the storage account, container and key through `TF_CLI_ARGS_init`, so
one copy of the code serves every environment.

## The workspace module

The service layer does not make the cluster policy or a SQL warehouse itself.
It reads each team's `warehouses.yml` (`databricks-service/config.tf`, which
also gives a key that an entry does not set its default), checks the entries
(`databricks-service/validations.tf`, whose messages name the file and the
entry) and hands the result to the workspace module of the
__DECK_REPO_MODULE_TITLE__ (`module "workspace"` in `databricks-service/main.tf`).
The module lists what a warehouse may carry and checks the values again (its
`variables.tf`), and makes the warehouse and who may use it (its
`warehouses.tf`). In a plan, what it makes has an address that starts with
`module.workspace.`.

The module comes from the module registry by a range of versions
(`version = "~> 1.0"` in `databricks-service/main.tf`): each run uses the
newest release in the range. A minor or patch release reaches every stack at
its next run, every team's, with no change here; its plan should say
`No changes`. A major release (2.0) reaches no stack until this line asks for
it, by pull request: read that branch's plan before the merge.
