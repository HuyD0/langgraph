output "catalog_name" {
  value = databricks_catalog.this.name
}

output "cluster_policy_id" {
  value = module.workspace.cluster_policy_id
}

output "warehouse_ids" {
  description = "Warehouse id per warehouse name (<env>-<entry>)"
  value       = module.workspace.warehouse_ids
}

output "warehouse_jdbc_urls" {
  value     = module.workspace.warehouse_jdbc_urls
  sensitive = true
}
