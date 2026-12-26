"""The Databricks App deploy files must agree with each other and name no real workspace."""

from __future__ import annotations

import json
import re

import pytest
import yaml

from drill import cloud
from drill.config import PROJECT_ROOT


def test_app_yaml_takes_every_workspace_value_from_a_resource_the_bundle_attaches():
    app = yaml.safe_load((PROJECT_ROOT / "app.yaml").read_text(encoding="utf-8"))
    bundle = yaml.safe_load((PROJECT_ROOT / "databricks.yml").read_text(encoding="utf-8"))
    attached = {r["name"] for r in bundle["resources"]["apps"][cloud.APP_RESOURCE]["resources"]}
    wanted = {e["valueFrom"] for e in app["env"] if "valueFrom" in e}
    assert wanted == attached
    assert set(bundle["targets"]) == {"personal", "work"}


def test_the_app_never_embeds_the_course():
    """Finding a lesson for a question with none is for your computer: in the app it would embed the course on
    every start, with a model the bundle attaches nowhere (so no grant check and no gateway in front)."""
    from drill.server import retrieve

    env = {e["name"]: e.get("value") for e in yaml.safe_load((PROJECT_ROOT / "app.yaml").read_text(encoding="utf-8"))["env"]}
    assert retrieve.mode_from(env.get("DRILL_RETRIEVAL")) == "off"
    assert "DRILL_EMBEDDING_ENDPOINT" not in env


def test_the_deploy_files_name_no_real_workspace():
    for name in ("app.yaml", "databricks.yml"):
        text = (PROJECT_ROOT / name).read_text(encoding="utf-8")
        assert not re.search(r"adb-\d+|azuredatabricks\.net|@[a-z0-9-]+\.[a-z]+|\b\d{12,}\b", text), name


def test_requirements_match_the_lock_file():
    """Change a dependency, then run `uv run drill cloud requirements`; this fails until you do."""
    text = (PROJECT_ROOT / "requirements.txt").read_text(encoding="utf-8")
    pins = dict(re.findall(r"^([A-Za-z0-9_.\-\[\]]+)==([^\s;]+)", text, flags=re.M))
    lock = (PROJECT_ROOT / "uv.lock").read_text(encoding="utf-8")
    for package, version in pins.items():
        name = re.sub(r"\[.*\]", "", package).lower().replace("_", "-")
        assert f'name = "{name}"\nversion = "{version}"' in lock.replace("_", "-"), f"{package}=={version}"
    assert text.rstrip().endswith("-e .")
    assert "fastapi==" in text and "psycopg==" in text


def test_requirements_are_exactly_what_the_lock_file_exports():
    """requirements.txt must be, line for line, what `uv export` writes from uv.lock today.

    The test above only looks at the pins already in the file, so it misses a package that uv.lock gained
    through another package, a pin that should have gone, and a changed environment marker (the part after
    `;` that says which systems install the package). This one compares the whole file. Fix a failure with
    `uv run drill cloud requirements`; see the difference first with `uv run drill cloud requirements --check`.

    It needs `uv` on PATH, which CI installs. Without uv it skips and says so (it does not pass quietly);
    on CI a missing uv is a failure, so the check can never be switched off there by accident. The export
    runs with --frozen, so the test never rewrites uv.lock and never goes online.
    """
    import os
    import shutil

    if not shutil.which("uv"):
        if os.environ.get("CI"):
            pytest.fail("uv is not on PATH on CI, so requirements.txt can't be compared with uv.lock")
        pytest.skip("uv is not on PATH, so requirements.txt can't be compared with a fresh export of uv.lock")
    lock = (PROJECT_ROOT / "uv.lock").read_bytes()
    drift = cloud.requirements_drift()
    assert (PROJECT_ROOT / "uv.lock").read_bytes() == lock, "the check changed uv.lock"
    assert not drift, (
        f"requirements.txt does not match uv.lock; run `{cloud.REQUIREMENTS_FIX}`:\n" + "\n".join(drift)
    )


def _run_requirements_check(monkeypatch, tmp_path, committed: str, exported: str):
    from typer.testing import CliRunner

    from drill.cli import app

    asked = []

    def fake_text(*, frozen: bool = False) -> str:
        asked.append(frozen)
        return exported

    (tmp_path / "requirements.txt").write_text(committed, encoding="utf-8")
    monkeypatch.setattr(cloud, "PROJECT_ROOT", tmp_path)
    monkeypatch.setattr(cloud, "requirements_text", fake_text)
    result = CliRunner().invoke(app, ["cloud", "requirements", "--check"])
    assert asked == [True], "the check must read uv.lock as it is (--frozen)"
    assert (tmp_path / "requirements.txt").read_text(encoding="utf-8") == committed, "--check wrote the file"
    return result


def test_requirements_check_passes_when_the_file_matches(monkeypatch, tmp_path):
    result = _run_requirements_check(monkeypatch, tmp_path, "a==1\n-e .\n", "a==1\n-e .\n")
    assert result.exit_code == 0, result.output
    assert "matches uv.lock" in result.output


def test_requirements_check_names_a_package_that_came_in_through_another_and_a_changed_marker(monkeypatch, tmp_path):
    committed = "a==1\nc==3 ; sys_platform == 'win32'\n-e .\n"
    exported = "a==1\nb==2\nc==3 ; sys_platform != 'win32'\n-e .\n"
    result = _run_requirements_check(monkeypatch, tmp_path, committed, exported)
    assert result.exit_code == 1, result.output
    output = " ".join(result.output.split())
    assert "+b==2" in output
    assert "-c==3 ; sys_platform == 'win32'" in output and "+c==3 ; sys_platform != 'win32'" in output
    assert cloud.REQUIREMENTS_FIX in output


def test_requirements_check_reports_a_line_that_starts_with_two_dashes(monkeypatch, tmp_path):
    """An option line added by hand (it starts with `--`) is a difference too; with a `-` in front it looks
    like the header of a diff, so a check that drops header lines would pass while the file differs."""
    result = _run_requirements_check(monkeypatch, tmp_path, "--index-url https://example.test/simple\na==1\n-e .\n", "a==1\n-e .\n")
    assert result.exit_code == 1, result.output
    assert "---index-url https://example.test/simple" in " ".join(result.output.split())
    monkeypatch.setattr(cloud, "requirements_text", lambda *, frozen=False: "++odd\na==1\n-e .\n")
    assert cloud.requirements_drift() == ["---index-url https://example.test/simple", "+++odd"]


def test_requirements_check_reads_the_lock_file_frozen(monkeypatch):
    """--frozen is what stops the check from rewriting uv.lock or going online; plain writing leaves it out."""
    import subprocess
    import types

    commands = []

    def fake_run(command, **kwargs):
        commands.append(command)
        assert kwargs.get("encoding") == "utf-8" and not kwargs.get("shell")
        return types.SimpleNamespace(stdout="a==1\n    # via b\n")

    monkeypatch.setattr(subprocess, "run", fake_run)
    assert cloud.requirements_text(frozen=True).endswith("a==1\n-e .\n")
    cloud.requirements_text()
    assert "--frozen" in commands[0] and "--frozen" not in commands[1]


def test_requirements_pin_every_package_the_app_needs():
    """A dependency added to pyproject.toml but not to requirements.txt would still be installed at deploy, by
    `-e .`, at whatever version is newest that day. Add it, then run `uv run drill cloud requirements`; or, if
    only this computer needs it (a command that calls a paid API, say), put it in the dev group instead."""
    import tomllib

    text = (PROJECT_ROOT / "requirements.txt").read_text(encoding="utf-8")
    pinned = {re.sub(r"\[.*\]", "", name).lower().replace("_", "-")
              for name in re.findall(r"^([A-Za-z0-9_.\-\[\]]+)==", text, flags=re.M)}
    lock = tomllib.loads((PROJECT_ROOT / "uv.lock").read_text(encoding="utf-8"))
    project = next(p for p in lock["package"] if p["name"] == "daily-drill")
    needed = {d["name"] for d in project["dependencies"]} | {d["name"] for d in project["optional-dependencies"]["lakebase"]}
    assert not needed - pinned, f"not in requirements.txt: {sorted(needed - pinned)}"


def test_deployed_app_uses_the_tracking_client_without_training_packages():
    text = (PROJECT_ROOT / "requirements.txt").read_text(encoding="utf-8")
    pins = set(re.findall(r"^([\w.-]+)==", text.lower(), flags=re.M))
    assert {"mlflow-skinny", "numpy", "sqlalchemy", "alembic", "sqlparse", "databricks-sdk"} <= pins
    assert not {"mlflow", "matplotlib", "pillow", "orjson"} & pins


def test_setup_values_are_kept_out_of_git(tmp_path, monkeypatch):
    monkeypatch.setattr(cloud, "PROJECT_ROOT", tmp_path)
    cloud.write_overrides("work", {"experiment_id": "1"})
    cloud.write_overrides("work", {"app_name": "drill-test"})
    assert cloud.read_overrides("work") == {"experiment_id": "1", "app_name": "drill-test"}
    assert cloud.app_name("work") == "drill-test"
    gitignore = (PROJECT_ROOT / ".gitignore").read_text(encoding="utf-8").splitlines()
    assert ".databricks/" in gitignore and ".drill-version" in gitignore


# -- deploy never leaves a broken app billing ---------------------------------------


class FakeCLI:
    """Stands in for the Databricks CLI: records each call and answers ``apps get`` with ``app``."""

    def __init__(self, app=None, fail_on=None):
        self.app, self.fail_on, self.calls = app, fail_on, []

    def __call__(self, *args, profile=None, target=None, check=True):
        self.calls.append(args[:2])
        if self.fail_on and args[:2] == self.fail_on:
            raise cloud.CloudError("boom")
        if args[:2] == ("apps", "get"):
            return self.app
        return None


def deploy_with(monkeypatch, tmp_path, fake):
    monkeypatch.setattr(cloud, "PROJECT_ROOT", tmp_path)
    cloud.write_overrides("personal", {"lakebase_branch": "b", "lakebase_database": "d", "experiment_id": "1"})
    monkeypatch.setattr(cloud, "stamp_version", lambda: "abc123")
    monkeypatch.setattr(cloud, "cli", fake)
    return cloud.deploy("personal", None)


def running_app(app_state="RUNNING", sp="sp-1"):
    return {"name": "daily-drill", "url": "https://x", "service_principal_client_id": sp,
            "compute_status": {"state": "ACTIVE"}, "app_status": {"state": app_state}}


def test_a_healthy_deploy_lets_the_app_stop_itself(monkeypatch, tmp_path):
    fake = FakeCLI(running_app())
    info = deploy_with(monkeypatch, tmp_path, fake)
    assert info["version"] == "abc123" and ("apps", "update-permissions") in fake.calls
    assert ("apps", "stop") not in fake.calls


def test_an_app_whose_code_crashed_is_stopped_so_it_does_not_bill(monkeypatch, tmp_path):
    fake = FakeCLI(running_app("CRASHED"))
    with pytest.raises(cloud.CloudError, match="stopped to save money"):
        deploy_with(monkeypatch, tmp_path, fake)
    assert ("apps", "stop") in fake.calls


def test_a_failed_start_says_the_app_may_still_be_billing(monkeypatch, tmp_path):
    with pytest.raises(cloud.CloudError, match="drill cloud stop"):
        deploy_with(monkeypatch, tmp_path, FakeCLI(running_app(), fail_on=("bundle", "run")))


def test_an_app_with_no_service_principal_is_a_clear_error_not_a_traceback(monkeypatch, tmp_path):
    with pytest.raises(cloud.CloudError, match="stop itself"):
        deploy_with(monkeypatch, tmp_path, FakeCLI(running_app(sp="")))


def test_a_missing_databricks_cli_is_a_clear_error(monkeypatch):
    def missing(*a, **k):
        raise FileNotFoundError("databricks")

    monkeypatch.setattr(cloud.subprocess, "run", missing)
    with pytest.raises(cloud.CloudError, match="brew install databricks"):
        cloud.cli("apps", "list")


# -- a target whose bundle makes its own Lakebase, warehouse, schemas and experiment ----------

OWN = {"targets": {"personal": {"resources": {"postgres_projects": {"progress": {}}}}, "work": {}}}
MADE = {"resources": {"postgres_projects": {"progress": {"id": "projects/p"}}, "experiments": {"app_traces": {"id": "7"}},
                      "sql_warehouses": {"feedback": {"id": "wh"}}}}


def test_the_bundle_makes_the_personal_target_and_is_given_the_work_one():
    assert cloud.makes_its_own("personal") and not cloud.makes_its_own("work")
    target = cloud.bundle_targets()["personal"]
    assert set(target["resources"]) == {"postgres_projects", "sql_warehouses", "schemas", "experiments"}
    for name in cloud.MADE_BY_BUNDLE:
        assert target["variables"][name].startswith("${resources."), name


def test_ids_the_bundle_made_stay_out_of_the_file_the_databricks_cli_reads(monkeypatch, tmp_path):
    monkeypatch.setattr(cloud, "PROJECT_ROOT", tmp_path)
    cloud.write_overrides("personal", {"catalog": "team", "warehouse_id": "old"})  # saved by an older version
    (tmp_path / "databricks.yml").write_text(yaml.safe_dump(OWN), encoding="utf-8")
    calls = []

    def fake(*args, profile=None, target=None, check=True):
        calls.append(args[:2])
        if args[:2] == ("bundle", "deploy"):
            assert "old" not in cloud.overrides_path("personal").read_text(encoding="utf-8")
        return MADE if args[:2] == ("bundle", "summary") else running_app() if args[:2] == ("apps", "get") else None

    monkeypatch.setattr(cloud, "stamp_version", lambda: "abc123")
    monkeypatch.setattr(cloud, "register_version", lambda *a: calls.append(("register", cloud.read_overrides("personal")["experiment_id"])))
    monkeypatch.setattr(cloud, "cli", fake)
    cloud.deploy("personal", None)
    assert calls.index(("bundle", "deploy")) < calls.index(("register", "7")) < calls.index(("bundle", "run"))
    assert json.loads(cloud.overrides_path("personal").read_text(encoding="utf-8")) == {"catalog": "team"}
    assert cloud.read_overrides("personal")["warehouse_id"] == "wh"
    with pytest.raises(cloud.CloudError, match="The bundle makes"):
        cloud.setup("personal", None, "p", True, None, None, None)


def test_a_new_lakebase_project_gets_time_to_make_its_database(monkeypatch, tmp_path):
    monkeypatch.setattr(cloud, "PROJECT_ROOT", tmp_path)
    (tmp_path / "databricks.yml").write_text(yaml.safe_dump(OWN), encoding="utf-8")
    monkeypatch.setattr(cloud.time, "sleep", lambda s: None)
    answers = ["projects/p/branches/production/databases/x not found", None]

    def fake(*args, **kwargs):
        if answer := answers.pop(0):
            raise cloud.CloudError(answer)

    monkeypatch.setattr(cloud, "cli", fake)
    cloud.bundle_deploy("personal", None)
    assert not answers
    answers[:] = ["no permission"]
    with pytest.raises(cloud.CloudError, match="no permission"):
        cloud.bundle_deploy("personal", None)


def test_a_version_is_still_recorded_when_its_prompts_cannot_be_read(monkeypatch, tmp_path):
    """The app traces nothing until its version record exists, so a missing prompt must not cost the record."""
    import mlflow

    from drill import trace_scoring

    monkeypatch.setattr(cloud, "PROJECT_ROOT", tmp_path)
    cloud.write_overrides("work", {"experiment_id": "7", "prompt_schema": "team.daily_drill"})

    def no_registry(*a, **k):
        raise RuntimeError("Prompt registry is not enabled")

    monkeypatch.setattr(mlflow, "set_tracking_uri", lambda uri: None)
    monkeypatch.setattr(mlflow, "set_experiment", lambda **k: None)
    monkeypatch.setattr(mlflow.genai, "load_prompt", no_registry)
    monkeypatch.setattr(mlflow, "search_logged_models", lambda **k: [])
    monkeypatch.setattr(mlflow, "create_external_model", lambda **k: type("M", (), {"model_id": "m-1"}))
    monkeypatch.setattr(trace_scoring, "register", lambda experiment: [])
    made = cloud.register_version("work", None, "abc123")
    assert made["model_id"] == "m-1" and len(made["skipped"]) == 2 and "not enabled" in made["skipped"][0]
