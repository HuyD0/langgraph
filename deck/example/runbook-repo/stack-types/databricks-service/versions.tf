terraform {
  required_version = ">= 1.5.7"

  required_providers {
    databricks = {
      source  = "databricks/databricks"
      version = ">= 1.70, < 2.0"
    }
  }

  # Storage account, container and key arrive through TF_CLI_ARGS_init, set per
  # stack by the admin stack. One copy of this code serves every environment.
  backend "azurerm" {}
}

# Both providers sign in as the deployment service principal. Its client id,
# and a secret or a short-lived OIDC token, reach the run as environment
# variables from a Spacelift context. Nothing secret is in this repo.

# Account level: groups, the metastore, who may enter the workspace.
provider "databricks" {
  alias      = "accounts"
  host       = "https://accounts.azuredatabricks.net"
  account_id = local.databricks_account_id
}

# Workspace level: catalog, schemas, grants, the cluster policy, SQL warehouses.
provider "databricks" {
  host = var.workspace_url
}
