# The folder with the environment's YAML. '.' in a stack (the config sits next
# to the code).
variable "config_dir" {
  description = "Folder holding env.yml. '.' in a stack."
  type        = string
  default     = "."
}
