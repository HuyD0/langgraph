# ── The account's groups for this environment ───────────────────────────────
# Account-level resources have their own lifecycle: this stack runs on its own,
# and no stack is declared to wait for it. The service stack looks the groups
# up by name when it gives them access to the workspace, so a new group is
# made here, and applied, before the service stack's run that uses it.

# The two account groups. Who is in them is managed by the identity provider,
# not here.
resource "databricks_group" "this" {
  for_each     = toset([local.admin_group, local.user_group])
  display_name = each.value
}

data "databricks_service_principal" "deployer" {
  application_id = local.databricks_client_id
}

# The Unity Catalog objects the service stack makes are owned by the admin
# group, so the deployer must be a member or it loses access to each one as
# soon as ownership is handed over.
resource "databricks_group_member" "deployer_admin" {
  group_id  = databricks_group.this[local.admin_group].id
  member_id = data.databricks_service_principal.deployer.id
}
