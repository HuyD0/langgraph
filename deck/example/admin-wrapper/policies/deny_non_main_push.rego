# Push policy: Spacelift's default behaviour, made explicit. A push to the
# stack's tracked branch (__DECK_BRANCH__) that changes a file under the stack's
# project root produces a tracked run; a pull request that changes a file there
# produces a proposed run; every other push is ignored. Each stack's project
# root is its environment's folder, environments/<env> (stacks.tf), so a merge
# into dev's folder starts runs on dev's stacks only.
#
# Rules: track / propose / ignore. Inputs: input.push.branch,
# input.push.affected_files, input.stack.branch, input.stack.project_root and
# input.pull_request (null when the push is not part of a pull request; its
# diff lists the files changed between the pull request's base and head).
package spacelift

track if {
	affected
	input.push.branch == input.stack.branch
}

propose if {
	not is_null(input.pull_request)
	affected
}

propose if {
	not is_null(input.pull_request)
	affected_pr
}

ignore if {
	not track
	not propose
}

# A file under the stack's project root changed in this push.
affected if {
	some filepath in input.push.affected_files
	under_project_root(filepath)
}

# A file under the stack's project root changed in the pull request.
affected_pr if {
	some filepath in input.pull_request.diff
	under_project_root(filepath)
}

under_project_root(filepath) if startswith(normalize_path(filepath), normalize_path(input.stack.project_root))

normalize_path(path) := trim(path, "/")
