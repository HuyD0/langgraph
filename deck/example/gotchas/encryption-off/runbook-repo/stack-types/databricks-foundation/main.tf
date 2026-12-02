locals {
  tags = merge(
    { env = local.env, managed_by = "terraform", stack_type = "databricks-foundation" },
    local.config_tags,
  )
}

resource "azurerm_resource_group" "this" {
  name     = local.resource_group_name
  location = local.location
  tags     = local.tags
}

# Pinned by tag on purpose. Upgrading = change the ref by pull request; after the merge
# the stack is run, its plan is read and confirmed. Rolling back = revert the ref.
module "workspace" {
  source = "git::https://github.com/example-org/__DECK_REPO_MODULE_NAME__.git?ref=v0.3.0"

  workspace_name        = local.workspace_name
  resource_group_name   = azurerm_resource_group.this.name
  location              = azurerm_resource_group.this.location
  enable_vnet_injection = local.enable_vnet_injection
  vnet_cidr             = local.vnet_cidr
  enable_nat_gateway    = local.enable_nat_gateway
  tags                  = local.tags

  enhanced_security_monitoring_enabled = local.enhanced_security_monitoring_enabled
  infrastructure_encryption_enabled    = local.infrastructure_encryption_enabled
}
