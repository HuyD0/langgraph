"""The deck's website in Terraform (``infra/deck/``) agrees with the workflow that deploys to it.

Terraform is not needed here. Its own offline tests are in ``infra/deck/tests`` and run in ``infra.yml``.
"""
from __future__ import annotations

import re
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
INFRA = ROOT / "infra" / "deck"


def test_the_deploy_workflow_reads_exactly_what_terraform_gives(nested_import):
    if nested_import:
        pytest.skip("The parent repository owns CI for this nested import")
    workflow = (ROOT / ".github" / "workflows" / "deck-image.yml").read_text(encoding="utf-8")
    given = re.search(r'output "github_variables".*?value = \{(.*?)\}', (INFRA / "outputs.tf").read_text(encoding="utf-8"), re.S)
    assert set(re.findall(r"^\s+([A-Z_]+)\s+=", given[1], re.M)) == set(re.findall(r"\bvars\.([A-Z_]+)", workflow))


def test_the_website_listens_where_the_deck_does():
    port = re.search(r"^\s*listen\s+(\d+)", (ROOT / "deploy" / "deck" / "nginx.conf").read_text(encoding="utf-8"), re.M)[1]
    assert re.search(rf"^\s*targetPort\s+= {port}$", (INFRA / "main.tf").read_text(encoding="utf-8"), re.M)


def test_your_own_values_stay_out_of_git():
    for name in ("terraform.tfvars", "backend.hcl", "terraform.tfstate", ".terraform/x"):
        assert subprocess.run(["git", "check-ignore", "-q", "--no-index", f"infra/deck/{name}"], cwd=ROOT).returncode == 0, name
    listed = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "infra"], cwd=ROOT, text=True).split()
    assert "infra/deck/.terraform.lock.hcl" in listed, "the lock file is what fixes the providers"
    for name in listed:
        ids = re.findall(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", (ROOT / name).read_text(encoding="utf-8"))
        assert all(i.startswith("00000000-0000-") for i in ids), f"{name} holds a real ID"
