locals {
  config_dir = var.config_dir != null ? var.config_dir : "${path.root}/_config"

  # The stack-set template: which layers every environment gets.
  template = yamldecode(file("${path.module}/config/templates/databricks.yml"))

  # One folder per environment in the config repo (environments/<env>/env.yml).
  environment_names = [
    for f in fileset(local.config_dir, "environments/*/env.yml") : basename(dirname(f))
  ]

  # Spacelift settings per environment, kept in this wrapper.
  settings = {
    for env in local.environment_names :
    env => yamldecode(file("${path.module}/config/environments/${env}.yml"))
  }

  # Environment x layer => one stack. Key is the stack name.
  stacks = merge([
    for env in local.environment_names : {
      for layer in local.template.layers :
      "${env}-${layer.name}" => {
        env        = env
        settings   = local.settings[env]
        layer      = layer
        stack_type = layer.stack_type
        labels = concat(
          ["env:${env}", "layer:${layer.layer}", "stack-type:${layer.stack_type}", "managed-by:admin-wrapper"],
          try(layer.labels, []),
        )
      }
    }
  ]...)

  # Dependencies from the template, resolved to stack names.
  dependencies = merge([
    for name, s in local.stacks : {
      for dep in try(s.layer.depends_on, []) :
      "${name}->${s.env}-${dep.layer}" => {
        stack      = name
        depends_on = "${s.env}-${dep.layer}"
        references = try(dep.references, [])
      }
    }
  ]...)

  dependency_references = merge([
    for key, d in local.dependencies : {
      for r in d.references :
      "${key}:${r.output}" => { dependency = key, output = r.output, input = r.input }
    }
  ]...)
}
