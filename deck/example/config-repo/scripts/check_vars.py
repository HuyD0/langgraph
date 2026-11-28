"""Fail when an environment YAML has a `vars:` key that no layer declares.

Why this exists
    Every key under `vars:` in environments/<env>.yml becomes TF_VAR_<key> on
    the environment's Spacelift stacks. Terraform reads TF_VAR_x as the value
    of variable x, and it SILENTLY IGNORES a TF_VAR_ whose variable does not
    exist. So a typo such as `warehouse:` for `warehouses:` sets nothing: the
    real variable keeps its default, and Terraform reports no error.
    A validation block cannot catch this either, because the misspelled value
    never reaches a variable to validate.

What it checks
    Every `vars:` key must be the name of a `variable` block somewhere in the
    __DECK_REPO_RUNBOOK_TITLE__'s stack-types/*/*.tf. It reads names only; it does not run
    Terraform and needs no cloud login.

    It also fails on a value that is still a placeholder, written as
    <like this>.

What it does not check
    Other values (that is the job of the variables' validation blocks), keys
    inside a map value such as `tags`, or the top-level keys (space, state,
    autodeploy), which the admin stack reads itself.

Run it (from this repo's root, with the __DECK_REPO_RUNBOOK_TITLE__ checked out next to it)
    python3 scripts/check_vars.py --runbook ../runbook-repo

Exit codes: 0 = all keys known, 1 = unknown keys or placeholders found,
2 = could not read the runbook (wrong --runbook path).
"""

import argparse
import pathlib
import re
import sys

import yaml


# A regular expression (regex) is a text pattern. This one matches lines that
# start with `variable "NAME"` and captures NAME. re.MULTILINE makes ^ mean
# "start of each line", so a commented-out `# variable "x"` is not counted.
# A set holds each name once, however many layers declare it.
def declared_variables(runbook: pathlib.Path) -> set[str]:
    names: set[str] = set()
    for tf_file in (runbook / "stack-types").glob("*/*.tf"):
        names.update(re.findall(r'^variable\s+"([^"]+)"', tf_file.read_text(), flags=re.MULTILINE))
    return names


PLACEHOLDER = re.compile(r"<[^<>]+>")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--runbook", required=True, type=pathlib.Path, help="path to the __DECK_REPO_RUNBOOK_TITLE__")
    args = parser.parse_args()

    config_root = pathlib.Path(__file__).resolve().parent.parent
    declared = declared_variables(args.runbook)

    # Guard: with a wrong path, `declared` is empty and EVERY key would look
    # unknown. A check that fails for the wrong reason teaches people to
    # ignore it, so stop with a clear message instead.
    if not declared:
        print(f"No variables found under {args.runbook}/stack-types. Is --runbook the right path?")
        return 2

    failed = False
    for env_file in sorted((config_root / "environments").glob("*.yml")):
        # safe_load: reads plain data only, never runs code from the file.
        # `or {}` covers an empty file; `.get("vars") or {}` covers a file
        # whose vars: is missing or empty.
        config = yaml.safe_load(env_file.read_text()) or {}
        vars_ = config.get("vars") or {}
        keys = vars_.keys()

        # A placeholder is never a real value. Terraform would pass
        # "<paste ... here>" on and fail at apply. Catch it here, at the pull
        # request, instead.
        placeholders = sorted(k for k, v in vars_.items()
                              if isinstance(v, str) and PLACEHOLDER.search(v))
        for key in placeholders:
            print(f"{env_file.name}: vars.{key} is still a placeholder ({vars_[key]}); paste the real value")
        failed = failed or bool(placeholders)

        # The whole check: every key must be a declared variable. Sorted, so
        # the output is the same on every run.
        unknown = sorted(k for k in keys if k not in declared)
        for key in unknown:
            print(f"{env_file.name}: vars.{key} matches no variable in stack-types/*/*.tf (typo?)")
        failed = failed or bool(unknown)

    if not failed:
        print(f"OK: every vars key is declared by a layer ({len(declared)} variables found).")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
