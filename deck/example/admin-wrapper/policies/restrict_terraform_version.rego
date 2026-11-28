# Approval policy: runs on the pinned Terraform version go through on their
# own; any other version waits for one reviewer.
package spacelift

pinned_version := "1.5.7"

version := input.run.runtime_config.terraform_version

approve if version == pinned_version

# Non-Terraform vendors report no version.
approve if is_null(version)

approve if count(input.reviews.current.approvals) >= 1

approve_with_note contains sprintf("Terraform %v is not the pinned %v; needs one approval", [version, pinned_version]) if {
	not is_null(version)
	version != pinned_version
}
