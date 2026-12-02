terraform {
  required_version = ">= 1.5.7"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = ">= 4.0, < 5.0"
    }
  }

  # Storage account, container and key arrive through TF_CLI_ARGS_init, set per
  # stack by the admin stack. See ../README.md.
  backend "azurerm" {}
}

# The provider signs in as the deployment service principal. Its ids, and a
# secret or a short-lived OIDC token, reach the run as ARM_* environment
# variables from a Spacelift context. Nothing secret is in this repo.
provider "azurerm" {
  features {}
}
