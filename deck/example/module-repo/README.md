# The workspace module

What a team's Databricks workspace holds, written once: the single-node
compute policy and the SQL warehouses, each with who may use it. The
databricks-service layer of the __DECK_REPO_RUNBOOK_TITLE__ takes it from the
module registry, by a range of versions:

```hcl
module "workspace" {
  source  = "spacelift.io/example-org/__DECK_REPO_MODULE_NAME__/databricks"
  version = "~> 1.0"

  env        = local.env
  warehouses = local.warehouses
  # ... the other inputs: variables.tf
}
```

In a plan, everything this module makes has an address that starts with
`module.workspace.`, for example
`module.workspace.databricks_sql_endpoint.team["dev-data-science"]`.

Each resource type has a file of its own, and each file declares the resource
and its permissions together.

| File | What is in it |
|---|---|
| `variables.tf` | what the module accepts: every attribute a warehouse may carry, each with its type, and the rules for their values |
| `warehouses.tf` | one `databricks_sql_endpoint` per warehouse, and its `databricks_permissions`: the users' group may use it |
| `policy.tf` | the compute policy, and its `databricks_permissions`: who may use it |
| `outputs.tf` | the policy's id, the warehouses' ids and JDBC URLs |
| `tests/` | `terraform test`, with the provider mocked: the rules, and what reaches the provider |
| `CHANGELOG.md` | one entry for each release |

## What a warehouse may carry (1.1.0)

| Attribute | Type | Rule | When a warehouse does not set it |
|---|---|---|---|
| `cluster_size` | string | one of `2X-Small`, `X-Small`, `Small`, `Medium`, `Large`, `X-Large`, `2X-Large`, `3X-Large`, `4X-Large`, `5X-Large` | an error: it is required |
| `auto_stop_mins` | number | 1 to 120 | an error: it is required |
| `max_clusters` | number | 1 to 4 | 1 |
| `tags` | map of strings | none | no tags of its own |

An attribute that is not in this list is not an error. Terraform drops it
when it converts the value to the type in `variables.tf`, so the module never
sees it and the plan says nothing about it. A new option therefore needs a
release of this module that lists it, and a run of each stack that uses that
release.

The rules here protect the module's inputs whatever code calls it. The
__DECK_REPO_RUNBOOK_TITLE__'s service layer checks the same sizes first, in the
words of a team's YAML (its `validations.tf`). The two lists must stay the
same: a size one accepts and the other refuses fails a plan where nobody
expects it.

## A change to this module

1. Change the code, and its tests, on a branch: `terraform init -backend=false && terraform test`.
2. Add an entry to `CHANGELOG.md` under the version the change needs
   (major, minor or patch: the CHANGELOG's first lines say which), open a
   pull request, merge it.
3. Publish the release to the module registry.
4. A minor or patch release reaches every stack whose range allows it, at that
   stack's next run: many teams' workspaces, not only yours. Its plan should
   say `No changes` until an entry asks for something new. A major release
   reaches no stack until the __DECK_REPO_RUNBOOK_TITLE__ asks for its range, by
   pull request: read that branch's plan before the merge.
