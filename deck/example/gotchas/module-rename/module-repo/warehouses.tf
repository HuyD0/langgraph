# One SQL warehouse per key of var.warehouses (variables.tf lists what a
# warehouse may carry), and who may use it. Adding a key adds both; taking one
# out removes both. Terraform knows each warehouse by its key.
resource "databricks_sql_endpoint" "warehouse" {
  for_each = var.warehouses

  name                      = each.key
  cluster_size              = each.value.cluster_size
  min_num_clusters          = 1
  max_num_clusters          = each.value.max_clusters
  auto_stop_mins            = each.value.auto_stop_mins
  enable_serverless_compute = true
  warehouse_type            = "PRO"
  tags {
    dynamic "custom_tags" {
      for_each = merge(var.tags, each.value.tags)
      content {
        key   = custom_tags.key
        value = custom_tags.value
      }
    }
  }
}

# Who may use each warehouse: the users' group may start it and run queries on
# it (CAN_USE). Declared beside the warehouse it belongs to, so no warehouse
# exists without it.
resource "databricks_permissions" "warehouse_users" {
  for_each = databricks_sql_endpoint.warehouse

  sql_endpoint_id = each.value.id

  access_control {
    group_name       = var.user_group
    permission_level = "CAN_USE"
  }
}

# 2.0.0 renamed this resource (it was "team"). With no moved block, Terraform
# reads the new name as a new resource: the plan of every stack that moves to
# the release destroys each warehouse and makes it again. The block tells
# Terraform that what it recorded under the old name is this resource, so
# nothing changes.
moved {
  from = databricks_sql_endpoint.team
  to   = databricks_sql_endpoint.warehouse
}
