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

# The Azure side of the workspace is this layer's own code:
#   network.tf    the VNet, its two subnets, the NSG and the NAT gateway
#   workspace.tf  the workspace and its Access Connector
#   storage.tf    the storage account for Unity Catalog
# What the workspace holds (the compute policy, the SQL warehouses) is made by
# the databricks-service layer, which runs after this one.
