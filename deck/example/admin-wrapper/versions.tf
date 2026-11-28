terraform {
  # Every stack this code creates is pinned to Terraform 1.5.7, and so is this
  # one. Nothing newer than 1.5 syntax is used.
  required_version = ">= 1.5.7"

  required_providers {
    spacelift = {
      source  = "spacelift-io/spacelift"
      version = "~> 1.58"
    }
  }

  # The admin stack's own state is kept by Spacelift. The layer stacks use the
  # azurerm backend; that is set per stack through TF_CLI_ARGS_init, not here.
}

provider "spacelift" {}
