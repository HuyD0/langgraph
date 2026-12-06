# One stack per environment x layer, from the template, for every team's
# config repo. The stack points at the environment folder in its team's
# config repo (project_root = environments/<env>), which holds the YAML; the
# runbook context copies the layer's Terraform in before init. A push to one
# team's config repo starts runs on that team's stacks only.

resource "spacelift_stack" "layer" {
  for_each = local.stacks

  name        = each.key
  space_id    = spacelift_space.env[each.value.env_key].id
  description = "${each.value.layer.layer} layer for ${each.value.env_key} (stack type ${each.value.stack_type})"
  labels      = each.value.labels

  repository   = each.value.repository
  branch       = "__DECK_BRANCH__"
  project_root = "environments/${each.value.env}"

  terraform_version       = "1.5.7"
  terraform_workflow_tool = "TERRAFORM_FOSS"
  manage_state            = false # azurerm backend, see TF_CLI_ARGS_init below

  # Foundational layers auto-confirm; everything else waits for a human. An
  # environment can override a layer with `autodeploy: { <layer>: <bool> }`.
  autodeploy = try(each.value.settings.autodeploy[each.value.layer.name], each.value.layer.autodeploy, false)
}

# Which runbook folder to copy in.
resource "spacelift_environment_variable" "stack_type" {
  for_each = local.stacks

  stack_id = spacelift_stack.layer[each.key].id
  name     = "STACK_TYPE"
  value    = each.value.stack_type
  # Not a secret: keep it readable so run logs and the Environment tab show it.
  write_only = false
}

# Which __DECK_REPO_RUNBOOK_TITLE__ branch this stack's runs copy in (the runbook
# context's hook reads it). Each stack has its own: to see a branch's plan, the
# team changes it on one stack in Spacelift, triggers a run, then changes it
# back to __DECK_BRANCH__. Terraform sets it when the stack is made and then
# leaves the value alone, so the admin stack's own runs never change it.
resource "spacelift_environment_variable" "runbook_ref" {
  for_each = local.stacks

  stack_id = spacelift_stack.layer[each.key].id
  name     = "RUNBOOK_REF"
  value    = "__DECK_BRANCH__"
  # Not a secret: keep it readable so run logs and the Environment tab show it.
  write_only = false

  lifecycle {
    ignore_changes = [value]
  }
}

# azurerm backend per stack: shared state account from the environment YAML,
# key <env>/<stack-type>.tfstate (with the repo's prefix: sales-dev/...). Passed on the command line so the layer
# code can keep an empty backend "azurerm" {} block.
resource "spacelift_environment_variable" "backend" {
  for_each = local.stacks

  stack_id = spacelift_stack.layer[each.key].id
  name     = "TF_CLI_ARGS_init"
  value = join(" ", concat(
    [
      "-backend-config=resource_group_name=${each.value.settings.state.resource_group}",
      "-backend-config=storage_account_name=${each.value.settings.state.storage_account}",
      "-backend-config=container_name=${each.value.settings.state.container}",
      "-backend-config=key=${each.value.env_key}/${each.value.stack_type}.tfstate",
      "-backend-config=use_azuread_auth=true",
    ],
    var.azure_auth_mode == "oidc" ? ["-backend-config=use_oidc=true"] : [],
  ))
  # Not a secret: keep it readable so run logs and the Environment tab show it.
  write_only = false
}

# Layer dependencies with output references: the one the template declares,
# foundation -> service, in each environment. Spacelift starts the dependent
# stack after a successful upstream apply and hands it the named outputs. The
# account stack has none: it runs on its own lifecycle.
resource "spacelift_stack_dependency" "layer" {
  for_each = local.dependencies

  stack_id            = spacelift_stack.layer[each.value.stack].id
  depends_on_stack_id = spacelift_stack.layer[each.value.depends_on].id
}

resource "spacelift_stack_dependency_reference" "layer" {
  for_each = local.dependency_references

  stack_dependency_id = spacelift_stack_dependency.layer[each.value.dependency].id
  output_name         = each.value.output
  input_name          = each.value.input
}
