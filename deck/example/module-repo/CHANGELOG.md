# Changelog

All notable changes to this module are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/): a breaking change to the inputs
or outputs is a major bump, a new optional input is a minor bump.

Releases are git tags (`vX.Y.Z`) consumed as
`source = "git::https://github.com/example-org/__DECK_REPO_MODULE_NAME__.git?ref=vX.Y.Z"`.

## [Unreleased]

## [0.3.0] - 2026-11-27

### Added

- `enhanced_security_monitoring_enabled` (default `false`, so the 0.2.1 shape
  is unchanged: no `enhanced_security_compliance` block is sent and an
  existing workspace plans no changes). When `true` the workspace gets
  enhanced security monitoring (a hardened compute image with antivirus and
  file-integrity monitoring on classic compute), updated in place; running
  clusters pick it up at their next start. It adds a usage-based add-on to the
  workspace's bill. Premium SKU only: a precondition on the workspace stops
  the plan for any other `sku`.
- Tests for the new input: off by default, on, and refused without premium.

### Not included (on purpose)

- The other settings of `enhanced_security_compliance`. Turning
  `compliance_security_profile_enabled` off again forces a new workspace.

## [0.2.1] - 2026-11-07

### Fixed

- `enable_vnet_injection = false` failed at apply with
  `DefaultStorageFirewallOnlySupportedForvNetInjectedWorkspaces`. The default
  storage firewall and its `access_connector_id` are now only set with VNet
  injection. Unchanged when `enable_vnet_injection = true`. Mock-provider tests
  can't catch this kind of Azure API rule; it was found on the first real apply.

## [0.2.0] - 2026-11-07

### Added

- `enable_vnet_injection` (default `true`, so the 0.1.0 shape is unchanged).
  When `false` the workspace uses a Databricks-managed VNet: no VNet,
  subnets, NSG, associations, NAT gateway or public IP are created,
  `enable_nat_gateway` is ignored, `network_security_group_rules_required`
  is left unset, and `vnet_id`, `public_subnet_id`, `private_subnet_id`,
  `nat_gateway_id` and `nat_public_ip_address` return `null`.
  `no_public_ip` (Secure Cluster Connectivity) applies in both modes.
- Tests for the managed-VNet mode and for the new precondition.

### Changed

- `vnet_cidr` is now optional (default `null`). It must be set when
  `enable_vnet_injection = true`; a precondition on the VNet reports this
  (variable validations cannot reference other variables before
  Terraform 1.9).

## [0.1.0] - 2026-11-06

### Added

- VNet-injection network: VNet, delegated host/container subnets with
  `default_outbound_access_enabled = false`, one NSG associated with both.
- NAT gateway (Standard SKU, one static Standard public IP) attached to both
  subnets, behind `enable_nat_gateway` (default `true`) so an idle
  workspace can drop its main cost.
- Azure Databricks workspace with Secure Cluster Connectivity and the
  Access Connector it uses for Unity Catalog.
- ADLS Gen2 storage account + `unity-catalog` container for Unity Catalog
  managed storage, with `Storage Blob Data Contributor` for the Access
  Connector identity.
- Input validations for `workspace_name`, `vnet_cidr` (/16–/23), `sku`,
  NAT idle timeout, storage account name and replication type.
- Test suite (`terraform test`, mocked provider).
- CI validates on Terraform 1.5.7 exactly, the version the stacks are
  pinned to in Spacelift.

### Not included (on purpose)

- Front-end / back-end Private Link: adds private endpoints and DNS zones;
  planned behind a flag in a later minor version.
- Resource group: passed in, never created, so the config stack owns its
  lifecycle.
- Databricks-side Unity Catalog objects (metastore assignment, storage
  credential, external location, catalog): they need a Databricks provider
  and belong to the databricks-service layer.
