# Consumed by the other layers through Spacelift dependency output references.

output "workspace_url" {
  description = "Workspace URL with https:// prefix"
  value       = "https://${azurerm_databricks_workspace.this.workspace_url}"
}

output "workspace_resource_id" {
  description = "Numeric Databricks workspace ID"
  value       = azurerm_databricks_workspace.this.workspace_id
}

output "workspace_id" {
  description = "Azure resource ID of the workspace"
  value       = azurerm_databricks_workspace.this.id
}

output "access_connector_id" {
  description = "Resource ID of the Databricks Access Connector (for the Unity Catalog storage credential)"
  value       = azurerm_databricks_access_connector.this.id
}

output "uc_storage_url" {
  description = "abfss:// URL of the Unity Catalog container, for the external location and catalog storage_root"
  value       = format("abfss://%s@%s.dfs.core.windows.net", azurerm_storage_container.unity_catalog.name, azurerm_storage_account.unity_catalog.name)
}

output "nat_public_ip_address" {
  description = "Egress IP of the NAT gateway (for allowlists), or null when the NAT gateway or VNet injection is off"
  value       = local.nat_count == 1 ? azurerm_public_ip.nat[0].ip_address : null
}

output "resource_group_name" {
  value = azurerm_resource_group.this.name
}
