# Unit test for the compute policy. The databricks provider is mocked, so
# nothing signs in and no workspace is touched. mock_provider needs Terraform
# 1.7 or newer, so the tests run in this repo's own checks on a pull request:
#
#   terraform init -backend=false && terraform test

mock_provider "databricks" {}

variables {
  env                         = "dev"
  user_group                  = "dbx-dev-users"
  allowed_node_types          = ["Standard_DS3_v2", "Standard_D4ds_v4"]
  max_autotermination_minutes = 20
}

run "policy_is_single_node_with_the_limits_given" {
  command = plan

  assert {
    condition     = databricks_cluster_policy.single_node.name == "dev-single-node"
    error_message = "The policy must be named <env>-single-node."
  }

  assert {
    condition     = jsondecode(databricks_cluster_policy.single_node.definition).num_workers.value == 0
    error_message = "The policy must allow single-node clusters only."
  }

  assert {
    condition     = jsondecode(databricks_cluster_policy.single_node.definition).autotermination_minutes.maxValue == 20
    error_message = "The longest auto-termination must be the one passed in."
  }

  assert {
    condition     = jsondecode(databricks_cluster_policy.single_node.definition).node_type_id.defaultValue == "Standard_DS3_v2"
    error_message = "The first allowed node type must be the default."
  }
}
