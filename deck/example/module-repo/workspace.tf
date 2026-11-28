# The workspace and its Access Connector. The connector's system-assigned
# identity is what Unity Catalog uses to reach the storage account in
# storage.tf; with VNet injection the connector is also wired into the workspace
# so the default storage firewall can be enabled.

resource "azurerm_databricks_access_connector" "this" {
  name                = "${var.workspace_name}-ac"
  resource_group_name = var.resource_group_name
  location            = var.location
  tags                = var.tags

  identity {
    type = "SystemAssigned"
  }
}

resource "azurerm_databricks_workspace" "this" {
  name                = var.workspace_name
  resource_group_name = var.resource_group_name
  location            = var.location
  sku                 = var.sku
  tags                = var.tags

  managed_resource_group_name       = var.managed_resource_group_name
  infrastructure_encryption_enabled = var.infrastructure_encryption_enabled
  public_network_access_enabled     = var.public_network_access_enabled
  # NSG rule mode is a VNet-injection setting; leave it to Azure for a
  # Databricks-managed VNet.
  network_security_group_rules_required = var.enable_vnet_injection ? (var.public_network_access_enabled ? "AllRules" : "NoAzureDatabricksRules") : null
  # Azure rejects the default storage firewall on a Databricks-managed VNet
  # (DefaultStorageFirewallOnlySupportedForvNetInjectedWorkspaces). The connector
  # still exists in that mode, for Unity Catalog, but is not wired in here.
  default_storage_firewall_enabled = var.enable_vnet_injection ? true : null
  access_connector_id              = var.enable_vnet_injection ? azurerm_databricks_access_connector.this.id : null

  # no_public_ip (Secure Cluster Connectivity) applies in both modes; the
  # VNet-injection parameters are null for a Databricks-managed VNet.
  custom_parameters {
    no_public_ip                                         = var.no_public_ip
    virtual_network_id                                   = var.enable_vnet_injection ? azurerm_virtual_network.this[0].id : null
    public_subnet_name                                   = var.enable_vnet_injection ? azurerm_subnet.public[0].name : null
    public_subnet_network_security_group_association_id  = var.enable_vnet_injection ? azurerm_subnet_network_security_group_association.public[0].id : null
    private_subnet_name                                  = var.enable_vnet_injection ? azurerm_subnet.private[0].name : null
    private_subnet_network_security_group_association_id = var.enable_vnet_injection ? azurerm_subnet_network_security_group_association.private[0].id : null
  }

  # Off by default: no block at all, so a workspace made by 0.2.x plans no
  # changes. Turning it on updates the workspace in place.
  dynamic "enhanced_security_compliance" {
    for_each = var.enhanced_security_monitoring_enabled ? [1] : []
    content { enhanced_security_monitoring_enabled = true }
  }

  lifecycle {
    # The provider's page: "This feature is only valid if `sku` is set to
    # `premium`." A precondition, because a variable validation cannot read
    # var.sku before Terraform 1.9.
    precondition {
      condition     = !var.enhanced_security_monitoring_enabled || var.sku == "premium"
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
