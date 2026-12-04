# The workspace module

What a team's Databricks workspace holds, written once: the single-node
compute policy and the SQL warehouses. The databricks-service layer of the
__DECK_REPO_RUNBOOK_TITLE__ calls this module at a version:

```hcl
module "workspace" {
  source = "git::https://github.com/example-org/__DECK_REPO_MODULE_NAME__.git?ref=v0.3.0"

  env        = local.env
  warehouses = local.warehouses
  # ... the other inputs: variables.tf
}
```

In a plan, everything this module makes has an address that starts with
`module.workspace.`, for example
`module.workspace.databricks_sql_endpoint.team["dev-data-science"]`.

| File | What is in it |
|---|---|
| `variables.tf` | what the module accepts: every attribute a warehouse may carry, each with its type, and the rules for their values |
| `warehouses.tf` | one `databricks_sql_endpoint` per warehouse |
| `policy.tf` | the compute policy and who may use it |
| `outputs.tf` | the policy's id, the warehouses' ids and JDBC URLs |
| `tests/` | `terraform test`, with the provider mocked: the rules, and what reaches the provider |
| `CHANGELOG.md` | one entry for each release |

## What a warehouse may carry (0.3.0)

| Attribute | Type | Rule | Left out |
|---|---|---|---|
| `size` | string | one of `2X-Small`, `X-Small`, `Small`, `Medium`, `Large`, `X-Large`, `2X-Large`, `3X-Large`, `4X-Large`, `5X-Large` | an error: it is required |
| `auto_stop_mins` | number | 1 to 120 | an error: it is required |
| `max_clusters` | number | 1 to 4 | 1 |
| `tags` | map of strings | none | no tags of its own |

An attribute that is not in this list is not an error. Terraform leaves it out
when it converts the value to the type in `variables.tf`, so the module never
sees it and the plan says nothing about it. A new option therefore needs a
release of this module that lists it, and code that asks for that release.

## A change to this module

1. Change the code, and its tests, on a branch: `terraform init -backend=false && terraform test`.
2. Add an entry to `CHANGELOG.md`, open a pull request, merge it.
3. Tag the release (`vX.Y.Z`). Nothing has changed anywhere yet.
4. In the __DECK_REPO_RUNBOOK_TITLE__, move `?ref=` to the new tag, by pull request.
   Read the plan of that change before it merges: it shows what the release
   does to an environment.
