# Config read from the environment folder with yamldecode: the keys of env.yml
# that are about the Databricks account, not about one workspace.

locals {
  cfg = yamldecode(file("${var.config_dir}/env.yml"))

  databricks_account_id = local.cfg.databricks_account_id
  databricks_client_id  = local.cfg.databricks_client_id
  admin_group           = local.cfg.admin_group
  user_group            = local.cfg.user_group
}
