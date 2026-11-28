# VNet-injection network for the workspace: one VNet, the delegated "host"
# (public) and "container" (private) subnets Databricks requires, one NSG
# associated with both, and an optional NAT gateway for egress.
#
# Everything here exists only when enable_vnet_injection = true. With it off
# the workspace gets a Databricks-managed VNet and none of this is created.
#
# Both subnets set default_outbound_access_enabled = false explicitly. Azure
# is retiring implicit default outbound access, and with Secure Cluster
# Connectivity (no_public_ip = true) the NAT gateway is the only egress path.
# Turning it off (enable_nat_gateway = false) therefore leaves the clusters
# with no internet access at all — meant for switching an idle workspace off, not for use.

locals {
  vnet_count = var.enable_vnet_injection ? 1 : 0
  nat_count  = var.enable_vnet_injection && var.enable_nat_gateway ? 1 : 0

  # try() keeps the subnet expressions from erroring on a null vnet_cidr, so
  # the precondition below is the one and only message the user sees.
  public_subnet_prefix  = try(cidrsubnet(var.vnet_cidr, 3, 0), null)
  private_subnet_prefix = try(cidrsubnet(var.vnet_cidr, 3, 1), null)
}

resource "azurerm_virtual_network" "this" {
  count = local.vnet_count

  name                = "${var.workspace_name}-vnet"
  resource_group_name = var.resource_group_name
  location            = var.location
  address_space       = var.vnet_cidr == null ? [] : [var.vnet_cidr]
  tags                = var.tags

  lifecycle {
    precondition {
      condition     = var.vnet_cidr != null
      error_message = "vnet_cidr must be set when enable_vnet_injection = true."
    }
  }
}

resource "azurerm_network_security_group" "this" {
  count = local.vnet_count

  name                = "${var.workspace_name}-nsg"
  resource_group_name = var.resource_group_name
  location            = var.location
  tags                = var.tags
}

resource "azurerm_subnet" "public" {
  count = local.vnet_count

  name                            = "${var.workspace_name}-public-sn"
  resource_group_name             = var.resource_group_name
  virtual_network_name            = azurerm_virtual_network.this[0].name
  address_prefixes                = local.public_subnet_prefix == null ? null : [local.public_subnet_prefix]
  default_outbound_access_enabled = false

  delegation {
    name = "databricks"
    service_delegation {
      name = "Microsoft.Databricks/workspaces"
      actions = [
        "Microsoft.Network/virtualNetworks/subnets/action",
        "Microsoft.Network/virtualNetworks/subnets/prepareNetworkPolicies/action",
        "Microsoft.Network/virtualNetworks/subnets/unprepareNetworkPolicies/action",
      ]
    }
  }
}

resource "azurerm_subnet_network_security_group_association" "public" {
  count = local.vnet_count

  subnet_id                 = azurerm_subnet.public[0].id
  network_security_group_id = azurerm_network_security_group.this[0].id
}

resource "azurerm_subnet" "private" {
  count = local.vnet_count

  name                            = "${var.workspace_name}-private-sn"
  resource_group_name             = var.resource_group_name
  virtual_network_name            = azurerm_virtual_network.this[0].name
  address_prefixes                = local.private_subnet_prefix == null ? null : [local.private_subnet_prefix]
  default_outbound_access_enabled = false

  delegation {
    name = "databricks"
    service_delegation {
      name = "Microsoft.Databricks/workspaces"
      actions = [
        "Microsoft.Network/virtualNetworks/subnets/action",
        "Microsoft.Network/virtualNetworks/subnets/prepareNetworkPolicies/action",
        "Microsoft.Network/virtualNetworks/subnets/unprepareNetworkPolicies/action",
      ]
    }
  }
}

resource "azurerm_subnet_network_security_group_association" "private" {
  count = local.vnet_count

  subnet_id                 = azurerm_subnet.private[0].id
  network_security_group_id = azurerm_network_security_group.this[0].id
}

# --- NAT gateway (egress) ----------------------------------------------------
# Standard SKU is the only option for NAT gateways. One static Standard public
# IP is enough for a small workspace; add a prefix for production-scale SNAT ports.

resource "azurerm_public_ip" "nat" {
  count = local.nat_count

  name                = "${var.workspace_name}-nat-pip"
  resource_group_name = var.resource_group_name
  location            = var.location
  allocation_method   = "Static"
  sku                 = "Standard"
  tags                = var.tags
}

resource "azurerm_nat_gateway" "this" {
  count = local.nat_count

  name                    = "${var.workspace_name}-nat"
  resource_group_name     = var.resource_group_name
  location                = var.location
  sku_name                = "Standard"
  idle_timeout_in_minutes = var.nat_gateway_idle_timeout_in_minutes
  tags                    = var.tags
}

resource "azurerm_nat_gateway_public_ip_association" "this" {
  count = local.nat_count

  nat_gateway_id       = azurerm_nat_gateway.this[0].id
  public_ip_address_id = azurerm_public_ip.nat[0].id
}

resource "azurerm_subnet_nat_gateway_association" "public" {
  count = local.nat_count

  subnet_id      = azurerm_subnet.public[0].id
  nat_gateway_id = azurerm_nat_gateway.this[0].id
}

resource "azurerm_subnet_nat_gateway_association" "private" {
  count = local.nat_count

  subnet_id      = azurerm_subnet.private[0].id
  nat_gateway_id = azurerm_nat_gateway.this[0].id
}
