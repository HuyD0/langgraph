# --- Network (all null when enable_vnet_injection = false) ---

output "vnet_id" {
  description = "Resource ID of the VNet, or null when enable_vnet_injection = false"
  value       = var.enable_vnet_injection ? azurerm_virtual_network.this[0].id : null
}

output "public_subnet_id" {
  description = "Resource ID of the public (host) subnet, or null when enable_vnet_injection = false"
  value       = var.enable_vnet_injection ? azurerm_subnet.public[0].id : null
}

output "private_subnet_id" {
  description = "Resource ID of the private (container) subnet, or null when enable_vnet_injection = false"
  value       = var.enable_vnet_injection ? azurerm_subnet.private[0].id : null
}

output "nat_gateway_id" {
  description = "Resource ID of the NAT gateway, or null when the NAT gateway or VNet injection is off"
  value       = local.nat_count == 1 ? azurerm_nat_gateway.this[0].id : null
}

output "nat_public_ip_address" {
  description = "Egress IP of the NAT gateway (for allowlists), or null when the NAT gateway or VNet injection is off"
  value       = local.nat_count == 1 ? azurerm_public_ip.nat[0].ip_address : null
}

# --- Workspace ---

output "workspace_url" {
  description = "Workspace URL with https:// prefix"
  value       = "https://${azurerm_databricks_workspace.this.workspace_url}"
}

output "workspace_id" {
  description = "Azure resource ID of the Databricks workspace"
  value       = azurerm_databricks_workspace.this.id
}

output "workspace_resource_id" {
  description = "Numeric Databricks workspace ID (used by the Databricks provider and for metastore assignment)"
  value       = azurerm_databricks_workspace.this.workspace_id
}

output "managed_resource_group_id" {
  description = "ID of the managed resource group created by Databricks"
  value       = azurerm_databricks_workspace.this.managed_resource_group_id
}

output "access_connector_id" {
  description = "Resource ID of the Databricks Access Connector (for the Unity Catalog storage credential)"
  value       = azurerm_databricks_access_connector.this.id
}

output "access_connector_principal_id" {
  description = "Principal ID of the Access Connector managed identity (for RBAC assignments)"
  value       = azurerm_databricks_access_connector.this.identity[0].principal_id
}

# --- Unity Catalog storage ---

output "uc_storage_account_id" {
  description = "Resource ID of the Unity Catalog storage account"
  value       = azurerm_storage_account.unity_catalog.id
}

output "uc_storage_account_name" {
  description = "Name of the Unity Catalog storage account"
  value       = azurerm_storage_account.unity_catalog.name
}

output "uc_storage_url" {
  description = "abfss:// URL of the Unity Catalog container, for the external location and catalog storage_root"
  value       = format("abfss://%s@%s.dfs.core.windows.net", azurerm_storage_container.unity_catalog.name, azurerm_storage_account.unity_catalog.name)
}
