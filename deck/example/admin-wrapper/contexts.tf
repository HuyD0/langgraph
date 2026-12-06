# Contexts carry shared variables and hooks. They attach by name (admin stack)
# or by autoattach label (layer stacks). Secret values are created empty and
# typed into Spacelift; lifecycle ignore_changes keeps Terraform from
# blanking them on the next apply.

# --- Azure / Databricks credentials -----------------------------------------------
# One deployment service principal signs in to Azure and to Databricks.
# oidc: each run's short-lived token is exchanged for access; nothing is stored.
# client_secret: the same service principal with a secret set in Spacelift.
resource "spacelift_context" "azure_credential" {
  name        = "azure-credential-context"
  space_id    = spacelift_space.infrastructure.id
  labels      = ["autoattach:azure"]
  description = "Deployment identity for azurerm, the azurerm backend and the Databricks provider (${var.azure_auth_mode})."
}

locals {
  azure_common_vars = {
    ARM_CLIENT_ID         = var.arm_client_id
    ARM_TENANT_ID         = var.arm_tenant_id
    ARM_SUBSCRIPTION_ID   = var.arm_subscription_id
    ARM_USE_AZUREAD       = "true" # state blob access through Entra, not storage keys
    DATABRICKS_ACCOUNT_ID = var.databricks_account_id
    DATABRICKS_CLIENT_ID  = var.arm_client_id
  }
  azure_oidc_vars = {
    ARM_USE_OIDC                   = "true"
    ARM_OIDC_TOKEN_FILE_PATH       = "/mnt/workspace/spacelift.oidc"
    DATABRICKS_AUTH_TYPE           = "file-oidc"
    DATABRICKS_OIDC_TOKEN_FILEPATH = "/mnt/workspace/spacelift.oidc"
  }
  azure_secret_vars = {
    DATABRICKS_AUTH_TYPE = "azure-client-secret"
  }
  azure_vars = merge(
    local.azure_common_vars,
    var.azure_auth_mode == "oidc" ? local.azure_oidc_vars : local.azure_secret_vars,
  )
}

resource "spacelift_environment_variable" "azure" {
  for_each = local.azure_vars

  context_id = spacelift_context.azure_credential.id
  name       = each.key
  value      = each.value
  # Not a secret: keep it readable so run logs and the Environment tab show it.
  write_only = false
}

# Only in client_secret mode: created empty, then typed into Spacelift.
# write_only means Spacelift never shows the value again.
resource "spacelift_environment_variable" "azure_secret" {
  for_each = var.azure_auth_mode == "client_secret" ? toset(["ARM_CLIENT_SECRET", "DATABRICKS_CLIENT_SECRET"]) : toset([])

  context_id = spacelift_context.azure_credential.id
  name       = each.value
  value      = ""
  write_only = true

  lifecycle {
    ignore_changes = [value]
  }
}

# --- Runbook: copy the layer's Terraform in before init -----------------------------
resource "spacelift_context" "runbook" {
  name        = "runbook-context"
  space_id    = spacelift_space.infrastructure.id
  labels      = ["autoattach:terraform"]
  description = "Clones the __DECK_REPO_RUNBOOK_TITLE__ and copies stack-types/$STACK_TYPE into the project root before init."

  # The token is used by git for every github.com URL, so the clone below
  # signs in. Nothing here prints the token. Terraform fetches the workspace
  # module from Spacelift's module registry, which needs no token here: the
  # stack's Space must be able to see the module's.
  # RUNBOOK_REF names the branch to clone. It is each stack's own variable
  # (stacks.tf), not this context's, so pointing one stack at a branch leaves
  # every other stack on __DECK_BRANCH__.
  before_init = [
    "test -n \"$STACK_TYPE\" || { echo 'STACK_TYPE is not set'; exit 1; }",
    "test -n \"$GITHUB_TOKEN\" || { echo 'GITHUB_TOKEN is not set'; exit 1; }",
    "git config --global url.\"https://x-access-token:$${GITHUB_TOKEN}@github.com/\".insteadOf \"https://github.com/\"",
    "git clone --quiet --depth 1 --branch \"$${RUNBOOK_REF:-__DECK_BRANCH__}\" \"https://github.com/${var.github_namespace}/${var.runbook_repo}.git\" /mnt/workspace/_runbook",
    "test -d \"/mnt/workspace/_runbook/stack-types/$STACK_TYPE\" || { echo \"no stack-types/$STACK_TYPE in the __DECK_REPO_RUNBOOK_TITLE__\"; exit 1; }",
    "cp -R \"/mnt/workspace/_runbook/stack-types/$STACK_TYPE/.\" .",
  ]
}

resource "spacelift_environment_variable" "runbook_token" {
  context_id = spacelift_context.runbook.id
  name       = "GITHUB_TOKEN"
  value      = var.github_token
  write_only = true

  lifecycle {
    ignore_changes = [value]
  }
}

# --- Config: the admin stack reads every team's config repo -----------------------
resource "spacelift_context" "config" {
  name        = "config-context"
  space_id    = "root"
  description = "Clones every team's config repo into ./_config/<name> so the admin stack can read each one's environments."

  before_init = concat(
    [
      "test -n \"$GITHUB_TOKEN\" || { echo 'GITHUB_TOKEN is not set'; exit 1; }",
      "git config --global url.\"https://x-access-token:$${GITHUB_TOKEN}@github.com/\".insteadOf \"https://github.com/\"",
      "rm -rf _config",
    ],
    [
      for name, c in var.config_repos :
      "git clone --quiet --depth 1 --branch \"$${CONFIG_REF:-__DECK_BRANCH__}\" \"https://github.com/${var.github_namespace}/${c.repository}.git\" _config/${name}"
    ],
  )
}

resource "spacelift_environment_variable" "config_ref" {
  context_id = spacelift_context.config.id
  name       = "CONFIG_REF"
  value      = "__DECK_BRANCH__"
  # Not a secret: keep it readable so run logs and the Environment tab show it.
  write_only = false
}

resource "spacelift_environment_variable" "config_token" {
  context_id = spacelift_context.config.id
  name       = "GITHUB_TOKEN"
  value      = var.github_token
  write_only = true

  lifecycle {
    ignore_changes = [value]
  }
}
