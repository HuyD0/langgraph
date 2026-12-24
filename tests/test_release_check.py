"""The release check (`drill dev release-check`): locked packages against known security advisories.

No network here: every test hands the logic a small made-up lock file and made-up OSV answers.
The real command is run by hand before a release is tagged (docs/PORTING.md, "Releases are tags"),
and the last tests check it stays out of `drill dev check`, `make check` and pull-request CI.
"""
from __future__ import annotations

import inspect
import json
import re
from pathlib import Path

import pytest
import yaml

from drill import release_check as rc

ROOT = Path(__file__).resolve().parents[1]

LOCK = """
version = 1

[[package]]
name = "example-app"
version = "0.1.0"
source = { editable = "." }
dependencies = [
    { name = "webthing" },
    { name = "quiet" },
]

[package.optional-dependencies]
store = [
    { name = "driver", extra = ["binary"] },
]

[package.dev-dependencies]
dev = [
    { name = "tracker" },
    { name = "local-tool" },
]

[[package]]
name = "webthing"
version = "2.0.0"
source = { registry = "https://pypi.org/simple" }
dependencies = [{ name = "parser" }]

[[package]]
name = "parser"
version = "1.4.0"
source = { registry = "https://pypi.org/simple" }

[[package]]
name = "quiet"
version = "3.1.0"
source = { registry = "https://pypi.org/simple" }

[[package]]
name = "driver"
version = "5.0.0"
source = { registry = "https://pypi.org/simple" }

[package.optional-dependencies]
binary = [{ name = "driver-binary" }]

[[package]]
name = "driver-binary"
version = "5.0.0"
source = { registry = "https://pypi.org/simple" }

[[package]]
name = "tracker"
version = "9.0.0"
source = { registry = "https://pypi.org/simple" }
dependencies = [{ name = "plots" }, { name = "parser" }]

[[package]]
name = "plots"
version = "4.2.0"
source = { registry = "https://pypi.org/simple" }
dependencies = [{ name = "Imaging_Lib" }]

[[package]]
name = "imaging-lib"
version = "13.0.0"
source = { registry = "https://pypi.org/simple" }
"""

# The same lock with one more package, from a git source: it cannot be asked about.
LOCK_WITH_GIT = LOCK + """
[[package]]
name = "local-tool"
version = "0.0.1"
source = { git = "https://example.invalid/local-tool.git" }
"""

# What the deployed app installs: webthing and its parser, not quiet (so quiet is a "project dependency").
REQUIREMENTS = "# generated\nwebthing==2.0.0\nparser==1.4.0 ; python_full_version >= '3.12'\n-e .\n"

GHSA_PARSER = {
    "id": "GHSA-aaaa-bbbb-cccc", "aliases": ["CVE-2026-0001"], "summary": "parser: bad input crashes it",
    "database_specific": {"severity": "HIGH"},
    "affected": [{"package": {"name": "Parser", "ecosystem": "PyPI"},
                  "ranges": [{"type": "ECOSYSTEM", "events": [{"introduced": "0"}, {"fixed": "1.4.2"}]},
                             {"type": "ECOSYSTEM", "events": [{"introduced": "2.0"}, {"fixed": "2.0.1"}]}]}],
}
PYSEC_PARSER = {"id": "PYSEC-2026-77", "aliases": ["CVE-2026-0001"], "affected": []}  # the same flaw again
GHSA_IMAGING = {
    "id": "GHSA-dddd-eeee-ffff", "aliases": ["CVE-2026-0002"], "database_specific": {"severity": "MODERATE"},
    "affected": [{"package": {"name": "imaging-lib", "ecosystem": "PyPI"},
                  "ranges": [{"type": "ECOSYSTEM", "events": [{"introduced": "0"}, {"last_affected": "13.0.0"}]}]}],
}
WITHDRAWN = {"id": "GHSA-gone-gone-gone", "withdrawn": "2026-01-01T00:00:00Z", "affected": []}

ADVISORIES = {
    "parser": [GHSA_PARSER, PYSEC_PARSER],
    "imaging-lib": [GHSA_IMAGING],
    "quiet": [WITHDRAWN],
}


class FakeOSV:
    """Answers the two OSV calls from a dict of {package: [advisory records]} and remembers the calls."""

    def __init__(self, advisories: dict[str, list[dict]] | None = None) -> None:
        self.advisories = ADVISORIES if advisories is None else advisories
        self.calls: list[tuple[str, str, object]] = []

    def __call__(self, method: str, url: str, payload: object) -> object:
        self.calls.append((method, url, payload))
        if url.endswith("/v1/querybatch"):
            return {"results": [
                {"vulns": [{"id": r["id"], "modified": "x"} for r in self.advisories.get(q["package"]["name"], [])]}
                for q in payload["queries"]
            ]}
        wanted = url.rsplit("/", 1)[1]
        return next(r for records in self.advisories.values() for r in records if r["id"] == wanted)


def run(tmp_path: Path, fetch, *args: str, lock: str = LOCK, **kwargs) -> tuple[int, str]:
    (tmp_path / "uv.lock").write_text(lock, encoding="utf-8")
    (tmp_path / "requirements.txt").write_text(REQUIREMENTS, encoding="utf-8")
    lines: list[str] = []
    code = rc.run(tmp_path, fetch=fetch, echo=lines.append, **kwargs)
    return code, "\n".join(lines)


def findings(fetch=None, **kwargs) -> dict[str, rc.Finding]:
    result = rc.check(LOCK, REQUIREMENTS, fetch=fetch or FakeOSV(), **kwargs)
    return {f.package: f for f in result.findings}


def test_a_package_the_deployed_app_installs_is_reported_first_as_deployed():
    result = rc.check(LOCK, REQUIREMENTS, fetch=FakeOSV())
    first = result.findings[0]
    assert (first.package, first.version, first.where) == ("parser", "1.4.0", rc.DEPLOYED)
    assert first.chain == ["project", "webthing", "parser"]  # the shortest chain, not the one through tracker
    assert first.severity == "HIGH"
    assert first.fixed == "1.4.2", "the lowest fixed version above the locked one, not the 2.x branch's"
    line = first.line()
    for part in ("parser 1.4.0", "GHSA-aaaa-bbbb-cccc", "severity HIGH", "fixed in 1.4.2",
                 "deployed app: project -> webthing -> parser"):
        assert part in line
    assert [f.where for f in result.findings] == [rc.DEPLOYED, rc.DEV]


def test_a_development_only_package_names_the_chain_that_brings_it_in():
    found = findings()["imaging-lib"]
    assert found.where == rc.DEV
    assert found.chain == ["dev group", "tracker", "plots", "imaging-lib"]
    assert "development only: dev group -> tracker -> plots -> imaging-lib" in found.line()


def test_no_fixed_version_is_said_in_plain_words():
    found = findings()["imaging-lib"]
    assert found.fixed is None
    assert "no fixed version yet" in found.line()


def test_two_advisories_for_one_flaw_are_one_line_with_the_ghsa_id_first():
    result = rc.check(LOCK, REQUIREMENTS, fetch=FakeOSV())
    parser = [f for f in result.findings if f.package == "parser"]
    assert len(parser) == 1
    assert parser[0].id == "GHSA-aaaa-bbbb-cccc"
    assert parser[0].aliases == ["CVE-2026-0001", "PYSEC-2026-77"]
    assert "(also CVE-2026-0001, PYSEC-2026-77)" in parser[0].line()


def test_a_withdrawn_advisory_is_skipped():
    assert "quiet" not in findings()
    assert rc.check(LOCK, REQUIREMENTS, fetch=FakeOSV({"quiet": [WITHDRAWN]})).exit_code == rc.EXIT_CLEAN


def test_where_each_package_is_installed():
    where = {p.name: (p.where, p.chain) for p in rc.read_lock(LOCK, REQUIREMENTS)}
    assert where["webthing"] == (rc.DEPLOYED, ("project", "webthing"))
    assert where["quiet"] == (rc.PROJECT, ("project", "quiet"))
    assert where["driver-binary"] == (rc.EXTRA, ("store extra", "driver", "driver-binary"))
    assert where["tracker"] == (rc.DEV, ("dev group", "tracker"))


def test_only_pypi_packages_are_asked_about_and_other_sources_are_reported_not_checked():
    osv = FakeOSV()
    result = rc.check(LOCK_WITH_GIT, REQUIREMENTS, fetch=osv)
    asked = [q["package"]["name"] for q in osv.calls[0][2]["queries"]]
    assert "example-app" not in asked and "local-tool" not in asked
    assert all(q["package"]["ecosystem"] == "PyPI" and set(q) == {"package", "version"} for q in osv.calls[0][2]["queries"])
    assert result.checked == len(asked) == 8
    assert any(line.startswith("local-tool 0.0.1  not checked") and "git source" in line for line in result.not_checked)
    assert any("local-tool 0.0.1  not checked" in line for line in rc.report(result))


def test_a_package_that_was_not_checked_is_exit_2_never_a_pass(tmp_path):
    code, out = run(tmp_path, FakeOSV({}), lock=LOCK_WITH_GIT)
    assert code == rc.EXIT_INCOMPLETE, "nothing found, but one package was left out"
    assert "no open advisory" not in out
    assert "NOT completed" in out and "1 package(s) were NOT checked" in out

    # Allowing every finding does not make up for the package that was left out.
    code, out = run(tmp_path, FakeOSV(), lock=LOCK_WITH_GIT, allow=["CVE-2026-0001", "GHSA-dddd-eeee-ffff"])
    assert code == rc.EXIT_INCOMPLETE and "ALLOWED  parser 1.4.0" in out

    code, out = run(tmp_path, FakeOSV(), lock=LOCK_WITH_GIT, as_json=True)
    data = json.loads(out)
    assert code == 2 and data["status"] == "incomplete"
    assert len(data["findings"]) == 2 and len(data["not_checked"]) == 1, "what was found is still shown"


@pytest.mark.parametrize("lock", [
    "",
    "version = 1\n",
    'version = 1\n\n[[package]]\nname = "example-app"\nversion = "0.1.0"\nsource = { editable = "." }\n',
])
def test_a_lock_with_nothing_to_check_is_exit_2_never_a_pass(tmp_path, lock):
    (tmp_path / "uv.lock").write_text(lock, encoding="utf-8")  # and no requirements.txt
    lines: list[str] = []
    code = rc.run(tmp_path, fetch=FakeOSV({}), echo=lines.append)
    out = "\n".join(lines)
    assert code == rc.EXIT_INCOMPLETE
    assert "no open advisory" not in out and "nothing was checked" in out


@pytest.mark.parametrize("index", [
    "https://pkgs.example.com/proxy/pypi.org/simple",   # "pypi.org" in the path of another host
    "https://pypi.org.mirror.example/simple",           # a host that only starts with it
    "https://test.pypi.org/simple",                     # another index, with other packages
    "https://notpypi.org/simple",
    "https://pypi.org@example.com/simple",              # "pypi.org" as a user name
])
def test_a_package_index_that_is_not_pypi_is_not_asked_about(tmp_path, index):
    assert rc._source({"registry": index}).startswith("another package index")
    lock = LOCK + f"""
[[package]]
name = "secret-internal-lib"
version = "1.0.0"
source = {{ registry = "{index}" }}
"""
    osv = FakeOSV({})
    # Even a different version pinned in requirements.txt must not send the name.
    result = rc.check(lock, REQUIREMENTS + "secret-internal-lib==0.9.0\n", fetch=osv)
    assert "secret-internal-lib" not in json.dumps(osv.calls), "a private package name is never sent to OSV"
    assert any(line.startswith("secret-internal-lib 1.0.0  not checked") for line in result.not_checked)
    assert result.exit_code == rc.EXIT_INCOMPLETE


def test_pypi_itself_is_recognised_by_its_whole_host_name():
    assert rc._source({"registry": "https://pypi.org/simple"}) == "pypi"
    assert rc._source({"registry": "https://PyPI.org/simple/"}) == "pypi"


def test_a_version_pinned_only_in_requirements_is_checked_as_deployed():
    stale = REQUIREMENTS + "parser==1.3.0\n"
    osv = FakeOSV({})
    rc.check(LOCK, stale, fetch=osv)
    assert {"package": {"name": "parser", "ecosystem": "PyPI"}, "version": "1.3.0"} in osv.calls[0][2]["queries"]


def test_allow_passes_a_named_advisory_but_still_prints_it(tmp_path):
    code, out = run(tmp_path, FakeOSV(), allow=["cve-2026-0001", "GHSA-dddd-eeee-ffff"])
    assert code == rc.EXIT_CLEAN
    assert "ALLOWED  parser 1.4.0  GHSA-aaaa-bbbb-cccc" in out, "an alias allows the whole flaw, in any letter case"
    assert "ALLOWED  imaging-lib 13.0.0" in out
    assert "2 allowed by name" in out

    code, out = run(tmp_path, FakeOSV(), allow=["GHSA-dddd-eeee-ffff", "GHSA-none-none-none"])
    assert code == rc.EXIT_FOUND, "allowing one advisory does not pass the other"
    assert "--allow GHSA-none-none-none matched nothing" in out
    assert not [line for line in out.splitlines() if line.startswith("ALLOWED  parser")]


def test_exit_codes_clean_found_and_json(tmp_path):
    code, out = run(tmp_path, FakeOSV({}))
    assert code == rc.EXIT_CLEAN == 0 and "no open advisory in 8 locked packages" in out

    code, out = run(tmp_path, FakeOSV())
    assert code == rc.EXIT_FOUND == 1 and "2 advisory finding(s)" in out

    code, out = run(tmp_path, FakeOSV(), as_json=True)
    data = json.loads(out)
    assert code == 1 and data["status"] == "found"
    assert [(f["package"], f["id"], f["where"], f["fixed"], f["allowed"]) for f in data["findings"]] == [
        ("parser", "GHSA-aaaa-bbbb-cccc", rc.DEPLOYED, "1.4.2", False),
        ("imaging-lib", "GHSA-dddd-eeee-ffff", rc.DEV, None, False),
    ]


def test_a_failed_lookup_is_exit_2_never_a_pass(tmp_path):
    def down(method, url, payload):
        raise rc.LookupFailed("could not be reached")

    code, out = run(tmp_path, down)
    assert code == rc.EXIT_INCOMPLETE == 2
    assert "NOT completed" in out and "no open advisory" not in out

    code, out = run(tmp_path, down, as_json=True)
    assert code == 2 and json.loads(out)["status"] == "incomplete"

    # The list came back but one advisory's details did not: still not a pass.
    osv = FakeOSV()

    def half(method, url, payload):
        if method == "GET":
            raise rc.LookupFailed("timed out")
        return osv(method, url, payload)

    assert run(tmp_path, half)[0] == 2


@pytest.mark.parametrize("answer", [
    {}, {"results": []}, {"results": "no"}, ["not", "an", "object"], {"results": [{"vulns": [{}]}] * 8},
    {"results": [None] * 8},
])
def test_an_answer_that_makes_no_sense_is_exit_2(tmp_path, answer):
    assert run(tmp_path, lambda method, url, payload: answer)[0] == rc.EXIT_INCOMPLETE


def test_a_lock_that_cannot_be_read_is_exit_2(tmp_path):
    assert rc.run(tmp_path, fetch=FakeOSV({}), echo=lambda line: None) == rc.EXIT_INCOMPLETE  # no uv.lock at all
    assert run(tmp_path, FakeOSV({}), lock="this is [not toml")[0] == rc.EXIT_INCOMPLETE


def test_the_network_fetch_retries_a_few_times_then_fails(monkeypatch):
    import httpx

    calls, naps = [], []

    def refuse(method, url, **kwargs):
        calls.append(url)
        raise httpx.ConnectError("no route")

    monkeypatch.setattr(httpx, "request", refuse)
    with pytest.raises(rc.LookupFailed, match="after 3 tries"):
        rc.http_fetch("POST", "https://api.osv.dev/v1/querybatch", {"queries": []}, sleep=naps.append)
    assert len(calls) == rc.ATTEMPTS == 3 and naps == [1, 2], "bounded: three tries, short waits"

    replies = iter([httpx.Response(503), httpx.Response(200, json={"results": []})])
    monkeypatch.setattr(httpx, "request", lambda method, url, **kwargs: next(replies))
    assert rc.http_fetch("POST", "https://api.osv.dev/v1/querybatch", {}, sleep=naps.append) == {"results": []}

    monkeypatch.setattr(httpx, "request", lambda method, url, **kwargs: httpx.Response(400, text="too many queries"))
    with pytest.raises(rc.LookupFailed, match="HTTP 400"):
        rc.http_fetch("POST", "https://api.osv.dev/v1/querybatch", {}, sleep=naps.append)

    monkeypatch.setattr(httpx, "request", lambda method, url, **kwargs: httpx.Response(200, text="<html>"))
    with pytest.raises(rc.LookupFailed, match="JSON"):
        rc.http_fetch("GET", "https://api.osv.dev/v1/vulns/X", None, sleep=naps.append)


def test_big_locks_are_asked_in_batches_and_pages_are_followed():
    packages = [rc.Locked(f"pkg-{n}", "1.0", "pypi") for n in range(rc.BATCH_SIZE + 5)]
    sizes = []

    def fetch(method, url, payload):
        queries = payload["queries"]
        sizes.append(len(queries))
        results = []
        for query in queries:
            if query["package"]["name"] != "pkg-3":
                results.append({})
            elif "page_token" not in query:
                results.append({"vulns": [{"id": "GHSA-page-one"}], "next_page_token": "more"})
            else:
                assert query["page_token"] == "more"
                results.append({"vulns": [{"id": "GHSA-page-two"}]})
        return {"results": results}

    found = rc.advisory_ids(packages, fetch)
    assert sizes == [rc.BATCH_SIZE, 1, 5], "at most 1,000 queries a call; only the unfinished query is asked again"
    assert found[("pkg-3", "1.0")] == ["GHSA-page-one", "GHSA-page-two"]

    def endless(method, url, payload):
        return {"results": [{"next_page_token": "again"} for _ in payload["queries"]]}

    with pytest.raises(rc.LookupFailed, match="more pages"):
        rc.advisory_ids(packages[:2], endless)


# --- the command runs at release time only -------------------------------------------------------

def test_the_command_exists_and_passes_its_exit_code_on(monkeypatch):
    from typer.testing import CliRunner

    from drill import cli

    seen = {}

    def fake_run(root, **kwargs):
        seen.update(kwargs, root=root)
        return 2

    monkeypatch.setattr(rc, "run", fake_run)
    result = CliRunner().invoke(cli.app, ["dev", "release-check", "--allow", "GHSA-x", "--allow", "CVE-y", "--json"])
    assert result.exit_code == 2
    assert seen["allow"] == ["GHSA-x", "CVE-y"] and seen["as_json"] is True and seen["root"] == cli.PROJECT_ROOT


def test_it_is_not_part_of_dev_check_or_make_check():
    from drill import cli

    assert "release" not in inspect.getsource(cli.dev_check_cmd)
    makefile = (ROOT / "Makefile").read_text(encoding="utf-8")
    recipes = dict(re.findall(r"^([a-z]+):[^\n]*##[^\n]*\n\t([^\n]+)", makefile, re.M))
    assert recipes["release"] == "uv run drill dev release-check", "one `uv run drill ...` line, so it works on Windows"
    for target in ("check", "ui", "test"):
        assert "release" not in recipes[target]


def test_no_allow_list_file_is_read():
    source = inspect.getsource(rc)
    assert sorted(set(re.findall(r'root / "([^"]+)"', source))) == ["requirements.txt", "uv.lock"]


def test_only_the_release_workflow_runs_it_and_never_on_a_pull_request_or_branch_push(nested_import):
    if nested_import:
        pytest.skip("an app nested in another repository leaves its own .github out (docs/PORTING.md)")
    flows = {p.name: p.read_text(encoding="utf-8") for p in (ROOT / ".github" / "workflows").glob("*.y*ml")}
    using = [name for name, text in flows.items() if "release-check" in text or "release_check" in text]
    assert using == ["release-check.yml"]
    flow = yaml.safe_load(flows["release-check.yml"])
    on = flow[True] if True in flow else flow["on"]  # YAML reads a bare `on` as true
    assert set(on) == {"workflow_dispatch", "push"}
    assert on["push"] == {"tags": ["v0.*"]}, "tags only: no branches, no pull_request, no schedule"
    assert flow["permissions"] == {"contents": "read"}
    steps = [step for job in flow["jobs"].values() for step in job["steps"]]
    assert any("drill dev release-check" in step.get("run", "") for step in steps)
    # Advisories to pass by name are typed in when the run is started by hand. The typed text reaches
    # the script as an environment variable, never pasted into the shell line itself.
    assert set(on["workflow_dispatch"]["inputs"]) == {"allow"}
    assert not [s for s in steps if "${{ inputs" in s.get("run", "") or "github.event.inputs" in s.get("run", "")]
    check_step = next(s for s in steps if "drill dev release-check" in s.get("run", ""))
    assert check_step["env"] == {"ALLOW": "${{ inputs.allow }}"}
    assert "--allow" in check_step["run"] and "$ALLOW" in check_step["run"]
    assert not [s for s in steps if s.get("uses", "").split("@")[0] not in ("", "actions/checkout", "astral-sh/setup-uv")], \
        "it only reads and reports: nothing that publishes or deploys"


def test_a_locked_version_the_app_does_not_install_is_not_called_deployed():
    """requirements.txt pins another version: only that pin is the deployed one."""
    lock = '''
[[package]]
name = "app"
version = "0.1.0"
source = { editable = "." }

[package.dev-dependencies]
dev = [{ name = "parser" }]

[[package]]
name = "parser"
version = "2.0"
source = { registry = "https://pypi.org/simple" }
'''
    where = {(p.name, p.version): p.where for p in rc.read_lock(lock, "parser==1.0\n")}
    assert where[("parser", "2.0")] == rc.DEV
    assert where[("parser", "1.0")] == rc.DEPLOYED


def test_the_fixed_version_is_the_next_one_in_release_order_never_an_older_one():
    """Fixed in 1.0rc1, back in 1.0rc2, fixed again in 1.0: a lock at 1.0rc2 is told 1.0, not a downgrade."""
    record = {"affected": [{"package": {"ecosystem": "PyPI", "name": "parser"}, "ranges": [{"type": "ECOSYSTEM", "events": [
        {"introduced": "0"}, {"fixed": "1.0rc1"}, {"introduced": "1.0rc2"}, {"fixed": "1.0"}]}]}]}
    assert rc._fixed_version([record], "parser", "1.0rc2") == "1.0"
    assert rc._fixed_version([record], "parser", "0.9") == "1.0rc1"
    assert rc._fixed_version([record], "parser", "1!0.5") == "1.0 or 1.0rc1"   # nothing later: show them all
    assert rc._fixed_version([record], "parser", "not a version") == "1.0 or 1.0rc1"
