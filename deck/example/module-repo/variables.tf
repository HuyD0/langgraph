# --- Placement ---------------------------------------------------------------

variable "workspace_name" {
  description = "Name of the Azure Databricks workspace. Also the prefix for every derived resource name (VNet, subnets, NSG, NAT gateway, Access Connector, UC storage account)."
  type        = string

  # 3-30 chars so that derived names stay valid everywhere: the UC storage
  # account slug (name + "uc", hyphens stripped) must fit in 24 characters,
  # and Databricks workspace names must be >= 3.
  validation {
    condition     = can(regex("^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$", var.workspace_name))
    error_message = "workspace_name must be 3-30 lowercase alphanumerics or hyphens, and start/end with an alphanumeric."
  }
}

variable "resource_group_name" {
  description = "Existing resource group to deploy into. The module never creates or deletes it."
  type        = string
}

variable "location" {
  description = "Azure region"
  type        = string
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default     = {}
}

# --- Network -----------------------------------------------------------------

variable "enable_vnet_injection" {
  description = "Deploy the workspace into a VNet this module creates (VNet, delegated subnets, NSG, optional NAT gateway). Set to false for a Databricks-managed VNet: no network resources are created, vnet_cidr and enable_nat_gateway are ignored, and Secure Cluster Connectivity (no_public_ip) still applies."
  type        = bool
  default     = true
}

variable "vnet_cidr" {
  description = "Address space for the VNet used for VNet injection. The two delegated subnets are carved as the first two /N+3 blocks. Required when enable_vnet_injection = true, ignored otherwise."
  type        = string
  default     = null
  nullable    = true

  # Databricks requires each delegated subnet to be /26 or larger. Subnets are
  # cidrsubnet(vnet_cidr, 3, n), so the VNet must be /23 or larger. Both
  # checks are wrapped in can() so a malformed value is reported by this
  # validation rather than as an expression error (Terraform 1.5.7 does not
  # fold errors inside a condition into a validation failure).
  # "Set when injection is on" is a precondition on the VNet (network.tf):
  # validation blocks cannot reference other variables before Terraform 1.9.
  validation {
    condition = (
      var.vnet_cidr == null
      || (can(cidrhost(var.vnet_cidr, 0)) && can(regex("/(1[6-9]|2[0-3])$", var.vnet_cidr)))
    )
    error_message = "vnet_cidr must be a valid IPv4 CIDR between /16 and /23 (each Databricks subnet must be at least /26)."
  }
}

variable "enable_nat_gateway" {
  description = "Attach a NAT gateway (Standard SKU + one Standard public IP) to both subnets for cluster egress. The gateway and IP are the main idle cost. With it set to false the subnets have no egress at all, because default outbound access is disabled. Ignored when enable_vnet_injection = false."
  type        = bool
  default     = true
}

variable "nat_gateway_idle_timeout_in_minutes" {
  description = "Idle TCP timeout for the NAT gateway, in minutes (4-120)."
  type        = number
  default     = 4

  validation {
    condition     = var.nat_gateway_idle_timeout_in_minutes >= 4 && var.nat_gateway_idle_timeout_in_minutes <= 120
    error_message = "nat_gateway_idle_timeout_in_minutes must be between 4 and 120."
  }
}

# --- Workspace ---------------------------------------------------------------

variable "sku" {
  description = "Databricks workspace SKU: standard | premium | trial"
  type        = string
  default     = "premium"

  validation {
    condition     = contains(["standard", "premium", "trial"], var.sku)
    error_message = "SKU must be one of: standard, premium, trial."
  }
}

variable "managed_resource_group_name" {
  description = "Name of the managed resource group created by Databricks. Leave null to auto-generate."
  type        = string
  default     = null
  nullable    = true
}

variable "no_public_ip" {
  description = "Enable Secure Cluster Connectivity (no public IP on clusters)"
  type        = bool
  default     = true
}

variable "public_network_access_enabled" {
  description = "Allow public network access to the workspace front end. Private Link is out of scope for this module version; see CHANGELOG."
  type        = bool
  default     = true
}

variable "infrastructure_encryption_enabled" {
  description = "Enable secondary layer of encryption on DBFS root with platform-managed keys. Premium SKU only."
  type        = bool
  default     = true
}

variable "enhanced_security_monitoring_enabled" {
  description = "Enhanced security monitoring on the workspace: a hardened compute image with antivirus and file-integrity monitoring on classic compute. Premium SKU only. false (the default) sends no enhanced_security_compliance block, as before 0.3.0."
  type        = bool
  default     = false
}

# --- Unity Catalog storage ---------------------------------------------------

variable "uc_storage_account_name" {
  description = "Storage account name for Unity Catalog ADLS Gen2 (globally unique, 3-24 lowercase alphanumerics). Leave null to derive from workspace_name."
  type        = string
  default     = null
  nullable    = true

  validation {
    condition     = var.uc_storage_account_name == null || can(regex("^[a-z0-9]{3,24}$", var.uc_storage_account_name))
    error_message = "uc_storage_account_name must be 3-24 lowercase alphanumerics."
  }
}

variable "uc_storage_replication_type" {
  description = "Replication for the UC storage account. LRS is the cheapest; use GRS/ZRS where durability matters."
  type        = string
  default     = "LRS"

  validation {
    condition     = contains(["LRS", "ZRS", "GRS", "RAGRS", "GZRS", "RAGZRS"], var.uc_storage_replication_type)
    error_message = "uc_storage_replication_type must be one of: LRS, ZRS, GRS, RAGRS, GZRS, RAGZRS."
  }
}
