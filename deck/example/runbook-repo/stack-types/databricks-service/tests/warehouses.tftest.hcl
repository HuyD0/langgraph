# Unit tests for the SQL warehouses. Both databricks providers are mocked, so
# nothing signs in and no workspace is touched. mock_provider needs Terraform
# 1.7 or newer; the stacks run 1.5.7, so these tests run in this repo's own
# checks on a pull request, never in a stack:
#
#   terraform init -backend=false && terraform test
#
# The warehouses come from YAML: each run points config_dir at a fixture folder
# (tests/config is the example environment; tests/fixtures/<case> changes one value).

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
  config_dir            = "tests/config"
  workspace_url         = "https://adb-1000000000000000.0.azuredatabricks.net"
  workspace_resource_id = "1000000000000000"
  access_connector_id   = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Databricks/accessConnectors/dbx-dev-ac"
  uc_storage_url        = "abfss://unity-catalog@dbxdevuc.dfs.core.windows.net"
}

run "one_warehouse_per_entry" {
  command = plan

  assert {
    condition     = length(databricks_sql_endpoint.team) == 2
    error_message = "Two entries in the team's warehouses.yml must plan exactly two warehouses."
  }

  assert {
    condition     = sort(keys(databricks_sql_endpoint.team)) == tolist(["dev-data-science", "dev-shared"])
    error_message = "Each warehouse must be addressed by its name, <env>-<entry>."
  }
}

run "name_is_env_then_entry" {
  command = plan

  assert {
    condition     = databricks_sql_endpoint.team["dev-data-science"].name == "dev-data-science"
    error_message = "A warehouse must be named <env>-<entry>."
  }

  assert {
    condition     = databricks_sql_endpoint.team["dev-shared"].name == "dev-shared"
    error_message = "A warehouse must be named <env>-<entry>."
  }
}

run "size_and_auto_stop_pass_through" {
  command = plan

  assert {
    condition     = databricks_sql_endpoint.team["dev-data-science"].auto_stop_mins == 10
    error_message = "auto_stop_mins must reach the warehouse unchanged."
  }

  assert {
    condition     = databricks_sql_endpoint.team["dev-data-science"].cluster_size == "2X-Small"
    error_message = "size must reach the warehouse as cluster_size."
  }
}

# 0 means "never stop" to Databricks. The precondition must stop the plan.
run "auto_stop_zero_is_refused" {
  command = plan

  variables {
    config_dir = "tests/fixtures/auto-stop-zero"
  }

  expect_failures = [terraform_data.config_checks]
}

# max_clusters is optional. A warehouse written without it keeps one cluster:
# existing warehouses plan no change.
run "max_clusters_defaults_to_one" {
  command = plan

  assert {
    condition     = databricks_sql_endpoint.team["dev-data-science"].max_num_clusters == 1
    error_message = "A warehouse without max_clusters must keep max_num_clusters = 1."
  }

  assert {
    condition     = databricks_sql_endpoint.team["dev-shared"].max_num_clusters == 1
    error_message = "A warehouse without max_clusters must keep max_num_clusters = 1."
  }
}

run "max_clusters_passes_through" {
  command = plan

  variables {
    config_dir = "tests/fixtures/max-clusters-three"
  }

  assert {
    condition     = databricks_sql_endpoint.team["dev-data-science"].max_num_clusters == 3
    error_message = "max_clusters must reach the warehouse as max_num_clusters."
  }

  assert {
    condition     = databricks_sql_endpoint.team["dev-data-science"].min_num_clusters == 1
    error_message = "A warehouse must still start with one cluster."
  }
}

# The platform allows at most 4 clusters per warehouse.
run "max_clusters_above_four_is_refused" {
  command = plan

  variables {
    config_dir = "tests/fixtures/max-clusters-five"
  }

  expect_failures = [terraform_data.config_checks]
}
