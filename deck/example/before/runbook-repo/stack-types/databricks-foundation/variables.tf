# The only input this layer takes from outside: the folder with the YAML. In a
# stack it is the working folder ("."); the layer's tests point it at a fixture.
variable "config_dir" {
  description = "Folder holding env.yml. '.' in a stack, where the config sits next to the code."
  type        = string
  default     = "."
}
