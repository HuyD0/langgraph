# Config read from the environment folder with yamldecode. The values keep the
# names the code below uses; a typo in a required key fails the plan with
# "does not have an attribute named ...". check_config.py also fails unknown
# keys, which an optional key with a default would otherwise hide.

locals {
  cfg = yamldecode(file("${var.config_dir}/env.yml"))

  env                         = local.cfg.env
  databricks_account_id       = local.cfg.databricks_account_id
  databricks_client_id        = local.cfg.databricks_client_id
  metastore_id                = local.cfg.metastore_id
  catalog_name                = local.cfg.catalog_name
  schemas                     = local.cfg.schemas
  admin_group                 = local.cfg.admin_group
  user_group                  = local.cfg.user_group
  allowed_node_types          = local.cfg.allowed_node_types
  max_autotermination_minutes = local.cfg.max_autotermination_minutes
  config_tags                 = local.cfg.tags

  # Teams: every folder with a team.yml. A team is registered before it has warehouses.
  team_names = {
    for f in fileset(var.config_dir, "*/team.yml") :
    dirname(f) => yamldecode(file("${var.config_dir}/${f}")).name
  }

  # Warehouses: every entry of every team's warehouses.yml, named <env>-<entry>.
  # Looking up team_names fails if a team has warehouses but no team.yml.
  warehouses = merge([
    for f in fileset(var.config_dir, "*/warehouses.yml") : {
      for entry, w in yamldecode(file("${var.config_dir}/${f}")).warehouses :
      "${local.env}-${entry}" => {
        cluster_size   = w.cluster_size
        auto_stop_mins = w.auto_stop_mins
        max_clusters   = try(w.max_clusters, 1)
        team           = local.team_names[dirname(f)]
      }
    }
  ]...)
}

# This file reads each entry and gives a key the entry does not set its
# default. validations.tf checks the entries first, in the YAML's own words;
# the workspace module's variables.tf lists what a warehouse may carry and
# checks it again, at the version main.tf's range picks.
