# Unit tests for this layer's plan: the network, the NAT gateway toggle, the
# names it derives and the checks on env.yml's values. Run with a mocked
# provider: no cloud credentials, no state. mock_provider needs Terraform 1.7
# or newer; the stacks run 1.5.7, so these tests run in this repo's own checks
# on a pull request, never in a stack:
#
#   terraform init -backend=false && terraform test
#
# The layer reads env.yml itself: each run points config_dir at a folder
# (tests/config is the example environment; tests/fixtures/<case> changes one line).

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
  config_dir = "tests/config"
}

# ── Happy path (VNet injection on) ───────────────────────────────────────────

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
    condition     = azurerm_subnet.public[0].address_prefixes[0] == "10.60.0.0/25" && azurerm_subnet.private[0].address_prefixes[0] == "10.60.0.128/25"
    error_message = "Subnets must be the first two /N+3 blocks of the VNet."
  }

  assert {
    condition     = azurerm_databricks_workspace.this.custom_parameters[0].public_subnet_name == "dbx-dev-public-sn" && azurerm_databricks_workspace.this.custom_parameters[0].private_subnet_name == "dbx-dev-private-sn"
    error_message = "The workspace must be injected into this layer's subnets."
  }

  assert {
    condition     = azurerm_storage_account.unity_catalog.name == "dbxdevuc"
    error_message = "UC storage account name must be derived from workspace_name with hyphens stripped and a 'uc' suffix."
  }

  assert {
    condition     = azurerm_databricks_workspace.this.custom_parameters[0].no_public_ip == true
    error_message = "Secure Cluster Connectivity must be on."
  }
}

# ── NAT gateway toggle ───────────────────────────────────────────────────────

run "nat_gateway_can_be_disabled" {
  command = plan

  variables {
    config_dir = "tests/fixtures/nat-off"
  }

  assert {
    condition = (
      length(azurerm_nat_gateway.this) == 0
      && length(azurerm_public_ip.nat) == 0
      && length(azurerm_nat_gateway_public_ip_association.this) == 0
      && length(azurerm_subnet_nat_gateway_association.public) == 0
      && length(azurerm_subnet_nat_gateway_association.private) == 0
    )
    error_message = "enable_nat_gateway: false must remove the gateway, its IP and both associations."
  }

  assert {
    condition     = output.nat_public_ip_address == null
    error_message = "The NAT output must be null when the gateway is disabled."
  }
}

# ── VNet injection off (Databricks-managed VNet) ────────────────────────────

run "vnet_injection_off_creates_no_network" {
  command = plan

  variables {
    config_dir = "tests/fixtures/managed-vnet"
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
    error_message = "enable_vnet_injection: false must create no VNet, subnets, NSG or associations."
  }

  # Azure rejects the default storage firewall on a Databricks-managed VNet.
  assert {
    condition     = azurerm_databricks_workspace.this.default_storage_firewall_enabled != true
    error_message = "enable_vnet_injection: false must not enable the default storage firewall."
  }

  # enable_nat_gateway is still true in the fixture and must be ignored.
  assert {
    condition     = length(azurerm_nat_gateway.this) == 0 && length(azurerm_public_ip.nat) == 0
    error_message = "enable_nat_gateway must be ignored when VNet injection is off."
  }

  assert {
    condition = (
      azurerm_databricks_workspace.this.custom_parameters[0].no_public_ip == true
      && azurerm_databricks_workspace.this.custom_parameters[0].virtual_network_id == null
      && azurerm_databricks_workspace.this.custom_parameters[0].public_subnet_name == null
      && azurerm_databricks_workspace.this.custom_parameters[0].private_subnet_name == null
    )
    error_message = "The workspace must still be planned with SCC on and no VNet-injection parameters."
  }

  assert {
    condition     = azurerm_databricks_workspace.this.network_security_group_rules_required == null
    error_message = "NSG rule mode must not be set for a Databricks-managed VNet."
  }

  # The rest of the layer is unaffected.
  assert {
    condition     = azurerm_storage_account.unity_catalog.name == "dbxdevuc" && azurerm_databricks_access_connector.this.name == "dbx-dev-ac"
    error_message = "Workspace, Access Connector and UC storage must still be created."
  }
}

run "rejects_vnet_injection_without_cidr" {
  command = plan

  variables {
    config_dir = "tests/fixtures/no-cidr"
  }

  expect_failures = [azurerm_virtual_network.this]
}

# ── Enhanced security monitoring ────────────────────────────────────────────

# Off (left out of env.yml): no enhanced_security_compliance block.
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
    config_dir = "tests/fixtures/monitoring-on"
  }

  assert {
    condition     = length(azurerm_databricks_workspace.this.enhanced_security_compliance) == 1 && azurerm_databricks_workspace.this.enhanced_security_compliance[0].enhanced_security_monitoring_enabled == true
    error_message = "enhanced_security_monitoring_enabled: true must turn on monitoring in the block."
  }

  # Only monitoring: the compliance security profile cannot be turned off
  # again without a new workspace, so this layer never sets it.
  assert {
    condition     = azurerm_databricks_workspace.this.enhanced_security_compliance[0].compliance_security_profile_enabled != true
    error_message = "The compliance security profile must not be turned on."
  }
}
