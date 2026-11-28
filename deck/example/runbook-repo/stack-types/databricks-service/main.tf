locals {
  tags = merge({ env = var.env, managed_by = "terraform" }, var.tags)
}

# ── Account level: metastore, groups, workspace access ────────────────────────

resource "databricks_metastore_assignment" "this" {
  provider     = databricks.accounts
  workspace_id = var.workspace_resource_id
  metastore_id = var.metastore_id
}

# The two account groups. Who is in them is managed by the identity provider,
# not here.
resource "databricks_group" "this" {
  for_each     = toset([var.admin_group, var.user_group])
  provider     = databricks.accounts
  display_name = each.value
}

data "databricks_service_principal" "deployer" {
  provider       = databricks.accounts
  application_id = var.databricks_client_id
}

# The deployer needs workspace ADMIN before any workspace-level resource below
# can be created; account admin alone does not grant workspace access.
resource "databricks_mws_permission_assignment" "deployer" {
  provider     = databricks.accounts
  workspace_id = var.workspace_resource_id
  principal_id = data.databricks_service_principal.deployer.id
  permissions  = ["ADMIN"]
  depends_on   = [databricks_metastore_assignment.this]
}

# The UC objects below are owned by the admin group, so the deployer must be a
# member or it loses access to each one as soon as ownership is handed over.
resource "databricks_group_member" "deployer_admin" {
  provider  = databricks.accounts
  group_id  = databricks_group.this[var.admin_group].id
  member_id = data.databricks_service_principal.deployer.id
}

resource "databricks_mws_permission_assignment" "admins" {
  provider     = databricks.accounts
  workspace_id = var.workspace_resource_id
  principal_id = databricks_group.this[var.admin_group].id
  permissions  = ["ADMIN"]
  depends_on   = [databricks_metastore_assignment.this]
}

resource "databricks_mws_permission_assignment" "users" {
  provider     = databricks.accounts
  workspace_id = var.workspace_resource_id
  principal_id = databricks_group.this[var.user_group].id
  permissions  = ["USER"]
  depends_on   = [databricks_metastore_assignment.this]
}

# ── Unity Catalog: credential, location, catalog, schemas, grants ─────────────
# The catalog has its own storage so nothing depends on the metastore-level
# root.

resource "databricks_storage_credential" "this" {
  name    = "${var.catalog_name}-ac-credential"
  owner   = var.admin_group
  comment = "Access Connector MSI for the ${var.catalog_name} catalog storage"

  azure_managed_identity {
    access_connector_id = var.access_connector_id
  }

  depends_on = [databricks_mws_permission_assignment.deployer, databricks_group_member.deployer_admin]
}

resource "databricks_external_location" "this" {
  name            = "${var.catalog_name}-uc-storage"
  url             = var.uc_storage_url
  credential_name = databricks_storage_credential.this.name
  owner           = var.admin_group
  comment         = "Managed storage for the ${var.catalog_name} catalog"
}

resource "databricks_catalog" "this" {
  name          = var.catalog_name
  storage_root  = var.uc_storage_url
  owner         = var.admin_group
  comment       = "Managed by Terraform (databricks-service stack)"
  properties    = local.tags
  force_destroy = false
  depends_on    = [databricks_external_location.this]
}

resource "databricks_schema" "this" {
  for_each     = toset(var.schemas)
  catalog_name = databricks_catalog.this.name
  name         = each.value
  owner        = var.admin_group
  properties   = local.tags
}

# Scoped privileges for users; MANAGE and APPLY_TAG stay with the owner group.
# Catalog level: only enter it and make schemas. Data rights are granted per
# schema below, so a schema added later does not hand SELECT to every user:
# Unity Catalog has no deny.
resource "databricks_grant" "catalog_users" {
  catalog    = databricks_catalog.this.name
  principal  = var.user_group
  privileges = ["USE_CATALOG", "CREATE_SCHEMA"]
  depends_on = [databricks_mws_permission_assignment.users]
}

# No CREATE_VIEW: it is not a UC privilege; views are covered by CREATE_TABLE.
resource "databricks_grant" "schema_users" {
  for_each  = databricks_schema.this
  schema    = each.value.id
  principal = var.user_group
  privileges = [
    "USE_SCHEMA", "SELECT", "MODIFY", "CREATE_TABLE", "CREATE_FUNCTION",
    "EXECUTE", "CREATE_VOLUME", "READ_VOLUME", "WRITE_VOLUME",
  ]
  depends_on = [databricks_mws_permission_assignment.users]
}

# ── Compute guardrails ────────────────────────────────────────────────────────

# People create their own clusters, under this policy: single-node only, short
# auto-termination, node types inside the quota.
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
  depends_on = [databricks_mws_permission_assignment.deployer]
}

resource "databricks_permissions" "policy_users" {
  cluster_policy_id = databricks_cluster_policy.single_node.id

  access_control {
    group_name       = var.user_group
    permission_level = "CAN_USE"
  }
  depends_on = [databricks_mws_permission_assignment.users]
}

# ── SQL warehouses ────────────────────────────────────────────────────────────

# The platform provides the SQL warehouses: one per key of var.warehouses.
# Adding a key adds a warehouse; taking a key out removes that warehouse.
resource "databricks_sql_endpoint" "team" {
  for_each = var.warehouses

  name                      = "${var.env}-${each.key}"
  cluster_size              = each.value.size
  min_num_clusters          = 1
  max_num_clusters          = each.value.max_clusters
  auto_stop_mins            = each.value.auto_stop_mins
  enable_serverless_compute = true
  warehouse_type            = "PRO"
  tags {
    dynamic "custom_tags" {
      for_each = local.tags
      content {
        key   = custom_tags.key
        value = custom_tags.value
      }
    }
  }
  depends_on = [databricks_mws_permission_assignment.deployer]
}
