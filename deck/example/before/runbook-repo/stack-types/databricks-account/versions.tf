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

# Signs in as the deployment service principal, at account level only: this
# layer touches no workspace. Its client id, and a secret or a short-lived
# OIDC token, reach the run as environment variables from a Spacelift
# context. Nothing secret is in this repo.
provider "databricks" {
  host       = "https://accounts.azuredatabricks.net"
  account_id = local.databricks_account_id
}
