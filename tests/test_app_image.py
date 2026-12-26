"""The course's container image and Kubernetes files (``deploy/app/``).

Docker is not needed here: these tests read the files, so a change that would make them unsafe or
break them fails before anything is built. ``deploy/app/check.sh`` builds the image and runs it.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[1]
DEPLOY = ROOT / "deploy" / "app"
BASE = DEPLOY / "k8s" / "base"


def read(path: Path) -> dict:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def settings(path: Path) -> dict[str, str]:
    lines = path.read_text(encoding="utf-8").splitlines()
    return dict(line.split("=", 1) for line in lines if line and not line.startswith("#"))


@pytest.fixture
def pod() -> dict:
    return read(BASE / "deployment.yaml")["spec"]["template"]


def test_only_the_sign_in_proxy_may_reach_an_app_that_believes_its_header(pod):
    assert settings(BASE / "settings.env")["DRILL_TRUST_USER_HEADER"] == "1"
    assert "networkpolicy.yaml" in read(BASE / "kustomization.yaml")["resources"]
    policy = read(BASE / "networkpolicy.yaml")["spec"]
    assert policy["podSelector"]["matchLabels"].items() <= pod["metadata"]["labels"].items(), "the policy misses the app"
    assert policy["policyTypes"] == ["Ingress"]
    assert [rule["from"] for rule in policy["ingress"]] == [
        [{"podSelector": {"matchLabels": {"app.kubernetes.io/name": "sign-in-proxy"}}}]]
    assert read(BASE / "service.yaml")["spec"]["type"] == "ClusterIP"


def test_the_web_address_leads_to_the_sign_in_proxy_not_the_app():
    route = read(DEPLOY / "k8s" / "example" / "httproute.yaml")
    assert {b["name"] for rule in route["spec"]["rules"] for b in rule["backendRefs"]} == {"sign-in-proxy"}


def test_the_app_cannot_start_without_a_database(pod):
    env = {e["name"]: e for e in pod["spec"]["containers"][0]["env"]}
    assert not env["DRILL_DATABASE_URL"]["valueFrom"]["secretKeyRef"].get("optional")


def test_one_copy_runs_and_a_database_outage_does_not_restart_it(pod):
    assert read(BASE / "deployment.yaml")["spec"]["replicas"] == 1  # the limits are counted in one process's memory
    app = pod["spec"]["containers"][0]
    assert app["readinessProbe"]["httpGet"]["path"] == "/api/health"
    assert "httpGet" not in app["livenessProbe"], "/api/health reads the database"


def test_the_pod_has_no_more_rights_than_it_needs(pod):
    spec, app = pod["spec"], pod["spec"]["containers"][0]
    assert spec["securityContext"]["runAsNonRoot"] and spec["automountServiceAccountToken"] is False
    assert app["securityContext"] == {
        "allowPrivilegeEscalation": False, "readOnlyRootFilesystem": True, "capabilities": {"drop": ["ALL"]}}
    assert re.search(rf"^USER {spec['securityContext']['runAsUser']}:", (DEPLOY / "Dockerfile").read_text(encoding="utf-8"), re.M)


def test_the_limits_match_the_databricks_app():
    app = {e["name"]: e.get("value") for e in read(ROOT / "app.yaml")["env"]}
    ours = settings(BASE / "settings.env")
    shared = {name for name in ours if name in app}
    assert {"DRILL_PERSON_DAILY_TOKENS", "DRILL_MAX_PROMPT_CHARS", "DRILL_DB_SCHEMA"} <= shared
    assert {n: ours[n] for n in shared} == {n: app[n] for n in shared}


def test_the_image_is_pinned_and_takes_only_named_files():
    dockerfile = (DEPLOY / "Dockerfile").read_text(encoding="utf-8")
    images = re.findall(r"^FROM (\S+)", dockerfile, re.M)
    assert images and all(re.search(r"@sha256:[0-9a-f]{64}$", image) for image in images)
    assert not re.search(r"^ENV .*DRILL_HOST=", dockerfile, re.M), "the image must not open itself to a network"
    rules = [r for r in (DEPLOY / "Dockerfile.dockerignore").read_text(encoding="utf-8").splitlines() if r and r[0] != "#"]
    assert rules[0] == "*"
    assert {r for r in rules if r[0] == "!"} == {
        "!pyproject.toml", "!uv.lock", "!src", "!content-packs", "!.claude/skills/vet-ai-use-case"}
    last_let_in = max(i for i, r in enumerate(rules) if r[0] == "!")  # a later rule wins, so these must come after
    for private in ("**/.env*", "content-packs/private", "content-packs/**/private", "**/*.private.yaml"):
        assert rules.index(private) > last_let_in, private


def copied() -> set[str]:
    """What the Dockerfile copies from the repository (not from another image)."""
    lines = (DEPLOY / "Dockerfile").read_text(encoding="utf-8").splitlines()
    return {w for line in lines if line.startswith("COPY ") and "--from=" not in line for w in line.split()[1:-1]}


def test_the_image_holds_everything_the_page_is_made_of(tmp_path):
    """The page is built when the server starts, and a file it can't find is left out without an error."""
    for name in copied():
        source, target = ROOT / name, tmp_path / name
        target.parent.mkdir(parents=True, exist_ok=True)
        if source.is_dir():
            shutil.copytree(source, target, ignore=shutil.ignore_patterns("__pycache__"))
        else:
            shutil.copyfile(source, target)
    show = "import json, sys; from drill.content.build import build_data; sys.stdout.write(json.dumps(build_data(), sort_keys=True))"
    env = {k: v for k, v in os.environ.items() if not k.startswith("DRILL_")}

    def page_data(root: Path) -> dict:
        done = subprocess.run([sys.executable, "-c", show], cwd=root, env={**env, "PYTHONPATH": str(root / "src")},
                              capture_output=True, text=True, encoding="utf-8", timeout=300)
        assert done.returncode == 0, done.stderr
        return json.loads(done.stdout)

    here, image = page_data(ROOT), page_data(tmp_path)
    assert here["skill"]["files"], "the lesson's skill is missing here too"
    assert [k for k in here if here[k] != image.get(k)] == []


def test_a_change_to_anything_in_the_image_tries_it_again(nested_import):
    if nested_import:
        pytest.skip("The parent repository owns CI for this nested import")
    flow = read(ROOT / ".github" / "workflows" / "app-image.yml")
    on = flow.get("on", flow.get(True))  # YAML reads a bare ``on`` as the value True
    for event in ("push", "pull_request"):
        watched = {path.removesuffix("/**") for path in on[event]["paths"]}
        assert "deploy/app" in watched
        for name in copied() - {"src"}:
            assert name in watched, f"{event} does not watch {name}"
        assert "src/drill" in watched


def test_the_files_name_no_real_place():
    for path in (p for p in DEPLOY.rglob("*") if p.is_file()):
        text = path.read_text(encoding="utf-8")
        assert not re.search(r"adb-\d+|\.azurecr\.io|\.azuredatabricks\.net|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-", text), path
        assert all(d == "example.com" for d in re.findall(r"@((?:[a-z0-9-]+\.)+(?:com|net|org|io))\b", text)), path
