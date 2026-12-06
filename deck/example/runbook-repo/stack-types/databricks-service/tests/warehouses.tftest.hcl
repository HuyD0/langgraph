# Unit tests for what this layer does with the teams' warehouses.yml: it reads
# every entry, names it <env>-<entry>, gives a key an entry does not set its
# default, checks the entries (validations.tf) and passes the result to the
# workspace module. The module checks the values again and makes the
# warehouse: that is tested in the __DECK_REPO_MODULE_TITLE__.
#
# Both databricks providers are mocked, so nothing signs in and no workspace
# is touched. mock_provider needs Terraform 1.7 or newer; the stacks run
# 1.5.7, so these tests run in this repo's own checks on a pull request,
# never in a stack:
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
  mock_data "databricks_group" {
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

# The module's output names the warehouses it plans.
run "one_warehouse_per_entry" {
  command = plan

  assert {
    condition     = length(module.workspace.warehouse_ids) == 2
    error_message = "Two entries in the team's warehouses.yml must plan exactly two warehouses."
  }

  assert {
    condition     = sort(keys(module.workspace.warehouse_ids)) == tolist(["dev-data-science", "dev-shared"])
    error_message = "Each warehouse must be addressed by its name, <env>-<entry>."
  }
}

run "name_is_env_then_entry" {
  command = plan

  assert {
    condition     = keys(local.warehouses)[0] == "dev-data-science"
    error_message = "A warehouse must be named <env>-<entry>."
  }

  assert {
    condition     = keys(local.warehouses)[1] == "dev-shared"
    error_message = "A warehouse must be named <env>-<entry>."
  }
}

run "cluster_size_and_auto_stop_pass_through" {
  command = plan

  assert {
    condition     = local.warehouses["dev-data-science"].auto_stop_mins == 10
    error_message = "auto_stop_mins must reach the module unchanged."
  }

  assert {
    condition     = local.warehouses["dev-data-science"].cluster_size == "2X-Small"
    error_message = "cluster_size must reach the module unchanged."
  }
}

# max_clusters is optional in an entry. An entry with no max_clusters is
# passed on with 1: an entry written before the option existed plans no change.
run "max_clusters_defaults_to_one" {
  command = plan

  assert {
    condition     = local.warehouses["dev-data-science"].max_clusters == 1
    error_message = "An entry without max_clusters must be passed on with max_clusters = 1."
  }

  assert {
    condition     = local.warehouses["dev-shared"].max_clusters == 1
    error_message = "An entry without max_clusters must be passed on with max_clusters = 1."
  }
}

run "max_clusters_passes_through" {
  command = plan

  variables {
    config_dir = "tests/fixtures/max-clusters-three"
  }

  assert {
    condition     = local.warehouses["dev-data-science"].max_clusters == 3
    error_message = "max_clusters must reach the module unchanged."
  }

  assert {
    condition     = local.warehouses["dev-shared"].max_clusters == 1
    error_message = "The entry next to it, without max_clusters, must still get 1."
  }
}

# The runbook's own check (validations.tf): an entry that asks for a size
# Databricks does not offer stops the plan, with a message that names the
# file and the entry.
run "unknown_cluster_size_is_refused" {
  command = plan

  variables {
    config_dir = "tests/fixtures/unknown-size"
  }

  expect_failures = [terraform_data.validations]
}
