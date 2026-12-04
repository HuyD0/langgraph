"""The platform deck's own container image (``deploy/deck/``): the deck's page behind a small web server.

Docker is not needed here: these tests read what the image is built from, so a renamed file or a
header changed in one place and not the other fails before anything is built. The image itself is
built, started and read back by ``deploy/deck/check.sh``, which the "deck image" workflow runs
(``.github/workflows/deck-image.yml``).
"""
from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import yaml

from drill.server import api, wrapper

ROOT = Path(__file__).resolve().parents[1]
DEPLOY = ROOT / "deploy" / "deck"
DOCKERFILE = DEPLOY / "Dockerfile"
PAGE = ROOT / "src" / "drill" / "content" / "deck.html"
WRAPPER = ROOT / "src" / "drill" / "server" / "wrapper.py"
WORKFLOW = ROOT / ".github" / "workflows" / "deck-image.yml"


def copied_from_the_repository() -> list[str]:
    """The repository paths the Dockerfile's COPY lines read (not what one step copies from another)."""
    paths: list[str] = []
    for line in DOCKERFILE.read_text(encoding="utf-8").splitlines():
        words = line.split()
        if words[:1] == ["COPY"] and not any(w.startswith("--from=") for w in words):
            paths += [w for w in words[1:-1] if not w.startswith("--")]
    return paths


def workflow() -> dict:
    flow = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    flow["on"] = flow.get("on", flow.get(True))  # YAML reads a bare ``on`` as the value True
    return flow


def test_the_server_and_the_image_wrap_a_page_the_same_way():
    assert api.whole_page is wrapper.whole_page, "drill-server must serve pages through drill.server.wrapper.whole_page"


def test_the_wrapper_runs_by_its_path_with_nothing_installed():
    """The image's first step runs the file in a bare Python; ``-I -S`` leaves out every installed package."""
    done = subprocess.run([sys.executable, "-I", "-S", str(WRAPPER), str(PAGE)], capture_output=True, timeout=120)
    assert done.returncode == 0, done.stderr.decode("utf-8", "replace")
    assert done.stdout == wrapper.whole_page(PAGE.read_text(encoding="utf-8")).encode("utf-8")
    head, _, body = done.stdout.partition(b"</head>")
    assert head.startswith(b"<!doctype html>") and b'name="viewport" content="width=device-width' in head
    assert b"<title>" in head, "the page's title belongs in the head"
    assert body.endswith(b"</body></html>")


def test_the_wrapper_says_how_to_run_it_when_given_no_file():
    done = subprocess.run([sys.executable, "-I", "-S", str(WRAPPER)], capture_output=True, timeout=60)
    assert done.returncode == 2 and b"usage:" in done.stderr and done.stdout == b""


def test_the_build_reads_exactly_the_files_the_dockerfile_copies():
    lines = (DEPLOY / "Dockerfile.dockerignore").read_text(encoding="utf-8").splitlines()
    rules = [line.strip() for line in lines if line.strip() and not line.startswith("#")]
    assert rules[0] == "*", "the ignore file starts by leaving everything out"
    allowed = [rule[1:] for rule in rules[1:]]
    assert all(rule.startswith("!") for rule in rules[1:]), "after '*', every rule lets one file back in"
    copied = copied_from_the_repository()
    assert copied, "deploy/deck/Dockerfile copies nothing from the repository"
    for path in copied:
        assert (ROOT / path).is_file(), f"deploy/deck/Dockerfile copies {path}, which is not there"
    assert sorted(allowed) == sorted(copied), "Dockerfile.dockerignore lets through the files the Dockerfile copies, and no others"


def test_a_change_to_anything_in_the_image_builds_it_again():
    def covered(path: str, patterns: list[str]) -> bool:
        return any(path == p or (p.endswith("/**") and path.startswith(p[:-2])) for p in patterns)

    on = workflow()["on"]
    for event in ("push", "pull_request"):
        patterns = on[event]["paths"]
        for path in [*copied_from_the_repository(), "deploy/deck/Dockerfile", "deploy/deck/check.sh", ".github/workflows/deck-image.yml"]:
            assert covered(path, patterns), f"a change to {path} does not start the deck image workflow on {event}"
    assert on["push"]["branches"] == ["main"]


def test_only_main_publishes_and_only_the_publish_job_may_write():
    flow = workflow()
    assert flow["permissions"] == {"contents": "read"}, "read-only unless a job asks for more"
    check, publish = flow["jobs"]["check"], flow["jobs"]["publish"]
    assert "permissions" not in check, "the job a pull request runs keeps the read-only default"
    assert publish["needs"] == "check"
    assert publish["if"] == "github.event_name != 'pull_request' && github.ref == 'refs/heads/main'"
    assert publish["permissions"] == {"contents": "read", "packages": "write"}
    script = publish["steps"][-1]["run"]
    guard, _, rest = script.partition("fi\n")
    assert "[ -f UPSTREAM ]" in guard and "exit 0" in guard and "docker" not in guard, "a work copy stops before anything is built"
    assert "docker push" in rest, "the public repository builds and pushes after the work-copy guard"
    assert "${{" not in script, "values reach the script as environment variables, never pasted into it"
    for job in (check, publish):
        for step in job["steps"]:
            assert "${{" not in step.get("run", ""), "values reach a script as environment variables, never pasted into it"


def test_no_two_published_builds_share_a_name():
    """The same commit can be published twice (Run workflow); the run's number keeps the two apart."""
    script = workflow()["jobs"]["publish"]["steps"][-1]["run"]
    tag = re.search(r'^\s*tag="(.+)"$', script, re.M)
    assert tag and "$GITHUB_SHA" in tag.group(1) and "$GITHUB_RUN_NUMBER" in tag.group(1) and "$GITHUB_RUN_ATTEMPT" in tag.group(1)


def test_the_base_images_are_named_by_their_contents_and_dependabot_watches_them():
    froms = re.findall(r"^FROM (\S+)", DOCKERFILE.read_text(encoding="utf-8"), re.M)
    assert len(froms) == 2
    for image in froms:
        assert re.search(r"@sha256:[0-9a-f]{64}$", image), f"{image} is not named by its sha256, so a build could pick up something unseen"
    assert not any(image.startswith("nginxinc/") for image in froms), "nginxinc/nginx-unprivileged is archived; the image is nginx/nginx-unprivileged"
    watched = yaml.safe_load((ROOT / ".github" / "dependabot.yml").read_text(encoding="utf-8"))["updates"]
    assert any(u["package-ecosystem"] == "docker" and u["directory"] == "/deploy/deck" for u in watched), "Dependabot must watch deploy/deck/Dockerfile, or its base images never get their security fixes"


def test_the_web_server_keeps_no_record_of_visitors():
    conf = (DEPLOY / "nginx.conf").read_text(encoding="utf-8")
    assert re.search(r"^\s*access_log off;", conf, re.M), "deploy/deck/README.md says no record of visitors is kept"


def test_the_web_server_sends_the_servers_protective_headers():
    conf = (DEPLOY / "nginx.conf").read_text(encoding="utf-8")
    sent = {name.lower(): value for name, value in re.findall(r'^\s*add_header\s+(\S+)\s+"([^"]*)"\s+always;', conf, re.M)}
    for name, value in api.SECURITY_HEADERS:
        assert sent.get(name.decode()) == value.decode(), f"deploy/deck/nginx.conf does not send {name.decode()}: {value.decode()} as drill-server does"
    assert not re.search(r"location[^{]*\{[^}]*add_header", conf), "an add_header inside a location would drop the server's headers there"


def test_one_port_in_the_web_server_the_image_and_the_steps():
    assert "listen 8080;" in (DEPLOY / "nginx.conf").read_text(encoding="utf-8")
    assert re.search(r"^EXPOSE 8080$", DOCKERFILE.read_text(encoding="utf-8"), re.M)
    assert "--target-port 8080" in (DEPLOY / "README.md").read_text(encoding="utf-8")
    assert "8080" in (DEPLOY / "check.sh").read_text(encoding="utf-8")
