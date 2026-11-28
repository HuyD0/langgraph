# ADLS Gen2 account for Unity Catalog managed storage. Only the Azure side
# lives here; the Databricks objects that point at it (storage credential,
# external location, catalog) belong to the databricks-service layer, which
# needs a Databricks provider and the metastore assignment first.

locals {
  # Storage account names: max 24 chars, lowercase alphanumeric only.
  workspace_slug          = lower(replace(replace(var.workspace_name, "-", ""), "_", ""))
  uc_storage_account_name = coalesce(var.uc_storage_account_name, substr("${local.workspace_slug}uc", 0, 24))
}

# Accepted for now: no storage firewall on the UC account. Deny-by-default
# needs a resource-instance rule for the Access Connector AND an IP allowlist
# or private endpoint for whoever runs terraform apply (the container is
# created through the data plane) — without both, apply and Unity Catalog
# access break. Tracked as a hardening gap in the runbook.
#trivy:ignore:AVD-AZU-0012
resource "azurerm_storage_account" "unity_catalog" {
  name                            = local.uc_storage_account_name
  resource_group_name             = var.resource_group_name
  location                        = var.location
  account_tier                    = "Standard"
  account_replication_type        = var.uc_storage_replication_type
  is_hns_enabled                  = true # required for ADLS Gen2 / UC
  https_traffic_only_enabled      = true
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  tags                            = var.tags
}

resource "azurerm_storage_container" "unity_catalog" {
  name                  = "unity-catalog"
  storage_account_id    = azurerm_storage_account.unity_catalog.id
  container_access_type = "private"
}

# --- RBAC: Access Connector → UC storage ---
# Storage Blob Data Contributor is the only role Unity Catalog needs for
# managed tables and checkpoints. Nothing broader (keys, network, config).
resource "azurerm_role_assignment" "ac_uc_blob_contributor" {
  scope                = azurerm_storage_account.unity_catalog.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = azurerm_databricks_access_connector.this.identity[0].principal_id
}
