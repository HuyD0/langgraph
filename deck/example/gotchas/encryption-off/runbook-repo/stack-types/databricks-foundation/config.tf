# Config the layer reads itself from the environment folder, with yamldecode.
# A typo in a required key is an error at plan ("does not have an attribute
# named ..."). Optional keys have a default, so check_config.py also fails an
# unknown key: a typo in an optional key would otherwise pass unnoticed.

locals {
  cfg = yamldecode(file("${var.config_dir}/env.yml"))

  env                                  = local.cfg.env
  location                             = local.cfg.location
  resource_group_name                  = local.cfg.resource_group_name
  workspace_name                       = local.cfg.workspace_name
  enable_vnet_injection                = local.cfg.enable_vnet_injection
  vnet_cidr                            = try(local.cfg.vnet_cidr, null)
  enable_nat_gateway                   = try(local.cfg.enable_nat_gateway, true)
  enhanced_security_monitoring_enabled = try(local.cfg.enhanced_security_monitoring_enabled, false)
  infrastructure_encryption_enabled    = try(local.cfg.infrastructure_encryption_enabled, true)
  config_tags                          = local.cfg.tags
}
