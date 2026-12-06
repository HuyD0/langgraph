locals {
  tags = merge({ env = local.env, managed_by = "terraform" }, local.config_tags)
}

# ── Account level: the metastore, and who may enter the workspace ─────────────
# The account's two groups are made by the account stack (stack-types/
# databricks-account), on its own lifecycle; this stack looks them up by name.
# Who is in them is managed by the identity provider, not here.

resource "databricks_metastore_assignment" "this" {
  provider     = databricks.accounts
  workspace_id = var.workspace_resource_id
  metastore_id = local.metastore_id
}

data "databricks_group" "this" {
  for_each     = toset([local.admin_group, local.user_group])
  provider     = databricks.accounts
  display_name = each.value
}

data "databricks_service_principal" "deployer" {
  provider       = databricks.accounts
  application_id = local.databricks_client_id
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

resource "databricks_mws_permission_assignment" "admins" {
  provider     = databricks.accounts
  workspace_id = var.workspace_resource_id
  principal_id = data.databricks_group.this[local.admin_group].id
  permissions  = ["ADMIN"]
  depends_on   = [databricks_metastore_assignment.this]
}

resource "databricks_mws_permission_assignment" "users" {
  provider     = databricks.accounts
  workspace_id = var.workspace_resource_id
  principal_id = data.databricks_group.this[local.user_group].id
  permissions  = ["USER"]
  depends_on   = [databricks_metastore_assignment.this]
}

# ── Unity Catalog: credential, location, catalog, schemas, grants ─────────────
# The catalog has its own storage so nothing depends on the metastore-level
# root.

resource "databricks_storage_credential" "this" {
  name    = "${local.catalog_name}-ac-credential"
  owner   = local.admin_group
  comment = "Access Connector MSI for the ${local.catalog_name} catalog storage"

  azure_managed_identity {
    access_connector_id = var.access_connector_id
  }

  depends_on = [databricks_mws_permission_assignment.deployer]
}

resource "databricks_external_location" "this" {
  name            = "${local.catalog_name}-uc-storage"
  url             = var.uc_storage_url
  credential_name = databricks_storage_credential.this.name
  owner           = local.admin_group
  comment         = "Managed storage for the ${local.catalog_name} catalog"
}

resource "databricks_catalog" "this" {
  name          = local.catalog_name
  storage_root  = var.uc_storage_url
  owner         = local.admin_group
  comment       = "Managed by Terraform (databricks-service stack)"
  properties    = local.tags
  force_destroy = false
  depends_on    = [databricks_external_location.this]
}

resource "databricks_schema" "this" {
  for_each     = toset(local.schemas)
  catalog_name = databricks_catalog.this.name
  name         = each.value
  owner        = local.admin_group
  properties   = local.tags
}

# Scoped privileges for users; MANAGE and APPLY_TAG stay with the owner group.
# Catalog level: only enter it and make schemas. Data rights are granted per
# schema below, so a schema added later does not hand SELECT to every user:
# Unity Catalog has no deny.
resource "databricks_grant" "catalog_users" {
  catalog    = databricks_catalog.this.name
  principal  = local.user_group
  privileges = ["USE_CATALOG", "CREATE_SCHEMA"]
  depends_on = [databricks_mws_permission_assignment.users]
}

# No CREATE_VIEW: it is not a UC privilege; views are covered by CREATE_TABLE.
resource "databricks_grant" "schema_users" {
  for_each  = databricks_schema.this
  schema    = each.value.id
  principal = local.user_group
  privileges = [
    "USE_SCHEMA", "SELECT", "MODIFY", "CREATE_TABLE", "CREATE_FUNCTION",
    "EXECUTE", "CREATE_VOLUME", "READ_VOLUME", "WRITE_VOLUME",
  ]
  depends_on = [databricks_mws_permission_assignment.users]
}

# ── What the workspace holds: the compute policy and the SQL warehouses ───────

# The workspace module (the __DECK_REPO_MODULE_TITLE__) makes the single-node compute
# policy and one SQL warehouse per entry in each team's warehouses.yml (see
# config.tf), each with who may use it. Adding an entry adds a warehouse;
# taking one out removes that warehouse. The module is written once, released
# to the module registry, and used here by a range of versions: "~> 1.0" is
# 1.0 or newer, but not 2.0. Each run uses the newest release in the range,
# so a minor or patch release reaches this stack at its next run with no
# change here; a major release only once this line asks for it, by pull
# request. Rolling back: ask for the exact version that worked ("1.0.0").
module "workspace" {
  source  = "spacelift.io/example-org/__DECK_REPO_MODULE_NAME__/databricks"
  version = "~> 1.0"

  env                         = local.env
  user_group                  = local.user_group
  allowed_node_types          = local.allowed_node_types
  max_autotermination_minutes = local.max_autotermination_minutes
  tags                        = local.tags

  # Each warehouse as config.tf read it. The module takes only the attributes
  # that its variables.tf lists, at the version the range picks. Any other
  # attribute (here: team) is dropped with no error, so a new option needs a
  # release of the module that lists it.
  warehouses = local.warehouses

  depends_on = [
    databricks_mws_permission_assignment.deployer,
    databricks_mws_permission_assignment.users,
    terraform_data.validations,
  ]
}
