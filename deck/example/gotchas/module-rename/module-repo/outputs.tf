# --- Compute policy ---

output "cluster_policy_id" {
  description = "Id of the single-node compute policy"
  value       = databricks_cluster_policy.single_node.id
}

# --- SQL warehouses ---

output "warehouse_ids" {
  description = "Warehouse id per warehouse name"
  value       = { for key, warehouse in databricks_sql_endpoint.warehouse : key => warehouse.id }
}

output "warehouse_jdbc_urls" {
  description = "JDBC URL per warehouse name"
  value       = { for key, warehouse in databricks_sql_endpoint.warehouse : key => warehouse.jdbc_url }
}
