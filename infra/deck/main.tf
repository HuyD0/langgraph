# The platform deck's public website: one small container that sleeps while nobody visits, and the
# identity GitHub uses to give it a new image. It holds no data and no secret, so all of it can be
# destroyed and built again. Only the web address changes then.

locals {
  workload = "daily-drill-deck"
  name     = "${local.workload}-${var.environment}-${var.location}"

  # A container app's name may have 32 characters, and some regions have long names.
  app_name = trimsuffix(substr("ca-${local.name}", 0, 32), "-")

  tags = merge(var.tags, {
    workload   = local.workload
    env        = var.environment
    managed_by = "terraform"
    repo       = split("/", var.github_repository)[1]
  })
}

resource "azurerm_resource_group" "deck" {
  name     = "rg-${local.name}"
  location = var.location
  tags     = local.tags
}

# --- The website ---

# Express wakes a sleeping app faster than the standard mode, and has no custom domains. The azurerm
# provider has no setting for it (checked in 5.16.0), hence azapi. No log settings means no logs to pay for.
resource "azapi_resource" "environment" {
  type      = "Microsoft.App/managedEnvironments@2026-07-01"
  name      = "cae-${local.name}"
  parent_id = azurerm_resource_group.deck.id
  location  = var.location
  tags      = local.tags

  body = {
    properties = {
      environmentMode = "Express"
    }
  }
}

# Also azapi: azurerm always sends traffic, cooldown and polling settings, which express does not keep,
# so every plan would show a change.
resource "azapi_resource" "app" {
  type      = "Microsoft.App/containerApps@2026-07-01"
  name      = local.app_name
  parent_id = azurerm_resource_group.deck.id
  location  = var.location
  tags      = local.tags

  body = {
    properties = {
      environmentId       = azapi_resource.environment.id
      workloadProfileName = "Consumption" # the only one express has

      configuration = {
        activeRevisionsMode = "Single"
        ingress = {
          external      = true
          allowInsecure = false
          targetPort    = 8080
          transport     = "Http"
        }
      }

      template = {
        containers = [{
          name  = "deck"
          image = var.image
          resources = {
            cpu    = 0.25
            memory = "0.5Gi"
          }
        }]

        scale = {
          # No minimum: Azure then goes down to none while idle. It drops a written 0 and plans would differ.
          maxReplicas = 1
          # Azure adds this rule by itself. Naming it here keeps it from showing up as a change.
          rules = [{
            name = "http-scaler"
            http = { metadata = { concurrentRequests = "10" } }
          }]
        }
      }
    }
  }

  response_export_values = { hostname = "properties.configuration.ingress.fqdn" }

  # The deck image workflow puts each new deck here. Terraform sets it only when the app is made.
  lifecycle {
    ignore_changes = [body.properties.template.containers[0].image]
  }
}

# --- Who may change the image: this repository's main branch ---

# It has no password. Azure trusts GitHub's own short-lived token, and only from main.
resource "azurerm_user_assigned_identity" "deployer" {
  name                = "id-${local.name}-deployer"
  resource_group_name = azurerm_resource_group.deck.name
  location            = azurerm_resource_group.deck.location
  tags                = local.tags
}

resource "azurerm_federated_identity_credential" "github_main" {
  name                      = "github-main"
  user_assigned_identity_id = azurerm_user_assigned_identity.deployer.id
  issuer                    = "https://token.actions.githubusercontent.com"
  audience                  = ["api://AzureADTokenExchange"]
  subject                   = "repo:${var.github_repository}:ref:refs/heads/main"
}

# On the one app, not on the resource group.
resource "azurerm_role_assignment" "deployer" {
  scope                = azapi_resource.app.id
  role_definition_name = "Contributor"
  principal_id         = azurerm_user_assigned_identity.deployer.principal_id
  principal_type       = "ServicePrincipal"
}
