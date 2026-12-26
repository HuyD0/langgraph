# Set the ones without a default in terraform.tfvars, which Git ignores.

variable "subscription_id" {
  description = "Azure subscription to build in."
  type        = string
}

variable "tenant_id" {
  description = "Entra tenant of that subscription."
  type        = string
}

variable "github_repository" {
  description = "The repository whose main branch may deploy a new deck: owner/name, spelled as GitHub spells it."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$", var.github_repository))
    error_message = "github_repository must look like owner/name."
  }
}

variable "image" {
  description = "The deck's public image, fixed to an exact build: ghcr.io/OWNER/daily-drill-deck@sha256:DIGEST. Used when the app is first made. After that the deck image workflow changes it."
  type        = string

  validation {
    condition     = can(regex("^ghcr\\.io/[a-z0-9._/-]+@sha256:[0-9a-f]{64}$", var.image))
    error_message = "image must look like ghcr.io/owner/name@sha256:<64 characters>. A tag can be moved to another image; a digest cannot."
  }
}

variable "location" {
  description = "Azure region. It must be one that has express Container Apps."
  type        = string
  default     = "eastus2"
}

variable "environment" {
  description = "Goes into every name and tag, so that a second copy would not collide."
  type        = string
  default     = "dev"

  validation {
    condition     = can(regex("^[a-z0-9]{2,5}$", var.environment))
    error_message = "environment is 2 to 5 lower-case letters or numbers: a container app's name has little room."
  }
}

variable "tags" {
  description = "Extra tags, such as owner and cost_center. workload, env, managed_by and repo are set for you."
  type        = map(string)
  default     = {}
}
