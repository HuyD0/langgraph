"""The release check: are any of the locked packages named in a known security advisory?

Run before a release is tagged (`uv run drill dev release-check`, `make release`), never as part of
`make check` or the test suite: a new advisory is published on its own day, so a check that asks
the internet would turn an unrelated pull request red.

What it does: reads `uv.lock`, takes every locked package and version, and asks the public OSV
database (https://osv.dev, the one behind GitHub's and PyPI's advisories) which of them have a
known advisory. Only package names and versions are sent. Each finding says where the package is
installed: in the deployed app (it is in `requirements.txt`), as a project dependency, behind an
optional extra, or only in the development group, with the shortest chain that brings it in.

What it does not do: it reads this repository's `uv.lock` (and `requirements.txt`) only, not the
separate lock files under `ai-starter/` and `notebooks/learning/`; and it says nothing about this
project's own code (CodeQL does that).

Exit codes: 0 nothing found, 1 something found, 2 the check could not be completed. A lookup that
fails is never reported as a pass, and neither is a run that left a package out: a lock with no
PyPI package in it, or one with a package from a git source or another package index, ends with 2.
"""
from __future__ import annotations

import json
import re
import time
import tomllib
from collections import deque
from collections.abc import Callable, Iterable
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

OSV_API = "https://api.osv.dev"
# OSV answers "too many queries" (HTTP 400) above 1,000 queries in one querybatch call
# (tried against the live API: 1,000 is accepted, 1,001 is refused).
BATCH_SIZE = 1000
# One query can come back in pages (a `next_page_token`); this bounds how many times we ask again.
MAX_PAGES = 20
TIMEOUT_SECONDS = 20.0
ATTEMPTS = 3

DEPLOYED = "deployed app"
PROJECT = "project dependency"
EXTRA = "optional extra"
DEV = "development only"
WHERE_ORDER = {DEPLOYED: 0, PROJECT: 1, EXTRA: 2, DEV: 3}

EXIT_CLEAN, EXIT_FOUND, EXIT_INCOMPLETE = 0, 1, 2

# The one package index whose names are public and that OSV's "PyPI" ecosystem describes. The host
# is compared whole: a mirror or a private index whose address merely contains "pypi.org" is not it.
PYPI_HOSTS = frozenset({"pypi.org"})

# A fetch takes ("POST" or "GET", url, JSON payload or None) and returns the decoded JSON answer,
# or raises LookupFailed. Tests pass their own, so they never touch the network.
Fetch = Callable[[str, str, Any], Any]


class LookupFailed(Exception):
    """The advisory database could not be asked, or its answer made no sense. Exit code 2."""


@dataclass(frozen=True)
class Locked:
    """One package in the lock file."""

    name: str
    version: str
    source: str  # "pypi", "project" (this repository itself) or a description of another source
    where: str = DEV
    chain: tuple[str, ...] = ()


@dataclass
class Finding:
    """One flaw in one locked package: several advisory ids for the same flaw are one finding."""

    package: str
    version: str
    id: str
    aliases: list[str]
    severity: str | None
    fixed: str | None
    where: str
    chain: list[str]
    summary: str = ""
    url: str = ""
    allowed: bool = False

    def line(self) -> str:
        also = f" (also {', '.join(self.aliases)})" if self.aliases else ""
        fix = f"fixed in {self.fixed}" if self.fixed else "no fixed version yet"
        chain = f": {' -> '.join(self.chain)}" if self.chain else ""
        mark = "ALLOWED  " if self.allowed else ""
        return (f"{mark}{self.package} {self.version}  {self.id}{also}  "
                f"severity {self.severity or 'not given'}  {fix}  {self.where}{chain}")


@dataclass
class Result:
    checked: int = 0
    findings: list[Finding] = field(default_factory=list)
    not_checked: list[str] = field(default_factory=list)
    unused_allow: list[str] = field(default_factory=list)

    @property
    def exit_code(self) -> int:
        # A package that was left out, or a lock with nothing to ask about, is not a pass. It comes
        # before "found": fixing the findings would still not make this run complete.
        if self.not_checked or not self.checked:
            return EXIT_INCOMPLETE
        return EXIT_FOUND if any(not f.allowed for f in self.findings) else EXIT_CLEAN

    def as_dict(self) -> dict:
        status = {EXIT_CLEAN: "clean", EXIT_FOUND: "found", EXIT_INCOMPLETE: "incomplete"}[self.exit_code]
        return {"status": status, "checked": self.checked,
                "findings": [asdict(f) for f in self.findings],
                "not_checked": self.not_checked, "unused_allow": self.unused_allow}


def norm(name: str) -> str:
    """A package name the way PyPI compares them: `Typing_Extensions` is `typing-extensions`."""
    return re.sub(r"[-_.]+", "-", name).lower()


# --- reading the lock ---------------------------------------------------------------------------

def _source(raw: dict) -> str:
    if "registry" in raw:
        index = str(raw["registry"])
        try:
            host = urlsplit(index).hostname
        except ValueError:
            host = None
        return "pypi" if host in PYPI_HOSTS else f"another package index ({index})"
    if raw.get("editable") == "." or raw.get("virtual") == ".":
        return "project"
    for kind in ("git", "path", "directory", "editable", "virtual", "url"):
        if kind in raw:
            return f"{kind} source"
    return "unknown source"


def requirement_pins(text: str) -> dict[str, set[str]]:
    """`name==version` lines of requirements.txt, as {name: {versions}} (markers are ignored)."""
    pins: dict[str, set[str]] = {}
    for line in text.splitlines():
        found = re.match(r"\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:\[[^\]]*\])?\s*==\s*([^\s;#]+)", line)
        if found:
            pins.setdefault(norm(found.group(1)), set()).add(found.group(2))
    return pins


def read_lock(lock_text: str, requirements_text: str = "") -> list[Locked]:
    """Every package in the lock, with where it is installed and the shortest chain that brings it in."""
    packages = tomllib.loads(lock_text).get("package", [])
    by_name: dict[str, list[dict]] = {}
    for pkg in packages:
        by_name.setdefault(norm(pkg["name"]), []).append(pkg)
    roots = [p for p in packages if _source(p.get("source", {})) == "project"]

    def targets(dep: dict) -> list[dict]:
        found = by_name.get(norm(dep["name"]), [])
        if dep.get("version"):
            found = [p for p in found if p.get("version") == dep["version"]] or found
        return found

    def closure(start: Iterable[dict], label: str) -> dict[tuple[str, str], tuple[str, ...]]:
        """Breadth first, so the first chain that reaches a package is a shortest one."""
        chains: dict[tuple[str, str], tuple[str, ...]] = {}
        seen: set[tuple[str, str, str]] = set()
        queue: deque[tuple[dict, tuple[str, ...]]] = deque((dep, (label,)) for dep in start)
        while queue:
            dep, chain = queue.popleft()
            for pkg in targets(dep):
                name = norm(pkg["name"])
                key = (name, pkg.get("version", ""))
                here = chain + (name,)
                chains.setdefault(key, here)
                # A package asked for with an extra (`psycopg[binary]`) also brings that extra's packages.
                for extra in [""] + [str(e) for e in dep.get("extra", [])]:
                    if (*key, extra) in seen:
                        continue
                    seen.add((*key, extra))
                    more = pkg.get("optional-dependencies", {}).get(extra, []) if extra else pkg.get("dependencies", [])
                    queue.extend((d, here) for d in more)
        return chains

    project: dict[tuple[str, str], tuple[str, ...]] = {}
    extras: dict[tuple[str, str], tuple[str, ...]] = {}
    dev: dict[tuple[str, str], tuple[str, ...]] = {}
    for root in roots:
        for key, chain in closure(root.get("dependencies", []), "project").items():
            project.setdefault(key, chain)
        for extra, deps in root.get("optional-dependencies", {}).items():
            for key, chain in closure(deps, f"{extra} extra").items():
                extras.setdefault(key, chain)
        for group, deps in root.get("dev-dependencies", {}).items():
            for key, chain in closure(deps, f"{group} group").items():
                dev.setdefault(key, chain)

    pins = requirement_pins(requirements_text)
    elsewhere: dict[str, str] = {}  # names the lock takes from somewhere that is not PyPI
    locked: list[Locked] = []
    seen_keys: set[tuple[str, str]] = set()
    for pkg in packages:
        source = _source(pkg.get("source", {}))
        name, version = norm(pkg["name"]), str(pkg.get("version", ""))
        key = (name, version)
        seen_keys.add(key)
        if source not in ("pypi", "project"):
            elsewhere[name] = source
        chain = project.get(key) or extras.get(key) or dev.get(key) or ()
        if version in pins.get(name, ()):  # the app installs this very version, not just this name
            where = DEPLOYED
        elif key in project:
            where = PROJECT
        elif key in extras:
            where = EXTRA
        else:
            where = DEV
        locked.append(Locked(name, version, source, where, chain))
    # requirements.txt is what the deployed app really installs. If it has fallen out of step with
    # the lock, check the version it pins as well, and say so.
    for name, versions in sorted(pins.items()):
        for version in sorted(versions):
            if (name, version) not in seen_keys:
                # A name the lock takes from another source is not a PyPI name: it is not asked about.
                locked.append(Locked(name, version, elsewhere.get(name, "pypi"), DEPLOYED,
                                     ("requirements.txt (out of step with uv.lock)", name)))
    return locked


# --- asking OSV ---------------------------------------------------------------------------------

def http_fetch(method: str, url: str, payload: Any = None, *, sleep: Callable[[float], None] = time.sleep) -> Any:
    """Ask OSV over HTTPS: a short timeout, three tries, and anything else is a LookupFailed."""
    import httpx

    problem = "no answer"
    for attempt in range(ATTEMPTS):
        if attempt:
            sleep(attempt)  # 1 second, then 2
        try:
            answer = httpx.request(method, url, json=payload, timeout=TIMEOUT_SECONDS,
                                   headers={"User-Agent": "release-check"})
        except httpx.HTTPError as exc:
            problem = f"{type(exc).__name__}: {exc}"
            continue
        if answer.status_code == 429 or answer.status_code >= 500:
            problem = f"HTTP {answer.status_code}"
            continue
        if answer.status_code != 200:
            raise LookupFailed(f"{url} answered HTTP {answer.status_code}: {answer.text[:200]}")
        try:
            return answer.json()
        except ValueError:
            raise LookupFailed(f"{url} did not answer with JSON") from None
    raise LookupFailed(f"{url} could not be reached after {ATTEMPTS} tries ({problem})")


def advisory_ids(packages: list[Locked], fetch: Fetch) -> dict[tuple[str, str], list[str]]:
    """Advisory ids for each (name, version), asked in batches and following OSV's pages."""
    found: dict[tuple[str, str], list[str]] = {(p.name, p.version): [] for p in packages}
    keys = list(found)
    for start in range(0, len(keys), BATCH_SIZE):
        waiting: list[tuple[tuple[str, str], str | None]] = [(k, None) for k in keys[start:start + BATCH_SIZE]]
        for _page in range(MAX_PAGES):
            queries = []
            for (name, version), token in waiting:
                query: dict[str, Any] = {"package": {"name": name, "ecosystem": "PyPI"}, "version": version}
                if token:
                    query["page_token"] = token
                queries.append(query)
            answer = fetch("POST", f"{OSV_API}/v1/querybatch", {"queries": queries})
            results = answer.get("results") if isinstance(answer, dict) else None
            if not isinstance(results, list) or len(results) != len(waiting):
                raise LookupFailed("OSV's answer does not have one result for each package asked about")
            again = []
            for (key, _token), result in zip(waiting, results):
                if not isinstance(result, dict):
                    raise LookupFailed("OSV's answer has a result that is not an object")
                for vuln in result.get("vulns") or []:
                    if not isinstance(vuln, dict) or not vuln.get("id"):
                        raise LookupFailed("OSV's answer names an advisory with no id")
                    if vuln["id"] not in found[key]:
                        found[key].append(vuln["id"])
                if result.get("next_page_token"):
                    again.append((key, result["next_page_token"]))
            waiting = again
            if not waiting:
                break
        else:
            raise LookupFailed(f"OSV kept sending more pages after {MAX_PAGES} for {waiting[0][0][0]}")
    return found


def _version_key(version: str) -> Any:
    """A version in the order installers use (PEP 440), so 1.0rc2 comes before 1.0; None if it can't be read.

    `packaging` comes with the app's own dependencies (it is pinned in requirements.txt).
    """
    try:
        from packaging.version import InvalidVersion, Version
    except ImportError:  # pragma: no cover - then every fix is shown, which is the safe answer
        return None
    try:
        return Version(version.strip())
    except InvalidVersion:
        return None


def _fixed_version(records: list[dict], name: str, version: str) -> str | None:
    """The lowest fixed version above the locked one, from the advisories' PyPI ranges."""
    fixes: set[str] = set()
    for record in records:
        for affected in record.get("affected") or []:
            package = affected.get("package") or {}
            if package.get("ecosystem") != "PyPI" or norm(str(package.get("name", ""))) != name:
                continue
            for rng in affected.get("ranges") or []:
                if rng.get("type") == "ECOSYSTEM":
                    fixes.update(str(e["fixed"]) for e in rng.get("events") or [] if e.get("fixed"))
    if not fixes:
        return None
    here = _version_key(version)
    keyed = [(key, fix) for fix in fixes if (key := _version_key(fix)) is not None]
    if here is not None and len(keyed) == len(fixes):
        later = sorted(pair for pair in keyed if pair[0] > here)
        if later:
            return later[0][1]
    return " or ".join(sorted(fixes))  # can't tell which applies: show them all


def _severity(records: list[dict]) -> str | None:
    for record in records:
        word = (record.get("database_specific") or {}).get("severity")
        if isinstance(word, str) and word:
            return word.upper()
    for record in records:
        for entry in record.get("severity") or []:
            if entry.get("score"):
                return str(entry["score"])  # a CVSS vector: OSV gives no plain word for this one
    return None


def _rank(advisory_id: str) -> tuple[int, str]:
    prefix = advisory_id.split("-", 1)[0].upper()
    return ({"GHSA": 0, "CVE": 1, "PYSEC": 2}.get(prefix, 3), advisory_id)


def _groups(records: list[dict]) -> list[list[dict]]:
    """Records that share an id or an alias describe the same flaw: put them together."""
    groups: list[tuple[set[str], list[dict]]] = []
    for record in records:
        names = {record["id"], *[str(a) for a in record.get("aliases") or []]}
        mine = [record]
        rest = []
        for other_names, other_records in groups:
            if names & other_names:
                names |= other_names
                mine = other_records + mine
            else:
                rest.append((other_names, other_records))
        groups = rest + [(names, mine)]
    return [records for _names, records in groups]


def check(lock_text: str, requirements_text: str = "", *, fetch: Fetch = http_fetch,
          allow: Iterable[str] = ()) -> Result:
    """Run the whole check. Raises LookupFailed when OSV could not be asked properly."""
    locked = read_lock(lock_text, requirements_text)
    result = Result()
    askable = []
    for pkg in locked:
        if pkg.source == "project":
            continue  # this repository itself
        if pkg.source != "pypi":
            result.not_checked.append(f"{pkg.name} {pkg.version}  not checked: it comes from {pkg.source}, not PyPI")
            continue
        askable.append(pkg)
    result.checked = len(askable)
    ids = advisory_ids(askable, fetch)

    details: dict[str, dict] = {}
    for advisory_id in sorted({i for found in ids.values() for i in found}):
        record = fetch("GET", f"{OSV_API}/v1/vulns/{advisory_id}", None)
        if not isinstance(record, dict) or not record.get("id"):
            raise LookupFailed(f"OSV's answer for {advisory_id} is not an advisory")
        details[advisory_id] = record

    allowed = {a.strip().upper(): a.strip() for a in allow if a.strip()}
    used: set[str] = set()
    for pkg in askable:
        live = [details[i] for i in ids[(pkg.name, pkg.version)] if not details[i].get("withdrawn")]
        for records in _groups(live):
            names = sorted({n for r in records for n in (r["id"], *[str(a) for a in r.get("aliases") or []])}, key=_rank)
            matched = {n.upper() for n in names} & set(allowed)
            used |= matched
            result.findings.append(Finding(
                package=pkg.name, version=pkg.version, id=names[0], aliases=names[1:],
                severity=_severity(records), fixed=_fixed_version(records, pkg.name, pkg.version),
                where=pkg.where, chain=list(pkg.chain),
                summary=next((str(r["summary"]) for r in records if r.get("summary")), ""),
                url=f"https://osv.dev/vulnerability/{names[0]}", allowed=bool(matched),
            ))
    result.findings.sort(key=lambda f: (WHERE_ORDER[f.where], f.package, f.version, f.id))
    result.unused_allow = sorted(allowed[a] for a in set(allowed) - used)
    return result


def report(result: Result) -> list[str]:
    """The plain lines the command prints."""
    lines = [f.line() for f in result.findings]
    lines += result.not_checked
    lines += [f"--allow {a} matched nothing: leave it out" for a in result.unused_allow]
    failing = sum(not f.allowed for f in result.findings)
    passed = len(result.findings) - failing
    tail = f" ({passed} allowed by name)" if passed else ""
    if result.exit_code == EXIT_INCOMPLETE:
        left_out = (f"{len(result.not_checked)} package(s) were NOT checked (they do not come from PyPI)"
                    if result.not_checked else "the lock file names no PyPI package, so nothing was checked")
        lines.append(f"Release check NOT completed, so this is not a pass: {left_out}. "
                     f"{failing} advisory finding(s) in the {result.checked} that were checked{tail}.")
    elif failing:
        lines.append(f"Release check: {failing} advisory finding(s) in {result.checked} locked packages{tail}. "
                     "Fix or review each one before tagging.")
    else:
        lines.append(f"Release check: no open advisory in {result.checked} locked packages{tail}.")
    return lines


def run(root: Path, *, allow: Iterable[str] = (), as_json: bool = False, fetch: Fetch = http_fetch,
        echo: Callable[[str], None] = print) -> int:
    """Read the files under `root`, check, print, and return the exit code (0, 1 or 2)."""
    try:
        lock_text = (root / "uv.lock").read_text(encoding="utf-8")
        requirements = root / "requirements.txt"
        requirements_text = requirements.read_text(encoding="utf-8") if requirements.is_file() else ""
        result = check(lock_text, requirements_text, fetch=fetch, allow=allow)
    except (LookupFailed, OSError, tomllib.TOMLDecodeError, KeyError, TypeError, AttributeError) as exc:
        # Anything short of a complete answer is "not checked", never "clean".
        message = f"Release check NOT completed, so this is not a pass: {type(exc).__name__}: {exc}"
        echo(json.dumps({"status": "incomplete", "error": message}, indent=2) if as_json else message)
        return EXIT_INCOMPLETE
    if as_json:
        echo(json.dumps(result.as_dict(), indent=2))
    else:
        for line in report(result):
            echo(line)
    return result.exit_code
