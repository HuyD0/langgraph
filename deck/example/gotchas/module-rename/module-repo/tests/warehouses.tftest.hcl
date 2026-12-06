# Unit tests for the SQL warehouses: the rules for their values, and what
# reaches the provider. The databricks provider is mocked, so nothing signs in
# and no workspace is touched. mock_provider needs Terraform 1.7 or newer, so
# the tests run in this repo's own checks on a pull request:
#
#   terraform init -backend=false && terraform test
#
# Each run passes the module a map of warehouses, as the code that calls it
# would. A run that expects a refusal names the input whose rule must fail.

mock_provider "databricks" {}

variables {
  env                         = "dev"
  user_group                  = "dbx-dev-users"
  allowed_node_types          = ["Standard_DS3_v2", "Standard_D4ds_v4"]
  max_autotermination_minutes = 20
  tags                        = { env = "dev", managed_by = "terraform" }
  warehouses = {
    dev-shared       = { cluster_size = "2X-Small", auto_stop_mins = 10 }
    dev-data-science = { cluster_size = "2X-Small", auto_stop_mins = 10 }
  }
}

run "one_warehouse_per_key" {
  command = plan

  assert {
    condition     = length(databricks_sql_endpoint.warehouse) == 2
    error_message = "Two keys must plan exactly two warehouses."
  }

  assert {
    condition     = databricks_sql_endpoint.warehouse["dev-data-science"].name == "dev-data-science"
    error_message = "A warehouse must be named by its key."
  }
}

run "cluster_size_and_auto_stop_reach_the_warehouse" {
  command = plan

  assert {
    condition     = databricks_sql_endpoint.warehouse["dev-data-science"].auto_stop_mins == 10
    error_message = "auto_stop_mins must reach the warehouse unchanged."
  }

  assert {
    condition     = databricks_sql_endpoint.warehouse["dev-data-science"].cluster_size == "2X-Small"
    error_message = "cluster_size must reach the warehouse unchanged."
  }
}

# Each warehouse has its permission beside it: the users' group may use it.
run "users_group_can_use_each_warehouse" {
  command = plan

  assert {
    condition     = length(databricks_permissions.warehouse_users) == 2
    error_message = "Each warehouse must have its own permission."
  }

  assert {
    condition = alltrue([
      for p in values(databricks_permissions.warehouse_users) :
      one(p.access_control).group_name == "dbx-dev-users" && one(p.access_control).permission_level == "CAN_USE"
    ])
    error_message = "The users' group must have CAN_USE on each warehouse."
  }
}

# 0 means "never stop" to Databricks. The rule must stop the plan.
run "auto_stop_zero_is_refused" {
  command = plan

  variables {
    warehouses = {
      dev-shared       = { cluster_size = "2X-Small", auto_stop_mins = 0 }
      dev-data-science = { cluster_size = "2X-Small", auto_stop_mins = 10 }
    }
  }

  expect_failures = [var.warehouses]
}

# max_clusters is optional. A caller that does not pass it keeps one cluster on
# every warehouse: code written before 1.1.0 plans no change.
run "max_clusters_defaults_to_one" {
  command = plan

  assert {
    condition     = databricks_sql_endpoint.warehouse["dev-data-science"].max_num_clusters == 1
    error_message = "A warehouse without max_clusters must keep max_num_clusters = 1."
  }

  assert {
    condition     = databricks_sql_endpoint.warehouse["dev-shared"].max_num_clusters == 1
    error_message = "A warehouse without max_clusters must keep max_num_clusters = 1."
  }
}

run "max_clusters_passes_through" {
  command = plan

  variables {
    warehouses = {
      dev-shared       = { cluster_size = "2X-Small", auto_stop_mins = 10 }
      dev-data-science = { cluster_size = "2X-Small", auto_stop_mins = 10, max_clusters = 3 }
    }
  }

  assert {
    condition     = databricks_sql_endpoint.warehouse["dev-data-science"].max_num_clusters == 3
    error_message = "max_clusters must reach the warehouse as max_num_clusters."
  }

  assert {
    condition     = databricks_sql_endpoint.warehouse["dev-data-science"].min_num_clusters == 1
    error_message = "A warehouse must still start with one cluster."
  }
}

# The platform allows at most 4 clusters per warehouse.
run "max_clusters_above_four_is_refused" {
  command = plan

  variables {
    warehouses = {
      dev-shared       = { cluster_size = "2X-Small", auto_stop_mins = 10 }
      dev-data-science = { cluster_size = "2X-Small", auto_stop_mins = 10, max_clusters = 5 }
    }
  }

  expect_failures = [var.warehouses]
}
