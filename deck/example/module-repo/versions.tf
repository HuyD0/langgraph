# Floor is 1.5.7 because the stacks that use this module run Terraform pinned
# to 1.5.7. Nothing in this module may use a newer language feature. The
# tests/ directory is the exception: mock_provider needs Terraform 1.7 or
# newer, so the tests run in this repo's own checks, never in a stack.
#
# The module has no provider block of its own: it uses the workspace-level
# databricks provider of the code that calls it.
terraform {
  required_version = ">= 1.5.7"

  required_providers {
    databricks = {
      source  = "databricks/databricks"
      version = ">= 1.70, < 2.0"
    }
  }
}
