variable "env" {
  description = "Environment name, e.g. dev. Used in tags only; names come from workspace_name."
  type        = string
}

variable "location" {
  type = string
}

variable "workspace_name" {
  description = "Workspace name and prefix for every derived resource name (module rule: 3-30 lowercase alphanumerics and hyphens)."
  type        = string
}

variable "resource_group_name" {
  type = string
}

variable "enable_vnet_injection" {
  description = "true = the workspace's clusters run in a VNet this layer creates (VNet injection, NSG, optional NAT). false = Databricks-managed VNet, nothing else created; vnet_cidr and enable_nat_gateway are then ignored."
  type        = bool
  default     = true
}

variable "vnet_cidr" {
  description = "Required when enable_vnet_injection is true."
  type        = string
  default     = null
}

variable "enable_nat_gateway" {
  description = "false removes the NAT gateway and its public IP, the main idle cost, and leaves the workspace without egress."
  type        = bool
  default     = true
}

variable "tags" {
  type    = map(string)
  default = {}
}

variable "enhanced_security_monitoring_enabled" {
  description = "Passed to the workspace module (0.3.0 or later). true needs the premium SKU; turning it on updates the workspace in place."
  type        = bool
  default     = false
}

variable "infrastructure_encryption_enabled" {
  description = "Passed to the workspace module, whose default is also true."
  type        = bool
  default     = true
}
