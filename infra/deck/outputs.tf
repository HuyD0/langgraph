output "url" {
  description = "The deck's public address. It changes when the environment is rebuilt."
  value       = "https://${azapi_resource.app.output.hostname}/"
}

output "github_variables" {
  description = "What the deck image workflow needs to deploy here. IDs, not secrets (README.md, step 3)."
  value = {
    AZURE_CLIENT_ID       = azurerm_user_assigned_identity.deployer.client_id
    AZURE_TENANT_ID       = var.tenant_id
    AZURE_SUBSCRIPTION_ID = var.subscription_id
    DECK_RESOURCE_GROUP   = azurerm_resource_group.deck.name
    DECK_APP              = azapi_resource.app.name
  }

  # The workflow would be refused before the identity has its role and GitHub's token is trusted.
  depends_on = [azurerm_role_assignment.deployer, azurerm_federated_identity_credential.github_main]
}
