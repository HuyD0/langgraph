# The workspace and its Access Connector (this layer's own code; network.tf
# and storage.tf hold the rest of the Azure side). The connector's system-assigned
# identity is what Unity Catalog uses to reach the storage account in
# storage.tf; with VNet injection the connector is also wired into the workspace
# so the default storage firewall can be enabled.

resource "azurerm_databricks_access_connector" "this" {
  name                = "${local.workspace_name}-ac"
  resource_group_name = azurerm_resource_group.this.name
  location            = azurerm_resource_group.this.location
  tags                = local.tags

  identity {
    type = "SystemAssigned"
  }
}

resource "azurerm_databricks_workspace" "this" {
  name                = local.workspace_name
  resource_group_name = azurerm_resource_group.this.name
  location            = azurerm_resource_group.this.location
  sku                 = local.sku
  tags                = local.tags

  infrastructure_encryption_enabled = local.infrastructure_encryption_enabled
  public_network_access_enabled     = local.public_network_access_enabled
  # NSG rule mode is a VNet-injection setting; leave it to Azure for a
  # Databricks-managed VNet.
  network_security_group_rules_required = local.enable_vnet_injection ? (local.public_network_access_enabled ? "AllRules" : "NoAzureDatabricksRules") : null
  # Azure rejects the default storage firewall on a Databricks-managed VNet
  # (DefaultStorageFirewallOnlySupportedForvNetInjectedWorkspaces). The connector
  # still exists in that mode, for Unity Catalog, but is not wired in here.
  default_storage_firewall_enabled = local.enable_vnet_injection ? true : null
  access_connector_id              = local.enable_vnet_injection ? azurerm_databricks_access_connector.this.id : null

  # no_public_ip (Secure Cluster Connectivity) applies in both modes; the
  # VNet-injection parameters are null for a Databricks-managed VNet.
  custom_parameters {
    no_public_ip                                         = local.no_public_ip
    virtual_network_id                                   = local.enable_vnet_injection ? azurerm_virtual_network.this[0].id : null
    public_subnet_name                                   = local.enable_vnet_injection ? azurerm_subnet.public[0].name : null
    public_subnet_network_security_group_association_id  = local.enable_vnet_injection ? azurerm_subnet_network_security_group_association.public[0].id : null
    private_subnet_name                                  = local.enable_vnet_injection ? azurerm_subnet.private[0].name : null
    private_subnet_network_security_group_association_id = local.enable_vnet_injection ? azurerm_subnet_network_security_group_association.private[0].id : null
  }

  # Off by default: no block at all, so a workspace made before this option
  # existed plans no changes. Turning it on updates the workspace in place.
  dynamic "enhanced_security_compliance" {
    for_each = local.enhanced_security_monitoring_enabled ? [1] : []
    content { enhanced_security_monitoring_enabled = true }
  }

  lifecycle {
    # 3-30 characters, so that every name made from it stays valid: the UC
    # storage account's name (the name without hyphens, plus "uc") must fit
    # in 24 characters.
    precondition {
      condition     = can(regex("^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$", local.workspace_name))
      error_message = "workspace_name must be 3-30 lowercase alphanumerics or hyphens, and start/end with an alphanumeric."
    }

    # The provider's page: "This feature is only valid if `sku` is set to
    # `premium`." sku is premium (config.tf); this keeps
    # the two together if that ever changes.
    precondition {
      condition     = !local.enhanced_security_monitoring_enabled || local.sku == "premium"
      error_message = "enhanced_security_monitoring_enabled = true needs sku = \"premium\"."
    }
  }

  # Databricks validates egress when it creates the workspace, so the NAT
  # gateway (when enabled) must be attached to both subnets first.
  depends_on = [
    azurerm_subnet_nat_gateway_association.public,
    azurerm_subnet_nat_gateway_association.private,
  ]
}
