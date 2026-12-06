# The runbook's own checks of the teams' warehouses.yml files. Each message
# names the file, the entry and the key, in the words of the YAML, so whoever
# wrote the entry knows what to fix.
#
# The workspace module checks the sizes again in its variables.tf, on purpose:
# it protects its own inputs whatever code calls it. The two lists must stay
# the same, or a plan fails where nobody expects it.

locals {
  # The sizes Databricks offers for a SQL warehouse.
  cluster_sizes = ["2X-Small", "X-Small", "Small", "Medium", "Large", "X-Large", "2X-Large", "3X-Large", "4X-Large", "5X-Large"]

  # Every team's warehouses.yml, as it is written.
  files = {
    for f in fileset(var.config_dir, "*/warehouses.yml") :
    f => yamldecode(file("${var.config_dir}/${f}"))
  }

  # Every entry, under "<team folder>/warehouses.yml, entry <name>".
  entries = merge([
    for f, y in local.files : {
      for entry, w in try(y.warehouses, {}) : "${f}, entry ${entry}" => w
    }
  ]...)

  # What every file and every entry must set.
  missing_keys = concat(
    [for f, y in local.files : "${f} has no warehouses: key" if !can(y.warehouses)],
    flatten([
      for where, w in local.entries : [
        for key in ["cluster_size", "auto_stop_mins"] : "${where} has no ${key}" if !can(w[key])
      ]
    ]),
  )

  unknown_sizes = [
    for where, w in local.entries : "${where} asks for ${w.cluster_size}"
    if can(w.cluster_size) && !contains(local.cluster_sizes, try(tostring(w.cluster_size), ""))
  ]
}

resource "terraform_data" "validations" {
  lifecycle {
    precondition {
      condition     = length(local.missing_keys) == 0
      error_message = "Each team's warehouses.yml lists its entries under warehouses:, and each entry sets cluster_size and auto_stop_mins. Missing: ${join("; ", local.missing_keys)}."
    }

    precondition {
      condition     = length(local.unknown_sizes) == 0
      error_message = "A warehouse's cluster_size must be one of ${join(", ", local.cluster_sizes)}: ${join("; ", local.unknown_sizes)}."
    }
  }
}
