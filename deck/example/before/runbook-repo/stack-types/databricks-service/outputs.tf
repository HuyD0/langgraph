output "catalog_name" {
  value = databricks_catalog.this.name
}

output "cluster_policy_id" {
  value = databricks_cluster_policy.single_node.id
}

output "warehouse_ids" {
  description = "Warehouse id per warehouse name (<env>-<entry>)"
  value       = { for key, warehouse in databricks_sql_endpoint.team : key => warehouse.id }
}

output "warehouse_jdbc_urls" {
  value     = { for key, warehouse in databricks_sql_endpoint.team : key => warehouse.jdbc_url }
  sensitive = true
}
