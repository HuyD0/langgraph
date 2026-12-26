terraform {
  required_version = ">= 1.9.0"

  required_providers {
    azapi   = { source = "azure/azapi", version = "~> 2.14" }
    azurerm = { source = "hashicorp/azurerm", version = "~> 5.16" }
  }

  # Where the state is kept comes from backend.hcl, which Git ignores (README.md, step 1).
  backend "azurerm" {
    key = "daily-drill-deck.tfstate"
  }
}

# Both sign in with your Azure CLI login.
provider "azurerm" {
  features {}
  subscription_id = var.subscription_id
  tenant_id       = var.tenant_id
}

provider "azapi" {
  subscription_id = var.subscription_id
  tenant_id       = var.tenant_id
}
