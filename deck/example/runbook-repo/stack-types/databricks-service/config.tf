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

  # Teams: every folder with a team.yml. The team's name tags its warehouses.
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
        size           = w.size
        auto_stop_mins = w.auto_stop_mins
        max_clusters   = try(w.max_clusters, 1)
        team           = local.team_names[dirname(f)]
      }
    }
  ]...)
}

# The checks the variables' validation blocks used to make. A resource's
# precondition stops the plan with an error; a check block would only warn.
# The size is checked here too, though the provider also refuses a size it does not know.
resource "terraform_data" "config_checks" {
  lifecycle {
    precondition {
      condition = alltrue([
        for w in values(local.warehouses) : contains(
          ["2X-Small", "X-Small", "Small", "Medium", "Large", "X-Large", "2X-Large", "3X-Large", "4X-Large", "5X-Large"],
          w.size,
        )
      ])
      error_message = "Each warehouse's size must be one of: 2X-Small, X-Small, Small, Medium, Large, X-Large, 2X-Large, 3X-Large, 4X-Large, 5X-Large."
    }

    # To Databricks, 0 means "never stop": the warehouse would run, and cost,
    # all night. The lowest value allowed here is 1.
    precondition {
      condition     = alltrue([for w in values(local.warehouses) : w.auto_stop_mins >= 1 && w.auto_stop_mins <= 120])
      error_message = "Each warehouse's auto_stop_mins must be between 1 and 120. 0 would mean the warehouse never stops."
    }

    # max_clusters: each extra cluster is billed while it runs, so the platform
    # allows at most 4. Left out, it is 1.
    precondition {
      condition     = alltrue([for w in values(local.warehouses) : w.max_clusters >= 1 && w.max_clusters <= 4])
      error_message = "Each warehouse's max_clusters must be between 1 and 4. Leave it out for 1."
    }
  }
}
