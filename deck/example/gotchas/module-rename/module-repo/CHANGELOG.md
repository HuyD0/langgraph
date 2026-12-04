# Changelog

All notable changes to this module are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/): a breaking change to the inputs
or outputs is a major bump, a new optional input is a minor bump.

Releases are git tags (`vX.Y.Z`) consumed as
`source = "git::https://github.com/example-org/__DECK_REPO_MODULE_NAME__.git?ref=vX.Y.Z"`.
A release changes nothing by itself: an environment gets it only once the
code that calls the module asks for the new tag, and its next run plans it.

## [Unreleased]

## [0.4.1] - 2026-12-09

### Fixed

- 0.4.0 renamed the warehouses' resource with no `moved` block, so the plan
  of a stack that moved to it destroyed every warehouse and made it again.
  It was seen in a branch's plan in dev, before any merge; nothing was
  applied. This release adds the block: moving from 0.3.0 changes no
  warehouse.

## [0.4.0] - 2026-12-08

### Changed

- The warehouses' resource is named `warehouse` (it was `team`): a warehouse
  belongs to an entry, not to a team. Inputs and outputs are unchanged.

## [0.3.0] - 2026-11-27

### Added

- `max_clusters` on a warehouse: the most clusters Databricks may start when
  the warehouse is busy, set as the provider's `max_num_clusters`. Optional,
  1 when left out, which is what every warehouse had until now (the value
  was fixed in `warehouses.tf`): code that does not pass it plans no changes.
  At most 4: each extra cluster is billed while it runs.
- Tests for the new attribute: left out, passed through, and refused above 4.

## [0.2.1] - 2026-11-07

### Fixed

- `auto_stop_mins = 0` was accepted. To Databricks 0 means "never stop": the
  warehouse runs, and is billed, until someone stops it. The rule is now 1 to
  120. Unchanged for any value the rule allows.
- A test for the rule.

## [0.2.0] - 2026-11-07

### Added

- SQL warehouses: `warehouses`, a map of objects (`size`, `auto_stop_mins`,
  and optional `tags` for one warehouse alone). One serverless PRO warehouse
  per key, named by its key, with one cluster, tagged with `tags`.
- A rule for `size`: one of the sizes Databricks offers.
- Outputs `warehouse_ids` and `warehouse_jdbc_urls`.
- Tests for the warehouses.

## [0.1.0] - 2026-11-06

### Added

- The single-node compute policy (`<env>-single-node`): single-node clusters
  only, node types from `allowed_node_types`, auto-termination up to
  `max_autotermination_minutes`; `CAN_USE` on it for `user_group`.
- Output `cluster_policy_id`.
- Test suite (`terraform test`, mocked provider).
- CI validates on Terraform 1.5.7 exactly, the version the stacks are
  pinned to in Spacelift.

### Not included (on purpose)

- The Azure side of a workspace (network, storage, the workspace itself): it
  needs the `azurerm` provider and belongs to the databricks-foundation layer.
- The metastore assignment, groups, catalog, schemas and grants: they are the
  same in every workspace and stay in the databricks-service layer.
- Permissions on a warehouse: none are set yet.
