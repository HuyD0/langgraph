# Unit tests for the SQL warehouses. Both databricks providers are mocked, so
# nothing signs in and no workspace is touched. mock_provider needs Terraform
# 1.7 or newer; the stacks run 1.5.7, so these tests run in this repo's own
# checks on a pull request, never in a stack:
#
#   terraform init -backend=false && terraform test

# Workspace level (the default provider).
mock_provider "databricks" {}

# Account level. The ids below stand for numeric ids Databricks would hand out.
mock_provider "databricks" {
  alias = "accounts"

  mock_data "databricks_service_principal" {
    defaults = {
      id = "1001"
    }
  }
  mock_resource "databricks_group" {
    defaults = {
      id = "2001"
    }
  }
}

variables {
  env                   = "dev"
  databricks_account_id = "00000000-0000-0000-0000-000000000002"
  databricks_client_id  = "00000000-0000-0000-0000-000000000003"
  metastore_id          = "00000000-0000-0000-0000-000000000001"
  workspace_url         = "https://adb-1000000000000000.0.azuredatabricks.net"
  workspace_resource_id = "1000000000000000"
  access_connector_id   = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Databricks/accessConnectors/dbx-dev-ac"
  uc_storage_url        = "abfss://unity-catalog@dbxdevuc.dfs.core.windows.net"

  warehouses = {
    shared    = { size = "2X-Small", auto_stop_mins = 10 }
    analytics = { size = "2X-Small", auto_stop_mins = 10 }
  }
}

run "one_warehouse_per_key" {
  command = plan

  assert {
    condition     = length(databricks_sql_endpoint.team) == 2
    error_message = "Two keys in var.warehouses must plan exactly two warehouses."
  }

  assert {
    condition     = sort(keys(databricks_sql_endpoint.team)) == tolist(["analytics", "shared"])
    error_message = "Each warehouse must be addressed by its key in var.warehouses."
  }
}

run "name_is_env_then_key" {
  command = plan

  assert {
    condition     = databricks_sql_endpoint.team["analytics"].name == "dev-analytics"
    error_message = "A warehouse must be named <env>-<key>."
  }

  assert {
    condition     = databricks_sql_endpoint.team["shared"].name == "dev-shared"
    error_message = "A warehouse must be named <env>-<key>."
  }
}

run "auto_stop_mins_passes_through" {
  command = plan

  variables {
    warehouses = {
      analytics = { size = "Small", auto_stop_mins = 45 }
    }
  }

  assert {
    condition     = databricks_sql_endpoint.team["analytics"].auto_stop_mins == 45
    error_message = "auto_stop_mins must reach the warehouse unchanged."
  }

  assert {
    condition     = databricks_sql_endpoint.team["analytics"].cluster_size == "Small"
    error_message = "size must reach the warehouse as cluster_size."
  }
}

# 0 means "never stop" to Databricks. The variable's validation must refuse it
# before any plan is made.
run "auto_stop_zero_is_refused" {
  command = plan

  variables {
    warehouses = {
      shared = { size = "2X-Small", auto_stop_mins = 0 }
    }
  }

  expect_failures = [var.warehouses]
}

run "unknown_size_is_refused" {
  command = plan

  variables {
    warehouses = {
      shared = { size = "Tiny", auto_stop_mins = 10 }
    }
  }

  expect_failures = [var.warehouses]
}

# max_clusters is optional. A warehouse written without it, like the two at
# the top of this file, keeps one cluster: existing warehouses plan no change.
run "max_clusters_defaults_to_one" {
  command = plan

  assert {
    condition     = databricks_sql_endpoint.team["analytics"].max_num_clusters == 1
    error_message = "A warehouse without max_clusters must keep max_num_clusters = 1."
  }

  assert {
    condition     = databricks_sql_endpoint.team["shared"].max_num_clusters == 1
    error_message = "A warehouse without max_clusters must keep max_num_clusters = 1."
  }
}

run "max_clusters_passes_through" {
  command = plan

  variables {
    warehouses = {
      analytics = { size = "2X-Small", auto_stop_mins = 10, max_clusters = 3 }
    }
  }

  assert {
    condition     = databricks_sql_endpoint.team["analytics"].max_num_clusters == 3
    error_message = "max_clusters must reach the warehouse as max_num_clusters."
  }

  assert {
    condition     = databricks_sql_endpoint.team["analytics"].min_num_clusters == 1
    error_message = "A warehouse must still start with one cluster."
  }
}

# The platform allows at most 4 clusters per warehouse.
run "max_clusters_above_four_is_refused" {
  command = plan

  variables {
    warehouses = {
      analytics = { size = "2X-Small", auto_stop_mins = 10, max_clusters = 5 }
    }
  }

  expect_failures = [var.warehouses]
}
