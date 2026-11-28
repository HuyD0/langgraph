variable "env" {
  type = string
}

variable "databricks_account_id" {
  type = string
}

variable "databricks_client_id" {
  description = "Client ID the Spacelift runs sign in as; it is granted workspace ADMIN so it can manage workspace objects."
  type        = string
}

variable "metastore_id" {
  description = "Existing regional metastore. One per region per account; never created here."
  type        = string
}

# ── From the databricks-foundation stack (dependency output references) ───────

variable "workspace_url" {
  type = string
}

variable "workspace_resource_id" {
  description = "Numeric Databricks workspace ID"
  type        = string
}

variable "access_connector_id" {
  type = string
}

variable "uc_storage_url" {
  description = "abfss:// URL of the workspace's Unity Catalog container"
  type        = string
}

# ── Environment config ───────────────────────────────────────────────────────

variable "catalog_name" {
  type    = string
  default = "dev"
}

variable "schemas" {
  type    = list(string)
  default = ["raw", "curated"]
}

variable "admin_group" {
  description = "Account group that owns the catalog and gets workspace ADMIN."
  type        = string
  default     = "dbx-dev-admins"
}

variable "user_group" {
  description = "Account group with workspace USER and scoped catalog privileges."
  type        = string
  default     = "dbx-dev-users"
}

variable "allowed_node_types" {
  description = "Node types the cluster policy allows. Keep within the regional vCPU quota."
  type        = list(string)
  default     = ["Standard_DS3_v2", "Standard_D4ds_v4"]
}

variable "max_autotermination_minutes" {
  type    = number
  default = 20
}

# One SQL warehouse per key. The key is a short name, such as a team's; the
# warehouse is called <env>-<key>. Set under vars.warehouses in the config
# repo's environments/<env>.yml; it arrives as TF_VAR_warehouses, as JSON.
variable "warehouses" {
  description = "SQL warehouses to create, keyed by short name."
  type = map(object({
    size           = string
    auto_stop_mins = number
    max_clusters   = optional(number, 1)
  }))
  default = {}
  validation {
    condition = alltrue([
      for w in values(var.warehouses) : contains(
        ["2X-Small", "X-Small", "Small", "Medium", "Large", "X-Large", "2X-Large", "3X-Large", "4X-Large", "5X-Large"],
        w.size,
      )
    ])
    error_message = "Each warehouse's size must be one of: 2X-Small, X-Small, Small, Medium, Large, X-Large, 2X-Large, 3X-Large, 4X-Large, 5X-Large."
  }

  # To Databricks, 0 means "never stop": the warehouse would run, and cost,
  # all night. The lowest value allowed here is 1, so that cannot be written.
  validation {
    condition = alltrue([
      for w in values(var.warehouses) : w.auto_stop_mins >= 1 && w.auto_stop_mins <= 120
    ])
    error_message = "Each warehouse's auto_stop_mins must be between 1 and 120. 0 would mean the warehouse never stops."
  }

  # max_clusters: how far a warehouse may scale out under load. It becomes
  # max_num_clusters, which the provider's page says "Defaults to `1`". Left
  # out, it is 1, as before the setting existed, so no warehouse changes. Each
  # extra cluster is billed like the first while it runs, so the platform
  # allows at most 4.
  validation {
    condition = alltrue([
      for w in values(var.warehouses) : w.max_clusters >= 1 && w.max_clusters <= 4
    ])
    error_message = "Each warehouse's max_clusters must be between 1 and 4. Leave it out for 1."
  }
}

variable "tags" {
  type    = map(string)
  default = {}
}
