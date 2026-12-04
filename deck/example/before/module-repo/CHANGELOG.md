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
