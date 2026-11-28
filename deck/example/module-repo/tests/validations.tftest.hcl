# Unit tests for the module's plan-time guardrails: variable validations,
# the NAT gateway toggle and the derived names. Run with a mocked provider:
# no cloud credentials, no state. mock_provider needs Terraform 1.7 or newer,
# so these run in this repo's own checks on a pull request:
#
#   terraform init -backend=false && terraform test

# azurerm parses resource IDs it is given (role-assignment scope, NAT and NSG
# associations, workspace custom_parameters) at plan time, so the mocked
# resources must hand back ARM-shaped ids instead of random strings.
mock_provider "azurerm" {
  mock_resource "azurerm_storage_account" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Storage/storageAccounts/dbxdevuc"
    }
  }
  mock_resource "azurerm_virtual_network" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Network/virtualNetworks/dbx-dev-vnet"
    }
  }
  mock_resource "azurerm_subnet" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Network/virtualNetworks/dbx-dev-vnet/subnets/dbx-dev-public-sn"
    }
  }
  mock_resource "azurerm_network_security_group" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Network/networkSecurityGroups/dbx-dev-nsg"
    }
  }
  mock_resource "azurerm_subnet_network_security_group_association" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Network/virtualNetworks/dbx-dev-vnet/subnets/dbx-dev-public-sn"
    }
  }
  mock_resource "azurerm_public_ip" {
    defaults = {
      id         = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Network/publicIPAddresses/dbx-dev-nat-pip"
      ip_address = "203.0.113.10"
    }
  }
  mock_resource "azurerm_nat_gateway" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Network/natGateways/dbx-dev-nat"
    }
  }
  mock_resource "azurerm_databricks_access_connector" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-databricks-dbx-dev/providers/Microsoft.Databricks/accessConnectors/dbx-dev-ac"
    }
  }
}

variables {
  workspace_name      = "dbx-dev"
  resource_group_name = "rg-databricks-dbx-dev"
  location            = "eastus2"
  vnet_cidr           = "10.200.0.0/20"
}

# ── Happy path (VNet injection on, the default) ─────────────────────────────

run "defaults_plan_succeeds" {
  command = plan

  assert {
    condition     = length(azurerm_virtual_network.this) == 1 && length(azurerm_subnet.public) == 1 && length(azurerm_subnet.private) == 1 && length(azurerm_network_security_group.this) == 1
    error_message = "VNet, both subnets and the NSG must be created by default."
  }

  assert {
    condition     = length(azurerm_nat_gateway.this) == 1 && length(azurerm_public_ip.nat) == 1
    error_message = "NAT gateway and its public IP must be created by default."
  }

  assert {
    condition     = length(azurerm_subnet_nat_gateway_association.public) == 1 && length(azurerm_subnet_nat_gateway_association.private) == 1
    error_message = "The NAT gateway must be associated with both subnets."
  }

  assert {
    condition     = azurerm_subnet.public[0].default_outbound_access_enabled == false && azurerm_subnet.private[0].default_outbound_access_enabled == false
    error_message = "Default outbound access must be disabled explicitly on both subnets."
  }

  assert {
    condition     = azurerm_subnet.public[0].address_prefixes[0] == "10.200.0.0/23" && azurerm_subnet.private[0].address_prefixes[0] == "10.200.2.0/23"
    error_message = "Subnets must be the first two /N+3 blocks of the VNet."
  }

  assert {
    condition     = azurerm_databricks_workspace.this.custom_parameters[0].public_subnet_name == "dbx-dev-public-sn" && azurerm_databricks_workspace.this.custom_parameters[0].private_subnet_name == "dbx-dev-private-sn"
    error_message = "The workspace must be injected into the module's subnets."
  }

  assert {
    condition     = azurerm_storage_account.unity_catalog.name == "dbxdevuc"
    error_message = "UC storage account name must be derived from workspace_name with hyphens stripped and a 'uc' suffix."
  }

  assert {
    condition     = azurerm_databricks_workspace.this.custom_parameters[0].no_public_ip == true
    error_message = "Secure Cluster Connectivity must be on by default."
  }
}

# ── NAT gateway toggle ───────────────────────────────────────────────────────

run "nat_gateway_can_be_disabled" {
  command = plan

  variables {
    enable_nat_gateway = false
  }

  assert {
    condition = (
      length(azurerm_nat_gateway.this) == 0
      && length(azurerm_public_ip.nat) == 0
      && length(azurerm_nat_gateway_public_ip_association.this) == 0
      && length(azurerm_subnet_nat_gateway_association.public) == 0
      && length(azurerm_subnet_nat_gateway_association.private) == 0
    )
    error_message = "enable_nat_gateway = false must remove the gateway, its IP and both associations."
  }

  assert {
    condition     = output.nat_gateway_id == null && output.nat_public_ip_address == null
    error_message = "NAT outputs must be null when the gateway is disabled."
  }
}

# ── VNet injection off (Databricks-managed VNet) ────────────────────────────

run "vnet_injection_off_creates_no_network" {
  command = plan

  variables {
    enable_vnet_injection = false
    vnet_cidr             = null
  }

  assert {
    condition = (
      length(azurerm_virtual_network.this) == 0
      && length(azurerm_subnet.public) == 0
      && length(azurerm_subnet.private) == 0
      && length(azurerm_network_security_group.this) == 0
      && length(azurerm_subnet_network_security_group_association.public) == 0
      && length(azurerm_subnet_network_security_group_association.private) == 0
    )
    error_message = "enable_vnet_injection = false must create no VNet, subnets, NSG or associations."
  }

  # Azure rejects the default storage firewall on a Databricks-managed VNet.
  assert {
    condition     = azurerm_databricks_workspace.this.default_storage_firewall_enabled != true
    error_message = "enable_vnet_injection = false must not enable the default storage firewall."
  }

  # enable_nat_gateway is still true (the default) and must be ignored.
  assert {
    condition = (
      length(azurerm_nat_gateway.this) == 0
      && length(azurerm_public_ip.nat) == 0
      && length(azurerm_nat_gateway_public_ip_association.this) == 0
      && length(azurerm_subnet_nat_gateway_association.public) == 0
      && length(azurerm_subnet_nat_gateway_association.private) == 0
    )
    error_message = "enable_nat_gateway must be ignored when VNet injection is off."
  }

  assert {
    condition = (
      azurerm_databricks_workspace.this.custom_parameters[0].no_public_ip == true
      && azurerm_databricks_workspace.this.custom_parameters[0].virtual_network_id == null
      && azurerm_databricks_workspace.this.custom_parameters[0].public_subnet_name == null
      && azurerm_databricks_workspace.this.custom_parameters[0].private_subnet_name == null
      && azurerm_databricks_workspace.this.custom_parameters[0].public_subnet_network_security_group_association_id == null
      && azurerm_databricks_workspace.this.custom_parameters[0].private_subnet_network_security_group_association_id == null
    )
    error_message = "The workspace must still be planned with SCC on and no VNet-injection parameters."
  }

  assert {
    condition     = azurerm_databricks_workspace.this.network_security_group_rules_required == null
    error_message = "NSG rule mode must not be set for a Databricks-managed VNet."
  }

  assert {
    condition = (
      output.vnet_id == null
      && output.public_subnet_id == null
      && output.private_subnet_id == null
      && output.nat_gateway_id == null
      && output.nat_public_ip_address == null
    )
    error_message = "Network outputs must be null when VNet injection is off."
  }

  # The rest of the module is unaffected.
  assert {
    condition     = azurerm_storage_account.unity_catalog.name == "dbxdevuc" && azurerm_databricks_access_connector.this.name == "dbx-dev-ac"
    error_message = "Workspace, Access Connector and UC storage must still be created."
  }
}

run "rejects_vnet_injection_without_cidr" {
  command = plan

  variables {
    vnet_cidr = null
  }

  expect_failures = [azurerm_virtual_network.this]
}

# ── Name handling ───────────────────────────────────────────────────────────

run "explicit_storage_account_name_wins" {
  command = plan

  variables {
    uc_storage_account_name = "customucstore01"
  }

  assert {
    condition     = azurerm_storage_account.unity_catalog.name == "customucstore01"
    error_message = "An explicit uc_storage_account_name must be used verbatim."
  }
}

run "derived_storage_account_name_is_truncated_to_24" {
  command = plan

  variables {
    workspace_name = "a-very-long-workspace-name-123"
  }

  assert {
    condition     = length(azurerm_storage_account.unity_catalog.name) == 24
    error_message = "The derived UC storage account name must be cut to 24 characters."
  }
}

# ── Validations ─────────────────────────────────────────────────────────────

run "rejects_invalid_sku" {
  command = plan

  variables {
    sku = "enterprise"
  }

  expect_failures = [var.sku]
}

run "rejects_vnet_too_small_for_databricks_subnets" {
  command = plan

  variables {
    vnet_cidr = "10.200.0.0/24" # subnets would be /27, Databricks needs /26
  }

  expect_failures = [var.vnet_cidr]
}

run "rejects_malformed_cidr" {
  command = plan

  variables {
    vnet_cidr = "10.200.0.0"
  }

  expect_failures = [var.vnet_cidr]
}

run "rejects_workspace_name_with_uppercase_or_underscore" {
  command = plan

  variables {
    workspace_name = "Dbx_Dev"
  }

  expect_failures = [var.workspace_name]
}

run "rejects_workspace_name_too_long_for_storage_slug" {
  command = plan

  variables {
    workspace_name = "this-workspace-name-is-thirty-one"
  }

  expect_failures = [var.workspace_name]
}

run "rejects_nat_idle_timeout_out_of_range" {
  command = plan

  variables {
    nat_gateway_idle_timeout_in_minutes = 121
  }

  expect_failures = [var.nat_gateway_idle_timeout_in_minutes]
}

run "rejects_invalid_storage_account_name" {
  command = plan

  variables {
    uc_storage_account_name = "Has-Hyphens"
  }

  expect_failures = [var.uc_storage_account_name]
}

run "rejects_invalid_replication_type" {
  command = plan

  variables {
    uc_storage_replication_type = "XRS"
  }

  expect_failures = [var.uc_storage_replication_type]
}

# ── Enhanced security monitoring (0.3.0) ────────────────────────────────────

# Off (the default): no enhanced_security_compliance block, the 0.2.1 shape.
run "enhanced_security_monitoring_off_by_default" {
  command = plan

  assert {
    condition     = length(azurerm_databricks_workspace.this.enhanced_security_compliance) == 0
    error_message = "By default the workspace must have no enhanced_security_compliance block."
  }
}

run "enhanced_security_monitoring_can_be_enabled" {
  command = plan

  variables {
    enhanced_security_monitoring_enabled = true
  }

  assert {
    condition     = length(azurerm_databricks_workspace.this.enhanced_security_compliance) == 1 && azurerm_databricks_workspace.this.enhanced_security_compliance[0].enhanced_security_monitoring_enabled == true
    error_message = "enhanced_security_monitoring_enabled = true must turn on monitoring in the block."
  }

  # Only monitoring: the compliance security profile cannot be turned off
  # again without a new workspace, so the module never sets it.
  assert {
    condition     = azurerm_databricks_workspace.this.enhanced_security_compliance[0].compliance_security_profile_enabled != true
    error_message = "The compliance security profile must not be turned on."
  }
}

run "rejects_enhanced_security_monitoring_without_premium" {
  command = plan

  variables {
    enhanced_security_monitoring_enabled = true
    sku                                  = "standard"
  }

  expect_failures = [azurerm_databricks_workspace.this]
}
