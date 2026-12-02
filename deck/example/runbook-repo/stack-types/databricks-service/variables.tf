# The folder with the environment's YAML. '.' in a stack (the config sits next
# to the code); the layer's tests point it at a fixture.
variable "config_dir" {
  description = "Folder holding env.yml and the team folders. '.' in a stack."
  type        = string
  default     = "."
}

# ── From the databricks-foundation stack (dependency output references) ───────
# These four cannot come from YAML: they are created by the foundation stack.
# Spacelift passes them in as variables.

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
