# Space tree: root -> infrastructure -> platform-engineering -> databricks ->
# one Space per environment of each config repo (dev, sales-dev). inherit_entities lets contexts and policies
# defined higher up apply below.

resource "spacelift_space" "infrastructure" {
  name             = "infrastructure"
  parent_space_id  = "root"
  inherit_entities = true
  description      = "Everything the platform team manages with Spacelift."
}

resource "spacelift_space" "platform_engineering" {
  name             = "platform-engineering"
  parent_space_id  = spacelift_space.infrastructure.id
  inherit_entities = true
  description      = "Platform team scope."
}

resource "spacelift_space" "databricks" {
  name             = "databricks"
  parent_space_id  = spacelift_space.platform_engineering.id
  inherit_entities = true
  description      = "Databricks platform; one child Space per environment."
}

resource "spacelift_space" "env" {
  for_each = local.settings

  name             = try(each.value.space, each.key)
  parent_space_id  = spacelift_space.databricks.id
  inherit_entities = true
  description      = "Environment ${each.key}: ${try(each.value.description, "no description")}"
  labels           = ["env:${each.key}"]
}
