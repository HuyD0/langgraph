# Push policy: only the stack's tracked branch (__DECK_BRANCH__) produces tracked runs,
# pull requests produce proposed runs, every other push is ignored.
#
# Rules: track / propose / ignore. Inputs: input.push.branch,
# input.stack.branch and input.pull_request (null when the push is not part
# of a pull request).
package spacelift

track if input.push.branch == input.stack.branch

propose if not is_null(input.pull_request)

ignore if {
	not track
	not propose
}
