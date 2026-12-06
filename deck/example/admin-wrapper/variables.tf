# --- Repositories ---------------------------------------------------------------
variable "github_namespace" {
  description = "GitHub organisation that owns every repo below."
  type        = string
  default     = "example-org"
}

# One config repo per team, all read by the same runbook repo and module. Each
# holds one folder per environment, environments/<env>/ (env.yml and the team
# folders), and gets the same stacks from the template. stack_prefix starts
# the names of its stacks, Spaces and state files, so two teams can each have
# a dev: dev-databricks-service and sales-dev-databricks-service.
variable "config_repos" {
  description = "Each team's config repository, by a short name: its repository and the prefix of its stacks' names."
  type = map(object({
    repository   = string
    stack_prefix = optional(string, "")
  }))
  default = {
    platform = { repository = "__DECK_REPO_CONFIG_NAME__" }
    sales    = { repository = "sales-config", stack_prefix = "sales-" }
  }
}

variable "runbook_repo" {
  description = "Repository holding the per-layer Terraform under stack-types/<STACK_TYPE>/. Copied in by the runbook context before init."
  type        = string
  default     = "__DECK_REPO_RUNBOOK_NAME__"
}

variable "config_dir" {
  description = "Directory where the config repos have been cloned, one folder per name in config_repos. Defaults to ./_config, which the config-context clone hook fills before init."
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
  description = "Token the clone hooks use to read the config and runbook repos. Empty here: the real value is set in Spacelift and Terraform ignores later changes."
  type        = string
  default     = ""
  sensitive   = true
}
