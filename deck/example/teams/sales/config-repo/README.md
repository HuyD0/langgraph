# The sales team's config repo

One of many config repos, one per team. Each holds its own team's
environments (`environments/<env>/`: `env.yml` and the team's folder), and
each environment is its own workspace with its own stacks
(`sales-dev-databricks-account`, `sales-dev-databricks-foundation`,
`sales-dev-databricks-service`).

Every team's stacks run the same code: the __DECK_REPO_RUNBOOK_TITLE__'s
`stack-types/`, and the workspace module from the module registry. So:

- A change in this repo reaches this team's environments only: a push here
  starts runs on this team's stacks, and no other team's.
- A change in the __DECK_REPO_RUNBOOK_TITLE__, or a module release in the range
  the runbook code asks for, reaches this team's warehouses too, at each
  stack's next run.

Which keys a warehouse entry may use is the same for every team: see the
platform's `environments/dev/README.md` in the __DECK_REPO_CONFIG_TITLE__.
