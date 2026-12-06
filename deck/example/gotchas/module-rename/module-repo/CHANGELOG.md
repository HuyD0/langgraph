# Changelog

All notable changes to this module are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/): MAJOR.MINOR.PATCH. A change that
can break the code that calls the module (an input renamed or removed, a
resource renamed) is a major release; a new optional input is a minor
release; a fix that changes nothing else is a patch release.

Each release is published to the module registry, and the code that calls the
module asks for a range of versions, not one:
`source = "spacelift.io/example-org/__DECK_REPO_MODULE_NAME__/databricks"` with
`version = "~> 1.0"`: 1.0 or newer, but not 2.0. Each run of a stack uses the
newest release in its range, so a minor or patch release reaches every stack
that uses the module at that stack's next run, with no change to its code. A
major release reaches no stack until its code asks for the new range.

## [Unreleased]

## [2.0.0] - 2026-12-08

### Changed (breaking)

- The warehouses' resource is named `warehouse` (it was `team`): a warehouse
  belongs to an entry, not to a team. Every warehouse's address in state
  changes, from `module.workspace.databricks_sql_endpoint.team["<name>"]` to
  `module.workspace.databricks_sql_endpoint.warehouse["<name>"]`. A `moved`
  block in `warehouses.tf` tells Terraform so. Inputs and outputs are
  unchanged.

### What to do

- Nothing reaches your stacks by itself: a range such as `~> 1.0` does not
  allow 2.0.0. Ask for the new range, `version = "~> 2.0"`, in the code that
  calls the module, by pull request.
- Read that branch's plan before the merge. Each warehouse should say
  `has moved to`, and the summary should count nothing to add and nothing to
  destroy. A plan that destroys a warehouse means the `moved` block is not
  there: do not confirm it.

## [1.1.0] - 2026-11-27

### Added

- `max_clusters` on a warehouse: the most clusters Databricks may start when
  the warehouse is busy, set as the provider's `max_num_clusters`. Optional:
  a warehouse with no `max_clusters` gets 1, which is what every warehouse
  had until now (the value was fixed in `warehouses.tf`), so code that does
  not pass it plans no changes. At most 4: each extra cluster is billed while
  it runs.
- Tests for the new attribute: not set, passed through, and refused above 4.

## [1.0.0] - 2026-11-07

### Added

- The single-node compute policy (`<env>-single-node`): single-node clusters
  only, node types from `allowed_node_types`, auto-termination up to
  `max_autotermination_minutes`; `CAN_USE` on it for `user_group`.
- SQL warehouses: `warehouses`, a map of objects (`cluster_size`,
  `auto_stop_mins`, and optional `tags` for one warehouse alone). One
  serverless PRO warehouse per key, named by its key, with one cluster, tagged
  with `tags`; and, declared beside it, `CAN_USE` on it for `user_group`.
- Rules: `cluster_size` is one of the sizes Databricks offers;
  `auto_stop_mins` is 1 to 120 (to Databricks 0 means "never stop": the
  warehouse would run, and be billed, until someone stops it).
- Outputs `cluster_policy_id`, `warehouse_ids` and `warehouse_jdbc_urls`.
- Tests (`terraform test`, mocked provider). CI validates on Terraform 1.5.7
  exactly, the version the stacks are pinned to in Spacelift.

### Not included (on purpose)

- The Azure side of a workspace (network, storage, the workspace itself): it
  needs the `azurerm` provider and is the databricks-foundation layer's own
  code.
- The metastore assignment, workspace access, catalog, schemas and grants:
  the same in every workspace, they stay in the databricks-service layer.
- The account's groups: the databricks-account layer makes them.
