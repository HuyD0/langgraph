"""Compare a staged Daily Drill import with a fetched release, without touching either tree."""

from __future__ import annotations

import argparse
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OVERLAYS = (".github/", ".databricks/", "content-packs/internal/")
LOCAL = {"UPSTREAM", "README-internal.md"}


def git(*args: str) -> str:
    return subprocess.check_output(["git", *args], cwd=ROOT).decode("utf-8", "surrogateescape")


def core(path: str) -> bool:
    return bool(path) and path not in LOCAL and not path.startswith(OVERLAYS)


def files(records: str) -> dict[str, tuple[str, str]]:
    """Compare both executable bits and file contents. The Git index uses app-relative names."""
    result = {}
    for record in records.split("\0"):
        if record:
            meta, path = record.split("\t", 1)
            if core(path):
                mode, kind, value = meta.split()
                if kind == "blob":
                    result[path] = mode, value
                elif value == "0":
                    result[path] = mode, kind
                else:
                    raise ValueError(f"Unmerged or unsupported entry: {path}")
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tag", help="Full release, e.g. v0.105")
    tag = parser.parse_args().tag
    if not re.fullmatch(r"v0\.\d+", tag):
        parser.error("Expected a full release tag v0.N")
    ref = f"refs/tags/{tag}^{{commit}}"
    try:
        commit = git("rev-parse", "--verify", ref).strip()
        expected = files(git("ls-tree", "-rz", "--full-tree", commit))
        staged = files(git("ls-files", "--stage", "-z"))
        dirty = git("diff", "--relative", "--name-only", "-z", "--", ".")
        extra = git("ls-files", "--others", "--exclude-standard", "-z")
    except (ValueError, subprocess.CalledProcessError) as exc:
        raise SystemExit(f"Check the fetched tag and resolve conflicts first. {exc}") from exc
    if "src/drill/content/page.html" not in expected:
        parser.error("The tag does not contain a Daily Drill release at its root")
    changes = {path: "unstaged" for path in (dirty + extra).split("\0") if core(path)}
    for path in expected.keys() | staged.keys():
        if expected.get(path) != staged.get(path):
            changes[path] = "missing" if path not in staged else "extra" if path not in expected else "changed"
    if "UPSTREAM" in git("ls-files", "-z", "--", "UPSTREAM").split("\0"):
        if git("show", ":./UPSTREAM").strip() != commit or "UPSTREAM" in dirty.split("\0"):
            changes["UPSTREAM"] = "wrong release"
    for path in sorted(changes):
        print(f"{changes[path]}: {path}")
    print(f"{tag} ({commit[:12]}): {len(expected)} core files, {len(changes)} differences")
    return int(bool(changes))


if __name__ == "__main__":
    raise SystemExit(main())
