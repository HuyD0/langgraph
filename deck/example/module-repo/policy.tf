# The compute guardrail of a workspace. People create their own clusters,
# under this policy: single-node only, short auto-termination, node types
# inside the quota.

resource "databricks_cluster_policy" "single_node" {
  name = "${var.env}-single-node"
  definition = jsonencode({
    "spark_conf.spark.databricks.cluster.profile" = { type = "fixed", value = "singleNode", hidden = true }
    "spark_conf.spark.master"                     = { type = "fixed", value = "local[*, 4]", hidden = true }
    "custom_tags.ResourceClass"                   = { type = "fixed", value = "SingleNode", hidden = true }
    "num_workers"                                 = { type = "fixed", value = 0, hidden = true }
    "node_type_id"                                = { type = "allowlist", values = var.allowed_node_types, defaultValue = var.allowed_node_types[0] }
    "autotermination_minutes"                     = { type = "range", maxValue = var.max_autotermination_minutes, defaultValue = min(15, var.max_autotermination_minutes) }
    "data_security_mode"                          = { type = "fixed", value = "SINGLE_USER" }
  })
}

resource "databricks_permissions" "policy_users" {
  cluster_policy_id = databricks_cluster_policy.single_node.id

  access_control {
    group_name       = var.user_group
    permission_level = "CAN_USE"
  }
}
