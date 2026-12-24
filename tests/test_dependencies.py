"""What a plain `uv sync` installs must stay free of the full `mlflow` package and of Pillow.

The app and the dev group use `mlflow-skinny`: MLflow's client, tracing and trace storage. The full
`mlflow` package adds a web server, model training tools and matplotlib, and matplotlib brings Pillow,
a picture library this project never uses. Leaving them out keeps the install small and keeps their
security advisories out of this project's dependency review.

The checks read the project files locally without installing dependencies.
"""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT = "daily-drill"
# Packages the default install must not contain, and the plain reason for each.
UNWANTED = {
    "mlflow": "the full MLflow package (the project uses mlflow-skinny)",
    "pillow": "a picture library that only arrives through the full MLflow package's matplotlib",
}


def _name(text: str) -> str:
    """A package name the way the lock file spells it: lower case, with dashes."""
    return re.sub(r"[-_.]+", "-", re.split(r"[\s\[<>=!~;]", text.strip(), maxsplit=1)[0]).lower()


def _packages(lock: dict) -> dict[str, list[dict]]:
    """Every entry in the lock file by name. One name can have two entries (a version per Python)."""
    found: dict[str, list[dict]] = {}
    for package in lock["package"]:
        found.setdefault(_name(package["name"]), []).append(package)
    return found


def default_groups(pyproject: dict) -> list[str]:
    """The dependency groups a plain `uv sync` installs: `dev`, unless pyproject.toml says otherwise."""
    return pyproject.get("tool", {}).get("uv", {}).get("default-groups", ["dev"])


def install_chains(lock: dict, groups: list[str], project: str = PROJECT) -> dict[str, list[str]]:
    """Every package the project's dependencies plus `groups` install, with the chain that brings it.

    It walks the lock file from the project's own entry: its dependencies, then the named groups, then
    whatever each of those needs, and so on. A package asked for with an extra (`psycopg[binary]`)
    brings that extra's packages too. Markers (a version only for Windows, say) are ignored, so the
    answer covers every system at once. A group that is not named is never walked.
    """
    packages = _packages(lock)
    root = packages[project][0]
    start = list(root.get("dependencies", []))
    for group in groups:
        start += root.get("dev-dependencies", {}).get(group, [])

    chains: dict[str, list[str]] = {}
    seen: set[tuple[str, str]] = set()
    queue = [(dep, [project]) for dep in start]
    while queue:
        dep, chain = queue.pop(0)
        name = _name(dep["name"])
        here = [*chain, name]
        chains.setdefault(name, here)
        for extra in ["", *dep.get("extra", [])]:
            if (name, extra) in seen:
                continue
            seen.add((name, extra))
            for package in packages.get(name, []):
                needs = package.get("optional-dependencies", {}).get(extra, []) if extra else package.get("dependencies", [])
                queue += [(need, here) for need in needs]
    return chains


def _read(name: str) -> dict:
    return tomllib.loads((ROOT / name).read_text(encoding="utf-8"))


def test_mac_setup_installs_the_same_locked_project():
    """Keep the Mac bootstrap on the dependency graph checked below, even from another directory."""
    lines = (ROOT / "setup-mac.sh").read_text(encoding="utf-8").splitlines()
    commands = [line.strip() for line in lines if line.strip().startswith(("cd ", "uv sync"))]
    assert commands[-2:] == ['cd "$HERE"', "uv sync --locked"]


def test_the_default_install_has_no_full_mlflow_and_no_pillow():
    """If this fails, something in pyproject.toml asked for the full `mlflow` package (or for something
    else that needs Pillow). Use `mlflow-skinny`, or name the package the code really imports. The
    tracking UI does not need the full package installed here: see the README, "On MLflow"."""
    pyproject, lock = _read("pyproject.toml"), _read("uv.lock")
    chains = install_chains(lock, default_groups(pyproject))
    assert "mlflow-skinny" in chains and "pytest" in chains, "the walk should reach the app's and the dev group's packages"
    for package, why in UNWANTED.items():
        assert package not in chains, (
            f"A plain `uv sync` would install {package}: {why}. It arrives through "
            f"{' -> '.join(chains.get(package, []))}. Take that chain out of pyproject.toml's dependencies "
            f"and its default groups ({', '.join(default_groups(pyproject))}), then run `uv lock`."
        )


def test_pyproject_does_not_ask_for_the_full_mlflow_by_default():
    """The lock file could be out of date; this reads what pyproject.toml asks for directly."""
    pyproject = _read("pyproject.toml")
    asked = {"dependencies": pyproject["project"]["dependencies"]}
    for group in default_groups(pyproject):
        asked[f"the {group} group"] = [d for d in pyproject.get("dependency-groups", {}).get(group, []) if isinstance(d, str)]
    for where, deps in asked.items():
        names = {_name(d) for d in deps}
        assert not names & set(UNWANTED), f"pyproject.toml {where} lists {sorted(names & set(UNWANTED))}; use mlflow-skinny"
    assert "mlflow-skinny" in {_name(d) for d in asked["dependencies"]}


def test_the_lock_file_matches_what_pyproject_asks_for():
    """A changed pyproject.toml with an old uv.lock would make the first test check the wrong thing.
    Run `uv lock` after changing a dependency."""
    pyproject, lock = _read("pyproject.toml"), _read("uv.lock")
    root = _packages(lock)[PROJECT][0]
    assert {_name(d) for d in pyproject["project"]["dependencies"]} == {_name(d["name"]) for d in root["dependencies"]}
    for group, deps in pyproject.get("dependency-groups", {}).items():
        locked = {_name(d["name"]) for d in root.get("dev-dependencies", {}).get(group, [])}
        assert {_name(d) for d in deps if isinstance(d, str)} == locked, f"the {group} group; run `uv lock`"


def test_a_group_that_is_not_installed_by_default_is_not_counted():
    """The walk follows only the groups it is given: a made-up lock file with the full MLflow in a
    separate group passes for the default install, and names the chain once that group is included."""
    lock = {"package": [
        {"name": "daily-drill", "dependencies": [{"name": "mlflow-skinny"}],
         "dev-dependencies": {"dev": [{"name": "pytest"}, {"name": "psycopg", "extra": ["binary"]}],
                              "mlflow-ui": [{"name": "mlflow"}]}},
        {"name": "mlflow-skinny"}, {"name": "pytest"},
        {"name": "psycopg", "optional-dependencies": {"binary": [{"name": "psycopg-binary"}]}},
        {"name": "psycopg-binary"},
        {"name": "mlflow", "dependencies": [{"name": "mlflow-skinny"}, {"name": "matplotlib"}]},
        {"name": "matplotlib", "dependencies": [{"name": "Pillow"}]}, {"name": "pillow"},
    ]}
    default = install_chains(lock, ["dev"])
    assert set(default) == {"mlflow-skinny", "pytest", "psycopg", "psycopg-binary"}
    with_ui = install_chains(lock, ["dev", "mlflow-ui"])
    assert with_ui["pillow"] == ["daily-drill", "mlflow", "matplotlib", "pillow"]


# The tracking UI and server: the full package, run apart from the project by `uv run drill tracing ui`.
# A hand-written `uvx --from "mlflow==3.18.0" ...` would need changing by hand at every MLflow update.
HAND_WRITTEN_VERSION = re.compile(r"""uvx --from \\?["']?mlflow==[0-9]""")
# The README and docs/SETUP.md each have one sentence saying the old commands do not work here.
OLD_UI_COMMAND = re.compile(r"uv run mlflow (?:ui|server)\b(?!`? does not work)(?!`\. The tracking UI)")


def _texts_that_name_the_ui():
    paths = [ROOT / "README.md", ROOT / "pyproject.toml", ROOT / ".env.example", *sorted((ROOT / "docs").glob("*.md")),
             *sorted((ROOT / "notebooks").glob("*.ipynb")), *sorted((ROOT / "src" / "drill").rglob("*.py"))]
    return [(path.relative_to(ROOT).as_posix(), path.read_text(encoding="utf-8")) for path in paths]


def test_the_tracking_ui_command_runs_the_full_mlflow_at_the_installed_version():
    """`mlflow ui` is only in the full package, so `drill tracing ui` runs it with `uvx`, apart from
    the project. The version is the installed mlflow-skinny one (the one in uv.lock): a newer UI
    would change the local store, and then the app's older client could not read it."""
    from drill.tracking import tracking_ui_command

    locked = _packages(_read("uv.lock"))["mlflow-skinny"][0]["version"]
    assert tracking_ui_command() == ["uvx", "--from", f"mlflow=={locked}", "mlflow", "ui"]
    assert tracking_ui_command("--port", "5050")[-4:] == ["mlflow", "ui", "--port", "5050"]


def test_drill_tracing_ui_passes_its_options_to_mlflow(monkeypatch):
    """Anything after `ui` goes to MLflow unchanged, and MLflow's exit code comes back."""
    import subprocess

    from typer.testing import CliRunner

    from drill.cli import app

    ran = []
    monkeypatch.setattr(subprocess, "call", lambda command: ran.append(command) or 3)
    result = CliRunner().invoke(app, ["tracing", "ui", "--backend-store-uri", "sqlite:///.drill/mlflow.db", "--port", "5051"])
    assert result.exit_code == 3
    assert ran[0][:2] == ["uvx", "--from"] and ran[0][2].startswith("mlflow==")
    assert ran[0][3:] == ["mlflow", "ui", "--backend-store-uri", "sqlite:///.drill/mlflow.db", "--port", "5051"]


def test_no_page_writes_the_mlflow_version_by_hand_or_gives_the_old_command():
    """`uv run mlflow ui` fails here with "No module named 'flask'": the web page is not installed.
    The docs and notebooks give `uv run drill tracing ui`, which works out the version itself."""
    texts = _texts_that_name_the_ui()
    assert sum("uv run drill tracing ui" in text for _, text in texts) >= 5, "the README, the docs and the notebooks should give the command"
    stale = [name for name, text in texts if OLD_UI_COMMAND.search(text)]
    assert not stale, f"these still say `uv run mlflow ui` or `uv run mlflow server`; say `uv run drill tracing ui`: {stale}"
    by_hand = [name for name, text in texts if HAND_WRITTEN_VERSION.search(text)]
    assert not by_hand, f"these write the MLflow version by hand; say `uv run drill tracing ui`: {by_hand}"
