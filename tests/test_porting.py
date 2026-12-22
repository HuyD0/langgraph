"""The two copies of the repository (this public one, and the work copy) stay mergeable.

Everything work-specific is an overlay the public repository never creates, so an upstream merge
never conflicts with it: the real lessons in content-packs/internal/, the guard workflow copied
from templates/enterprise/overlay.yml, the UPSTREAM record. See docs/PORTING.md, "Keeping the
work copy in step".
"""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
# The same suite runs in both copies: an UPSTREAM file at the root means the work copy, which holds
# the things the public repository must not (tests/test_scrub.py uses the same switch).
WORK_COPY = (ROOT / "UPSTREAM").is_file()


def test_the_internal_pack_folder_is_tracked_not_ignored():
    """`databricks bundle deploy` honours .gitignore, so an ignored pack would never reach the app."""
    for name in ("content-packs/internal", "content-packs/internal/pack.yaml",
                 "content-packs/internal/lessons/a1-workflow.yaml", "content-packs/internal/assets/plan.png"):
        done = subprocess.run(["git", "check-ignore", "-q", name], cwd=ROOT)
        assert done.returncode == 1, f"{name} is git-ignored; the work copy's pack must be tracked to deploy"
    # the laptop-only folder stays ignored, so a preview pack never leaves the machine by accident
    assert subprocess.run(["git", "check-ignore", "-q", "content-packs/private/pack.yaml"], cwd=ROOT).returncode == 0


def test_app_yaml_points_at_the_internal_pack_so_the_work_copy_never_edits_it():
    """The same app.yaml serves both copies: here the folder is missing and nothing loads."""
    app = yaml.safe_load((ROOT / "app.yaml").read_text(encoding="utf-8"))
    env = {e["name"]: e for e in app["env"]}
    assert env["DRILL_CONTENT_PACKS"]["value"] == "content-packs/internal"
    if WORK_COPY:
        assert (ROOT / "content-packs" / "internal").is_dir(), "the work copy keeps its real lessons in content-packs/internal/"
    else:
        assert not (ROOT / "content-packs" / "internal").exists(), "the public repository never holds the internal pack"


def test_the_overlay_guard_is_a_template_the_work_copy_copies(nested_import):
    text = (ROOT / "templates" / "enterprise" / "overlay.yml").read_text(encoding="utf-8")
    for needle in ("content-packs/internal/", "upstream-sync", "git diff --name-only origin/main...HEAD", "tests/test_scrub.py"):
        assert needle in text, needle
    guard = ROOT / ".github" / "workflows" / "overlay.yml"
    if WORK_COPY and not nested_import:
        assert guard.is_file(), "the work copy copies the guard into .github/workflows/ (docs/PORTING.md)"
    else:
        assert not guard.exists(), "the guard runs in the work copy only"
    assert "templates/enterprise/overlay.yml" in (ROOT / "docs" / "PORTING.md").read_text(encoding="utf-8")


def test_the_pre_push_hook_runs_the_scrub():
    hook = ROOT / "scripts" / "hooks" / "pre-push"
    assert os.access(hook, os.X_OK), "scripts/hooks/pre-push must be executable (git ignores a hook that isn't)"
    text = hook.read_text(encoding="utf-8")
    assert "tests/test_scrub.py" in text and "core.hooksPath scripts/hooks" in text


def test_staged_import_compares_the_app_to_the_release_even_in_a_subdirectory(tmp_path):
    import shutil
    import sys

    def git(*args):
        return subprocess.check_output(["git", *args], cwd=tmp_path, text=True).strip()

    git("init", "-q")
    source = tmp_path / "src/drill/content/page.html"
    source.parent.mkdir(parents=True)
    source.write_text("current", encoding="utf-8")
    script = tmp_path / "scripts/check_import.py"
    script.parent.mkdir()
    shutil.copyfile(ROOT / "scripts/check_import.py", script)
    (tmp_path / ".github").mkdir()
    (tmp_path / ".github/public.yml").write_text("public", encoding="utf-8")
    git("add", "--", "src", "scripts", ".github")
    git("-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false",
        "commit", "-qm", "release")
    git("-c", "tag.gpgSign=false", "tag", "v0.1")
    app = tmp_path / "apps/course"
    app.mkdir(parents=True)
    git("mv", "src", "scripts", "apps/course/")
    (app / "UPSTREAM").write_text(git("rev-parse", "HEAD"), encoding="utf-8")
    (app / "content-packs/internal").mkdir(parents=True)
    (app / "content-packs/internal/pack.yaml").write_text("example", encoding="utf-8")
    git("add", "--", "apps/course/UPSTREAM", "apps/course/content-packs")

    def compare(tag="v0.1"):
        return subprocess.run([sys.executable, "scripts/check_import.py", tag], cwd=app,
                              text=True, capture_output=True, timeout=30)

    missing = compare("v0.2")
    assert missing.returncode != 0 and "Check the fetched tag" in missing.stderr
    clean = compare()
    assert clean.returncode == 0, clean.stderr or clean.stdout
    (app / "src/drill/content/page.html").write_text("old", encoding="utf-8")
    (app / "src/obsolete.js").write_text("left over", encoding="utf-8")
    (app / "UPSTREAM").write_text("wrong", encoding="utf-8")
    git("add", "--", "apps/course/src", "apps/course/UPSTREAM")
    changed = compare()
    assert changed.returncode == 1
    assert "changed: src/drill/content/page.html" in changed.stdout
    assert "extra: src/obsolete.js" in changed.stdout
    assert "wrong release: UPSTREAM" in changed.stdout
    git("rm", "-qf", "apps/course/src/drill/content/page.html")
    assert "missing: src/drill/content/page.html" in compare().stdout
