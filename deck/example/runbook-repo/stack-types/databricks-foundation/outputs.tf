# Consumed by the databricks-service stack through Spacelift dependency output
# references (each becomes TF_VAR_<name> there). Keep the names stable.

output "workspace_url" {
  value = module.workspace.workspace_url
}

output "workspace_resource_id" {
  description = "Numeric Databricks workspace ID"
  value       = module.workspace.workspace_resource_id
}

output "workspace_id" {
  description = "Azure resource ID of the workspace"
  value       = module.workspace.workspace_id
}

output "access_connector_id" {
  value = module.workspace.access_connector_id
}

output "uc_storage_url" {
  value = module.workspace.uc_storage_url
}

output "nat_public_ip_address" {
  value = module.workspace.nat_public_ip_address
}

output "resource_group_name" {
  value = azurerm_resource_group.this.name
}
