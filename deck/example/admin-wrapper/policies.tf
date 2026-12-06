# Policies live in policies/*.rego and attach through autoattach labels: a
# policy labelled "autoattach:foo" attaches to every stack labelled "foo" in
# the Space tree (inherit_entities is on). Each stack's labels come from the
# template in config/templates/databricks.yml.

resource "spacelift_policy" "deny_non_main_push" {
  name        = "deny-non-main-push"
  type        = "GIT_PUSH"
  engine_type = "REGO_V1"
  space_id    = spacelift_space.infrastructure.id
  body        = file("${path.module}/policies/deny_non_main_push.rego")
  labels      = ["autoattach:terraform"]
  description = "Spacelift's default, made explicit: a change under the stack's folder gets a tracked run on the tracked branch and a proposed run in a pull request; everything else is ignored."
}

resource "spacelift_policy" "restrict_terraform_version" {
  name        = "restrict-terraform-version"
  type        = "APPROVAL"
  engine_type = "REGO_V1"
  space_id    = spacelift_space.infrastructure.id
  body        = file("${path.module}/policies/restrict_terraform_version.rego")
  labels      = ["autoattach:terraform"]
  description = "Runs on Terraform 1.5.7 proceed; any other version waits for a reviewer."
}
