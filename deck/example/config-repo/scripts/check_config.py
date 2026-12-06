"""Fail when an environment's YAML has a key that no layer's code reads.

Why this exists
    The layers read the YAML themselves with yamldecode. A required key that is
    misspelled fails the plan with an error. But Terraform never looks at a key
    the code does not read: a misspelled optional key (`max_clusterz: 3`), or a
    key for an option the code does not have yet, is ignored with no error, and
    the warehouse keeps the default. This check fails both before the plan.

What it checks
    The allowed keys are the ones the __DECK_REPO_RUNBOOK_TITLE__'s layers read:
    `cfg.<key>` for env.yml and `w.<key>` for an entry of warehouses.yml, in
    stack-types/*/*.tf. A key read inside try(...) has a default, so an entry
    need not set it; every other key is required.
    - env.yml: no unknown key, no missing required key.
    - <team>/team.yml: the key `name`.
    - <team>/warehouses.yml: the key `warehouses`, then each entry's keys.
    - No value is still a placeholder, written as <like this>.

It reads names only; it does not run Terraform and needs no cloud login.

Run it (from this repo's root, with the __DECK_REPO_RUNBOOK_TITLE__ checked out next to it)
    python3 scripts/check_config.py --runbook ../runbook-repo
It needs PyYAML, which Python does not come with. Install it once, as the
pull request's job does:
    python3 -m pip install pyyaml
(If pip refuses with "externally-managed-environment", the environment
folder's README has the three lines that give the check its own Python.)

Exit codes: 0 = all keys known, 1 = unknown or missing keys or placeholders,
2 = could not read the runbook (wrong --runbook path).

What it cannot see
    It reads the __DECK_REPO_RUNBOOK_TITLE__'s code only. The service layer hands each
    warehouse to the workspace module, which takes only the keys its
    variables.tf lists, at the version the layer's range picks. A key the layer
    reads but that version does not list passes this check, and is then dropped
    with no error. So read the plan: it must show the change you asked for.
"""

import argparse
import pathlib
import re
import sys

import yaml

PLACEHOLDER = re.compile(r"<[^<>]+>")


# A regular expression (regex) is a text pattern. `prefix` is "cfg" or "w":
# every `cfg.NAME` (or `w.NAME`) in the code is a key the code reads. When the
# read sits inside try(...), the key has a default and an entry need not set it.
def keys_read(code: str, prefix: str) -> tuple[set[str], set[str]]:
    read = set(re.findall(rf"\b{prefix}\.(\w+)", code))
    optional = set(re.findall(rf"try\(\s*(?:local\.)?{prefix}\.(\w+)", code))
    return read, read - optional


def check_keys(path: pathlib.Path, data, allowed: set, required: set, failures: list) -> None:
    if not isinstance(data, dict):
        failures.append(f"{path}: must be a mapping of keys")
        return
    for key in sorted(set(data) - allowed):
        failures.append(f"{path}: unknown key '{key}' (no layer reads it; typo?)")
    for key in sorted(required - set(data)):
        failures.append(f"{path}: required key '{key}' is missing")
    for key, value in data.items():
        if isinstance(value, str) and PLACEHOLDER.search(value):
            failures.append(f"{path}: '{key}' is still a placeholder ({value}); paste the real value")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--runbook", required=True, type=pathlib.Path, help="path to the __DECK_REPO_RUNBOOK_TITLE__")
    args = parser.parse_args()

    code = "\n".join(p.read_text() for p in (args.runbook / "stack-types").glob("*/*.tf"))
    env_allowed, env_required = keys_read(code, "cfg")
    entry_allowed, entry_required = keys_read(code, "w")

    # Guard: with a wrong path nothing is read, and EVERY key would look
    # unknown. A check that fails for the wrong reason teaches people to ignore
    # it, so stop with a clear message instead.
    if not env_allowed:
        print(f"No layer code that reads the config under {args.runbook}/stack-types. Is --runbook the right path?")
        return 2

    failures: list[str] = []
    config_root = pathlib.Path(__file__).resolve().parent.parent
    for env_dir in sorted(p for p in (config_root / "environments").iterdir() if p.is_dir()):
        env_file = env_dir / "env.yml"
        # safe_load: reads plain data only, never runs code from the file.
        check_keys(env_file.relative_to(config_root), yaml.safe_load(env_file.read_text()) or {},
                   env_allowed, env_required, failures)
        for team_dir in sorted(p for p in env_dir.iterdir() if p.is_dir()):
            team_file = team_dir / "team.yml"
            if team_file.exists():
                check_keys(team_file.relative_to(config_root), yaml.safe_load(team_file.read_text()) or {},
                           {"name"}, {"name"}, failures)
            wh_file = team_dir / "warehouses.yml"
            if wh_file.exists():
                data = yaml.safe_load(wh_file.read_text()) or {}
                check_keys(wh_file.relative_to(config_root), data, {"warehouses"}, {"warehouses"}, failures)
                for entry, w in sorted((data.get("warehouses") or {}).items()):
                    check_keys(wh_file.relative_to(config_root) / entry, w, entry_allowed, entry_required, failures)

    for line in failures:
        print(line)
    if failures:
        return 1
    print(f"OK: every key is one the layers read ({len(env_allowed)} environment keys, {len(entry_allowed)} warehouse keys).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
