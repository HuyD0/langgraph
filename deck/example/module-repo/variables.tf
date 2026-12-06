# What the module accepts. The code that calls it (the databricks-service
# layer of the __DECK_REPO_RUNBOOK_TITLE__) passes these in; nothing here reads a file.

# --- Placement ---------------------------------------------------------------

variable "env" {
  description = "The environment's name (dev, uat, prod). The prefix of the compute policy's name."
  type        = string
}

variable "tags" {
  description = "Tags put on every SQL warehouse of the workspace."
  type        = map(string)
  default     = {}
}

# --- Who may use what, and the compute policy ---------------------------------

variable "user_group" {
  description = "The group that may use the single-node compute policy and every SQL warehouse (CAN_USE)."
  type        = string
}

variable "allowed_node_types" {
  description = "Node types a cluster under the policy may use. The first one is the default."
  type        = list(string)
}

variable "max_autotermination_minutes" {
  description = "The longest auto-termination a cluster under the policy may set, in minutes."
  type        = number
}

# --- SQL warehouses ----------------------------------------------------------

# One SQL warehouse per key; the key is the warehouse's name. The object type
# lists every attribute a warehouse may carry. An attribute that is not listed
# is not an error: Terraform drops it when it converts the value, so the
# module never sees it. The rules for the values are the validation blocks.
variable "warehouses" {
  description = "SQL warehouses to make, by name. cluster_size: the warehouse's size. auto_stop_mins: idle minutes before it stops. max_clusters: the most clusters it may start when busy (1 if not set). tags: tags for this warehouse alone, added to var.tags."
  type = map(object({
    cluster_size   = string
    auto_stop_mins = number
    max_clusters   = optional(number, 1)
    tags           = optional(map(string), {})
  }))
  default = {}

  # The same list as the runbook's validations.tf, on purpose: this rule
  # protects the module's input whatever code calls it. Keep the two the same.
  validation {
    condition = alltrue([
      for w in values(var.warehouses) : contains(
        ["2X-Small", "X-Small", "Small", "Medium", "Large", "X-Large", "2X-Large", "3X-Large", "4X-Large", "5X-Large"],
        w.cluster_size,
      )
    ])
    error_message = "Each warehouse's cluster_size must be one of: 2X-Small, X-Small, Small, Medium, Large, X-Large, 2X-Large, 3X-Large, 4X-Large, 5X-Large."
  }

  # To Databricks, 0 means "never stop": the warehouse would run, and cost,
  # all night. The lowest value allowed here is 1.
  validation {
    condition     = alltrue([for w in values(var.warehouses) : w.auto_stop_mins >= 1 && w.auto_stop_mins <= 120])
    error_message = "Each warehouse's auto_stop_mins must be between 1 and 120. 0 would mean the warehouse never stops."
  }

  # max_clusters: each extra cluster is billed while it runs, so the platform
  # allows at most 4. A warehouse with none set gets 1, as every one had before 1.1.0.
  validation {
    condition     = alltrue([for w in values(var.warehouses) : w.max_clusters >= 1 && w.max_clusters <= 4])
    error_message = "Each warehouse's max_clusters must be between 1 and 4. A warehouse with no max_clusters gets 1."
  }
}
