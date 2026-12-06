# environments/__DECK_ENV_DEV__

This folder is one environment's configuration: `env.yml` (what the environment
needs) and one folder per registered team with its `team.yml` and
`warehouses.yml`.

It is also the working folder of the two `__DECK_ENV_DEV__` stacks (`project_root`
in Spacelift). Before each run, a hook copies each layer's Terraform from the
__DECK_REPO_RUNBOOK_TITLE__ (`stack-types/<layer>/`) into this folder, so the
layer's code and the YAML sit side by side. Terraform reads the YAML itself.

## What a warehouse entry may say

An entry in a team's `warehouses.yml` may use only the keys that the
__DECK_REPO_RUNBOOK_TITLE__'s service layer reads. A key is looked up in two places:

- **Which keys there are, and what an entry gets for a key it does not set**:
  `stack-types/databricks-service/config.tf` in the __DECK_REPO_RUNBOOK_TITLE__. The
  lines that read `w.<key>` list the keys; a key read as `try(w.<key>, 1)` need
  not be set, and gets the value after the comma.
- **Which values a key allows**: `validations.tf` beside it checks the sizes
  first, and `variables.tf` in the __DECK_REPO_MODULE_TITLE__ checks the values
  again, at the version the service layer's range picks (`version = "~> 1.0"`).
  The module's `warehouses` input lists every attribute it accepts.

If this table and those files ever disagree, the files are right: this table
is only a copy of what they say.

| Key | Allowed values | When an entry does not set it |
|---|---|---|
| `cluster_size` | one of `2X-Small`, `X-Small`, `Small`, `Medium`, `Large`, `X-Large`, `2X-Large`, `3X-Large`, `4X-Large`, `5X-Large` | the plan fails: the key is required |
| `auto_stop_mins` | a number from 1 to 120 (0 would mean the warehouse never stops) | the plan fails: the key is required |
| `max_clusters` | a number from 1 to 4 | 1 |

The entry's name becomes the warehouse's name, `<env>-<entry>`, so it must be
unique across teams.

## Check an entry before the pull request

Copying an entry that works is a good start. It is not proof. Run the config
check yourself, from this repo's root, with the __DECK_REPO_RUNBOOK_TITLE__
checked out next to it:

```
python3 scripts/check_config.py --runbook ../runbook-repo
```

The script needs PyYAML, which Python does not come with. If Python answers
`No module named 'yaml'`, install it once, as the pull request's job does:

```
python3 -m pip install pyyaml
```

Some Pythons refuse that with `externally-managed-environment` (Homebrew's
does). Then give the check its own Python environment, next to the two repos,
and run the check with it:

```
python3 -m venv ../check-env
../check-env/bin/python3 -m pip install pyyaml
../check-env/bin/python3 scripts/check_config.py --runbook ../runbook-repo
```

The check fails a key that no layer reads (a misspelt key, or an option the
code does not have yet) and a required key that is missing. The same check
runs again on every pull request.

It reads key names only, and only the __DECK_REPO_RUNBOOK_TITLE__'s code. So two things
pass it that are still wrong:

- A value outside the table. The plan refuses it: the runbook's
  `validations.tf` names your file and entry; the module's rule says it again.
- A key the service layer reads, while the module's version that its run
  picks does not list it yet (the release is not published). Terraform drops
  such a key with no error, and the plan says `No changes`.

So read the plan too: it should add or change what you meant, under the name
you expect.
