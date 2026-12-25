"""The platform deck's own container image (``deploy/deck/``): the deck's page behind a small web server.

Docker is not needed here: these tests read what the image is built from, so a renamed file or a
header changed in one place and not the other fails before anything is built. The image itself is
built, started and read back by ``deploy/deck/check.sh``, which the "deck image" workflow runs
(``.github/workflows/deck-image.yml``).
"""
from __future__ import annotations

import base64
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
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


@pytest.fixture
def workflow(nested_import) -> dict:
    if nested_import:
        pytest.skip("The parent repository owns CI for this nested import")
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


def test_docker_build_stage_has_the_course_shell_and_painting(tmp_path):
    """Mirror the first stage's file layout in isolation, including the wrapper's relative paths."""
    stage = DOCKERFILE.read_text(encoding="utf-8").split(" AS page\n", 1)[1].split("RUN ", 1)[0]
    for sources, target in re.findall(r"^COPY (.+) (\S+)$", stage, re.M):
        for source in sources.split():
            output = tmp_path / target
            if target.endswith("/"):
                output /= Path(source).name
            output.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(ROOT / source, output)
    result = subprocess.run([sys.executable, "-IS", "server/wrapper.py", "deck.html"], cwd=tmp_path,
                            capture_output=True, check=True, timeout=60)
    assert result.stdout == wrapper.whole_page(PAGE.read_text(encoding="utf-8")).encode("utf-8")
    for sheet in ("platform", "emblems"):
        assert base64.b64encode((PAGE.parent / f"page/{sheet}.webp").read_bytes()) in result.stdout
    for scene in (
        "rooms", "shifts", "handoff", "signal", "rail", "dispatch", "vault", "junction", "sunrise",
        "reviewer", "transfer", "viaduct", "courier", "switchboard",
    ):
        data = (WRAPPER.parent / "scenes" / f"{scene}.webp").read_bytes()
        assert result.stdout.count(b"data:image/webp;base64," + base64.b64encode(data)) == 1
    dialogue = result.stdout.split(b'<script id="friday-voices" type="application/json">', 1)[1].split(b"</script>", 1)[0]
    clips = json.loads(dialogue)
    source = (ROOT / "deck/src/engine/44-friday.js").read_text(encoding="utf-8")
    lines = source.split("const lines = {", 1)[1].split("};", 1)[0]
    assert set(clips) == set(re.findall(r"^  (\w+):", lines, re.M))
    for name, clip in clips.items():
        assert clip.startswith("data:audio/mpeg;base64,")
        data = base64.b64decode(clip.split(",", 1)[1], validate=True)
        assert data and data == (WRAPPER.parent / "scenes/friday" / f"{name}.mp3").read_bytes()
    train = WRAPPER.parent / "scenes/first-train"
    timings = json.loads((train / "mouth.json").read_text(encoding="utf-8"))
    marker = b'<script id="first-train-voices" type="application/json">'
    speech = json.loads(result.stdout.split(marker, 1)[1].split(b"</script>", 1)[0])
    assert set(speech) == set(timings) == {"intro", "review", "held"}
    for name, line in speech.items():
        assert line["src"].startswith("data:audio/mpeg;base64,")
        assert base64.b64decode(line["src"].split(",", 1)[1], validate=True) == (train / f"{name}.mp3").read_bytes()
        assert line["mouth"] == timings[name] and line["mouth"]
        previous = 0
        for start, stop in line["mouth"]:
            assert previous <= start < stop
            previous = stop
    cab = (WRAPPER.parent / "scenes" / "cab.mp4").read_bytes()
    assert result.stdout.count(b"data:video/mp4;base64," + base64.b64encode(cab)) == 1
    assert b'<video id="cabLoop" hidden muted loop playsinline preload="none"' in result.stdout
    shift = (WRAPPER.parent / "scenes" / "shift.bin").read_bytes()
    assert len(shift) == 6 * 129**2 and result.stdout.count(base64.b64encode(shift)) == 1
    depths = (WRAPPER.parent / "scenes" / "handoff.bin").read_bytes()
    assert len(depths) == 129**2 and result.stdout.count(base64.b64encode(depths)) == 1
    assert b'get("from") === "drill"' in result.stdout and b"Back to Daily Drill" in result.stdout
    assert "returnCourse" not in wrapper.whole_page("<title>Another page</title>")


def test_first_train_spoken_lines_match_the_recording_guide():
    guide = (ROOT / "deck/NAO.md").read_text(encoding="utf-8")
    mission = (ROOT / "deck/src/engine/47-first-train.js").read_text(encoding="utf-8")
    scripts = re.findall(r"^### .*?\(`(\w+)`\)\n\n> \[[^\n]+?\] (.+)$", guide, re.M)
    assert [key for key, _ in scripts] == ["intro", "review", "held"]
    for key, words in scripts:
        assert words in mission, f"Check Nao's {key} recording, caption and guide together."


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


@pytest.mark.skipif(not shutil.which("node"), reason="the private deck build needs Node")
def test_private_context_only_includes_a_fresh_overlay_and_the_image_inputs(tmp_path):
    root = tmp_path / "copy"
    for path in copied_from_the_repository() + ["deploy/deck/" + name for name in
                                                ("Dockerfile", "Dockerfile.dockerignore", "context.py")]:
        (root / path).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / path, root / path)
    shutil.copytree(ROOT / "deck", root / "deck")
    for name in ("horizon.js", "horizon.css"):
        shutil.copyfile(PAGE.parent / "page" / name, root / "src/drill/content/page" / name)
    out = tmp_path / "image"

    def stage():
        return subprocess.run([sys.executable, "deploy/deck/context.py", str(out)], cwd=root,
                              capture_output=True, text=True, timeout=60)

    assert stage().returncode != 0 and not out.exists()
    (root / "UPSTREAM").write_text("sample", encoding="utf-8")
    pack = root / "content-packs/internal"
    folder = pack / "deck"
    folder.mkdir(parents=True)
    (pack / "pack.yaml").write_text("id: example", encoding="utf-8")
    (root / ".env").write_text("NEVER_COPY=example", encoding="utf-8")
    words = json.loads((root / "deck/words.json").read_text(encoding="utf-8"))
    words["branch"] = "demo"
    (folder / "words.json").write_text(json.dumps(words), encoding="utf-8")
    source = folder / "deck.html"
    source.write_text("outdated", encoding="utf-8")
    assert stage().returncode != 0 and not out.exists()
    subprocess.run(["node", "deck/build.mjs", "--words", str(folder / "words.json"), "--out", str(source)],
                   cwd=root, check=True, timeout=60)
    result = stage()
    assert result.returncode == 0, result.stderr
    assert {p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file()} == {
        *copied_from_the_repository(), "deploy/deck/Dockerfile", "deploy/deck/Dockerfile.dockerignore",
    }
    assert (out / PAGE.relative_to(ROOT)).read_bytes() == source.read_bytes() != PAGE.read_bytes()
    assert (root / PAGE.relative_to(ROOT)).read_bytes() == PAGE.read_bytes()
    assert stage().returncode != 0, "never overwrite an earlier build"


def test_a_change_to_anything_in_the_image_builds_it_again(workflow):
    def covered(path: str, patterns: list[str]) -> bool:
        return any(path == p or (p.endswith("/**") and path.startswith(p[:-2])) for p in patterns)

    on = workflow["on"]
    for event in ("push", "pull_request"):
        patterns = on[event]["paths"]
        for path in [*copied_from_the_repository(), "deploy/deck/Dockerfile", "deploy/deck/check.sh", ".github/workflows/deck-image.yml"]:
            assert covered(path, patterns), f"a change to {path} does not start the deck image workflow on {event}"
    assert on["push"]["branches"] == ["main"]


def test_only_main_publishes_and_only_the_publish_job_may_write(workflow):
    flow = workflow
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


def test_no_two_published_builds_share_a_name(workflow):
    """The same commit can be published twice (Run workflow); the run's number keeps the two apart."""
    script = workflow["jobs"]["publish"]["steps"][-1]["run"]
    tag = re.search(r'^\s*tag="(.+)"$', script, re.M)
    assert tag and "$GITHUB_SHA" in tag.group(1) and "$GITHUB_RUN_NUMBER" in tag.group(1) and "$GITHUB_RUN_ATTEMPT" in tag.group(1)


def test_the_base_images_are_named_by_their_contents():
    froms = re.findall(r"^FROM (\S+)", DOCKERFILE.read_text(encoding="utf-8"), re.M)
    assert len(froms) == 2
    for image in froms:
        assert re.search(r"@sha256:[0-9a-f]{64}$", image), f"{image} is not named by its sha256, so a build could pick up something unseen"
    assert not any(image.startswith("nginxinc/") for image in froms), "nginxinc/nginx-unprivileged is archived; the image is nginx/nginx-unprivileged"


def test_dependabot_watches_the_deck_base_images(nested_import):
    if nested_import:
        pytest.skip("The parent repository owns dependency updates for this nested import")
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


def test_deck_runtime_is_non_root_and_checks_the_served_page():
    runtime = DOCKERFILE.read_text(encoding="utf-8").rsplit("\nFROM ", 1)[1]
    assert re.findall(r"^USER (\S+)$", runtime, re.M)[-1] == "101"
    assert runtime.index("apk --no-cache upgrade") < runtime.index("USER 101")
    assert "HEALTHCHECK " in runtime
    assert "wget -q --spider http://127.0.0.1:8080/deck.html || exit 1" in runtime
