locals {
  config_dir = var.config_dir != null ? var.config_dir : "${path.root}/_config"

  # The stack-set template: which layers every environment gets.
  template = yamldecode(file("${path.module}/config/templates/databricks.yml"))

  # One folder per environment in each config repo (environments/<env>/env.yml),
  # known by its repo's stack prefix and its name: dev, sales-dev.
  environments = merge([
    for repo, c in var.config_repos : {
      for f in fileset("${local.config_dir}/${repo}", "environments/*/env.yml") :
      "${c.stack_prefix}${basename(dirname(f))}" => {
        env        = basename(dirname(f))
        repo       = repo
        repository = c.repository
      }
    }
  ]...)

  # Spacelift settings per environment, kept in this wrapper.
  settings = {
    for key, e in local.environments :
    key => yamldecode(file("${path.module}/config/environments/${key}.yml"))
  }

  # Environment x layer => one stack. Key is the stack name.
  stacks = merge([
    for key, e in local.environments : {
      for layer in local.template.layers :
      "${key}-${layer.name}" => {
        env        = e.env
        env_key    = key
        repository = e.repository
        settings   = local.settings[key]
        layer      = layer
        stack_type = layer.stack_type
        labels = concat(
          ["env:${e.env}", "config-repo:${e.repo}", "layer:${layer.layer}", "stack-type:${layer.stack_type}", "managed-by:admin-wrapper"],
          try(layer.labels, []),
        )
      }
    }
  ]...)

  # Dependencies from the template, resolved to stack names, within one
  # environment of one config repo.
  dependencies = merge([
    for name, s in local.stacks : {
      for dep in try(s.layer.depends_on, []) :
      "${name}->${s.env_key}-${dep.layer}" => {
        stack      = name
        depends_on = "${s.env_key}-${dep.layer}"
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
