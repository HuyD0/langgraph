# One SQL warehouse per key of var.warehouses (variables.tf lists what a
# warehouse may carry). Adding a key adds a warehouse; taking one out removes
# that warehouse. Terraform knows each warehouse by its key.
resource "databricks_sql_endpoint" "team" {
  for_each = var.warehouses

  name                      = each.key
  cluster_size              = each.value.size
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
