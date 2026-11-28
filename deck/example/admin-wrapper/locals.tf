locals {
  config_dir = var.config_dir != null ? var.config_dir : "${path.root}/_config"

  # The stack-set template: which layers every environment gets.
  template = yamldecode(file("${path.module}/config/templates/databricks.yml"))

  # One YAML file per environment in the __DECK_REPO_CONFIG_TITLE__.
  env_files = fileset(local.config_dir, "environments/*.yml")
  environments = {
    for f in local.env_files :
    trimsuffix(basename(f), ".yml") => yamldecode(file("${local.config_dir}/${f}"))
  }

  # Environment x layer => one stack. Key is the stack name.
  stacks = merge([
    for env, cfg in local.environments : {
      for layer in local.template.layers :
      "${env}-${layer.name}" => {
        env        = env
        cfg        = cfg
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

  # Per-stack TF_VAR_* from the environment YAML's `vars` map. Every stack of
  # the environment gets the whole map; Terraform ignores TF_VAR_* that a
  # layer does not declare. Lists and maps are passed as JSON.
  stack_vars = merge([
    for name, s in local.stacks : {
      for k, v in try(s.cfg.vars, {}) :
      "${name}:${k}" => {
        stack = name
        name  = "TF_VAR_${k}"
        value = can(tostring(v)) ? tostring(v) : jsonencode(v)
      }
    }
  ]...)
}
