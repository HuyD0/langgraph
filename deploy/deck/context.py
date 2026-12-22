"""Stage the work copy's verified deck for a private container build."""

from __future__ import annotations

import argparse
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEPLOY = Path("deploy/deck")
PAGE = Path("src/drill/content/deck.html")
PACK = Path("content-packs/internal")


def stage(root: Path, output: Path) -> None:
    """Use the same allowlist and Dockerfile as the public build. Never edit the checkout."""
    if output.exists():
        raise FileExistsError(f"Choose a new directory for the private build: {output}")
    words, page = PACK / "deck/words.json", PACK / "deck/deck.html"
    for path in (Path("UPSTREAM"), PACK / "pack.yaml", words, page):
        if not (root / path).is_file():
            raise FileNotFoundError(f"Missing {path}. Build the work copy's deck first.")
    subprocess.run(
        ["node", "deck/build.mjs", "--words", str(words), "--out", str(page), "--verify"],
        cwd=root, check=True,
    )
    ignore = DEPLOY / "Dockerfile.dockerignore"
    rules = (root / ignore).read_text(encoding="utf-8").splitlines()
    files = [Path(line[1:]) for line in rules if line.startswith("!")]
    if PAGE not in files:
        raise ValueError("The container build must include the deck.")
    output.mkdir(mode=0o700, parents=True)
    try:
        for path in [DEPLOY / "Dockerfile", ignore, *files]:
            if path.is_absolute() or ".." in path.parts or path.parts[0] not in ("src", "deploy"):
                raise ValueError(f"Unexpected container input: {path}")
            source = root / (page if path == PAGE else path)
            if source.resolve() != source or not source.is_file():
                raise ValueError(f"Expected a regular file at {source}")
            (output / path).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, output / path)
    except BaseException:
        shutil.rmtree(output)
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New, private build directory, e.g. .drill/deck-build")
    args = parser.parse_args()
    try:
        stage(ROOT, args.output)
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"Private deck build stopped: {exc}\n")
