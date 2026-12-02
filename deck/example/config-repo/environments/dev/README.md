# environments/__DECK_ENV_DEV__

This folder is one environment's configuration: `env.yml` (what the environment
needs) and one folder per registered team with its `team.yml` and
`warehouses.yml`.

It is also the working folder of the two `__DECK_ENV_DEV__` stacks (`project_root`
in Spacelift). Before each run, a hook copies each layer's Terraform from the
__DECK_REPO_RUNBOOK_TITLE__ (`stack-types/<layer>/`) into this folder, so the
layer's code and the YAML sit side by side. Terraform reads the YAML itself.
