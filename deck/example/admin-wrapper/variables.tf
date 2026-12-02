# --- Repositories ---------------------------------------------------------------
variable "github_namespace" {
  description = "GitHub organisation that owns every repo below."
  type        = string
  default     = "example-org"
}

variable "config_repo" {
  description = "Repository holding one folder per environment: environments/<env>/ (env.yml and the team folders). The layer stacks point at it."
  type        = string
  default     = "__DECK_REPO_CONFIG_NAME__"
}

variable "runbook_repo" {
  description = "Repository holding the per-layer Terraform under stack-types/<STACK_TYPE>/. Copied in by the runbook context before init."
  type        = string
  default     = "__DECK_REPO_RUNBOOK_NAME__"
}

variable "config_dir" {
  description = "Directory where the __DECK_REPO_CONFIG_TITLE__ has been cloned. Defaults to ./_config, which the config-context clone hook fills before init."
  type        = string
  default     = null
}

# --- Credentials (identifiers only; secrets are set in Spacelift) ------------------
variable "azure_auth_mode" {
  description = "How the layer stacks sign in to Azure and Databricks: oidc (short-lived token, no stored secret) or client_secret (ARM_CLIENT_SECRET / DATABRICKS_CLIENT_SECRET set in the Spacelift UI)."
  type        = string
  default     = "client_secret"
  validation {
    condition     = contains(["oidc", "client_secret"], var.azure_auth_mode)
    error_message = "azure_auth_mode must be oidc or client_secret."
  }
}

variable "arm_client_id" {
  description = "Client (application) ID of the deployment service principal."
  type        = string
}

variable "arm_tenant_id" {
  description = "Entra tenant ID."
  type        = string
}

variable "arm_subscription_id" {
  description = "Azure subscription the platform deploys into."
  type        = string
}

variable "databricks_account_id" {
  description = "Databricks account ID (accounts.azuredatabricks.net)."
  type        = string
}

variable "github_token" {
  description = "Token the clone hooks use to read the config and runbook repos. Leave empty: the real value is set in Spacelift and Terraform ignores later changes."
  type        = string
  default     = ""
  sensitive   = true
}
