# Offline: every provider is mocked, so this signs in to nothing and builds nothing.
mock_provider "azurerm" {
  mock_resource "azurerm_resource_group" {
    defaults = { id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg" }
  }
  mock_resource "azurerm_user_assigned_identity" {
    defaults = {
      id           = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg/providers/Microsoft.ManagedIdentity/userAssignedIdentities/id"
      principal_id = "00000000-0000-4000-8000-000000000011"
      client_id    = "00000000-0000-4000-8000-000000000012"
    }
  }
}
mock_provider "azapi" {}

override_resource {
  target = azapi_resource.environment
  values = { id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg/providers/Microsoft.App/managedEnvironments/cae" }
}
override_resource {
  target = azapi_resource.app
  values = {
    id     = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg/providers/Microsoft.App/containerApps/ca"
    output = { hostname = "deck.example.com" }
  }
}

variables {
  subscription_id   = "00000000-0000-0000-0000-000000000000"
  tenant_id         = "00000000-0000-4000-8000-000000000001"
  github_repository = "Example/course"
  image             = "ghcr.io/example/daily-drill-deck@sha256:0000000000000000000000000000000000000000000000000000000000000000"
  tags              = { owner = "team", managed_by = "someone" }
}

run "small_asleep_when_idle_and_without_secrets" {
  assert {
    condition     = azapi_resource.environment.body.properties == { environmentMode = "Express" }
    error_message = "The environment must be express, with no log destination."
  }
  assert {
    condition     = azapi_resource.app.body.properties.template.scale.maxReplicas == 1 && !can(azapi_resource.app.body.properties.template.scale.minReplicas) && azapi_resource.app.body.properties.template.containers[0].resources == { cpu = 0.25, memory = "0.5Gi" }
    error_message = "One small copy at most, and none while idle."
  }
  assert {
    condition     = keys(azapi_resource.app.body.properties.configuration) == ["activeRevisionsMode", "ingress"] && length(azapi_resource.app.identity) == 0
    error_message = "The website needs no secret, no registry sign-in and no identity of its own."
  }
  assert {
    condition     = azapi_resource.app.body.properties.configuration.ingress == { external = true, allowInsecure = false, targetPort = 8080, transport = "Http" }
    error_message = "The deck listens on 8080 and is public over HTTPS only."
  }
}

run "only_main_can_deploy_and_only_to_this_app" {
  assert {
    condition     = azurerm_federated_identity_credential.github_main.subject == "repo:Example/course:ref:refs/heads/main" && azurerm_federated_identity_credential.github_main.issuer == "https://token.actions.githubusercontent.com"
    error_message = "Azure must trust this repository's main branch and nothing else."
  }
  assert {
    condition     = endswith(azurerm_role_assignment.deployer.scope, "/containerApps/ca") && azurerm_role_assignment.deployer.principal_id == "00000000-0000-4000-8000-000000000011"
    error_message = "The role must cover the one app."
  }
  assert {
    condition     = keys(output.github_variables) == ["AZURE_CLIENT_ID", "AZURE_SUBSCRIPTION_ID", "AZURE_TENANT_ID", "DECK_APP", "DECK_RESOURCE_GROUP"] && output.github_variables.AZURE_CLIENT_ID == "00000000-0000-4000-8000-000000000012" && output.url == "https://deck.example.com/"
    error_message = "The outputs must be what the deck image workflow reads."
  }
}

run "names_and_tags" {
  assert {
    condition     = azurerm_resource_group.deck.name == "rg-daily-drill-deck-dev-eastus2" && azapi_resource.app.name == "ca-daily-drill-deck-dev-eastus2"
    error_message = "Names follow <type>-<workload>-<environment>-<region>."
  }
  assert {
    condition     = azapi_resource.app.tags == tomap({ owner = "team", workload = "daily-drill-deck", env = "dev", managed_by = "terraform", repo = "course" })
    error_message = "Everything carries the same tags, and the fixed ones cannot be overridden."
  }
}

run "a_long_region_still_gets_a_valid_name" {
  variables {
    location = "southeastasia"
  }
  assert {
    condition     = length(azapi_resource.app.name) <= 32 && can(regex("^[a-z][a-z0-9-]*[a-z0-9]$", azapi_resource.app.name))
    error_message = "A container app's name has 32 characters at most."
  }
}

run "refuses_a_movable_image" {
  command = plan
  variables {
    image = "ghcr.io/example/daily-drill-deck:latest"
  }
  expect_failures = [var.image]
}
