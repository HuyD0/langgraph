"""Which platform deck file is used: one rule for the server and for the page's build.

The deck is built by deck/build.mjs (deck/README.md) and committed as ``deck.html`` beside this file.
A work copy's overlay may hold its own, with its own words, at ``<pack folder>/deck/deck.html``
(docs/PORTING.md). This module imports nothing from the build or the server, so both can use it.
"""

from __future__ import annotations

import logging
from collections.abc import Iterable
from pathlib import Path

log = logging.getLogger("drill.server")

DECK_FILE = Path(__file__).resolve().parent / "deck.html"


def read_deck(folders: Iterable[Path] = (), committed: Path | None = None) -> str | None:
    """The first usable deck file, a pack's own first, or ``None``.

    ``folders`` are the content pack folders to look in first: the server names the ones in
    ``DRILL_CONTENT_PACKS``, the page's build names its ``--pack`` folders and nothing from the
    environment. ``committed`` is the file to fall back on (:data:`DECK_FILE` when left out). A file
    that can't be read or is empty is skipped with one log line."""
    last = DECK_FILE if committed is None else committed
    for path in [Path(d) / "deck" / "deck.html" for d in folders] + [last]:
        try:
            if not path.is_file():
                continue
            text = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError) as e:  # is_file() raises too when a parent can't be searched
            log.warning("the platform deck at %s can't be read (%s); skipping it", path, e)
            continue
        if not text.strip():
            log.warning("the platform deck at %s is empty; skipping it", path)
            continue
        return text
    log.info("no usable platform deck (looked for %s); serving none", last)
    return None
