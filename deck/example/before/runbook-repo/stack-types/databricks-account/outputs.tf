output "group_ids" {
  description = "Account group id per group name"
  value       = { for name, g in databricks_group.this : name => g.id }
}
