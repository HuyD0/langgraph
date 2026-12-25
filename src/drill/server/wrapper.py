"""The wrapper a page is served in: the doctype, the charset and the phone viewport line around
the page's own text.

The pages in ``src/drill/content/`` (and the built one in ``dist/``) carry no ``<html>`` or
``<head>`` of their own, because claude.ai adds them when it publishes a page. Two things here add
the same ones, so the page looks the same wherever it is opened:

- drill-server, for every page it serves (:mod:`drill.server.api`)
- the platform deck's own container image (``deploy/deck/Dockerfile``), which runs this file by
  its path, with nothing installed::

      python src/drill/server/wrapper.py src/drill/content/deck.html > index.html

So this file imports nothing but Python's standard library, and nothing from the rest of the
package (``tests/test_deck_image.py`` checks).
"""

from __future__ import annotations

import base64
import json
import sys
from collections.abc import Callable
from pathlib import Path

# claude.ai wraps the page in a skeleton like this when it publishes it; serving the same
# wrapper here keeps the page identical (phone viewport, safe areas, hidden elements).
# ``lang`` tells screen readers how to pronounce the page (WCAG 3.1.1).
PAGE_HEAD = (
    "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">"
    "<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}"
    "body{margin:0;font:14px system-ui,sans-serif;background:#fafafa}img{max-width:100%}[hidden]{display:none!important}</style>"
    "</head><body>"
)
PAGE_TAIL = "</body></html>"


def _inline(kind: str, data: bytes) -> str:
    return f"data:{kind};base64," + base64.b64encode(data).decode("ascii")


def _deck_shell(friday_url: Callable[[str, bytes], str]) -> str:
    """Keep the exported deck intact. The hosted and offline shells share the course art."""
    content = Path(__file__).resolve().parents[1] / "content"
    parts = content / "page"
    shell = Path(__file__).with_name("deck-shell.html").read_text(encoding="utf-8")
    for name in ("platform", "emblems"):
        art = base64.b64encode((parts / f"{name}.webp").read_bytes()).decode("ascii")
        shell = shell.replace(name.upper() + "_ART", art)
    for scene in (
        "rooms", "shifts", "handoff", "signal", "rail", "dispatch", "vault", "junction", "sunrise",
    ):
        source = Path(__file__).with_name("scenes") / f"{scene}.webp"
        shell = shell.replace(scene.upper() + "_SCENE", base64.b64encode(source.read_bytes()).decode("ascii"))
    # Optional mission media loads on demand on the server. Single-file exports
    # use data URLs for the same assets and work without a network.
    for scene in ("reviewer", "transfer", "viaduct", "courier", "switchboard"):
        source = Path(__file__).with_name("scenes") / f"{scene}.webp"
        shell = shell.replace(scene.upper() + "_SCENE", friday_url("image/webp", source.read_bytes()))
    voices = Path(__file__).with_name("scenes") / "friday"
    names = (
        "ask call confirm early file find fixed guess holdFinance learn live log match "
        "mistake needed okFinance opening pass restore shrink site stay wait"
    )
    clips = {key: friday_url("audio/mpeg", (voices / f"{key}.mp3").read_bytes()) for key in names.split()}
    shell = shell.replace("FRIDAY_VOICES", json.dumps(clips))
    # Each interval is in seconds on the final recording, including its pauses.
    train = voices.with_name("first-train")
    mouth = json.loads((train / "mouth.json").read_text(encoding="utf-8"))
    dialogue = {
        key: {"src": friday_url("audio/mpeg", (train / f"{key}.mp3").read_bytes()), "mouth": mouth[key]}
        for key in ("intro", "review", "held")
    }
    shell = shell.replace("FIRST_TRAIN_VOICES", json.dumps(dialogue))
    cab = Path(__file__).with_name("scenes") / "cab.mp4"
    shell = shell.replace("CAB_LOOP", base64.b64encode(cab.read_bytes()).decode("ascii"))
    shift_depth = Path(__file__).with_name("scenes") / "shift.bin"
    shell = shell.replace("SHIFT_DEPTH", base64.b64encode(shift_depth.read_bytes()).decode("ascii"))
    depths = Path(__file__).with_name("scenes") / "handoff.bin"
    shell = shell.replace("HANDOFF_DEPTH", base64.b64encode(depths.read_bytes()).decode("ascii"))
    tokens = (content / "tokens.css").read_text(encoding="utf-8")
    return shell.replace("/*COURSE_TOKENS*/", tokens)


def whole_page(page: str, *, friday_url: Callable[[str, bytes], str] = _inline) -> str:
    """The page inside its wrapper, with the ``<title>`` and font ``<link>`` lines at the top of
    ``page.html`` moved into the ``<head>`` half, where a browser and a validator expect them.

    page.html keeps those lines itself because the built file in ``dist/`` is opened on its own
    (and claude.ai reads the title from it), so only the served copy is rearranged.
    """
    head_lines, rest = [], page
    while rest.startswith(("<title>", "<link ", "<meta ")):
        line, _, rest = rest.partition("\n")
        head_lines.append(line)
    if '<canvas id="stage"' in rest and "window.__DECK_SOURCES=" in rest:
        rest = rest.replace("</style>", "</style>" + _deck_shell(friday_url), 1)
    return PAGE_HEAD.replace("</head>", "".join(head_lines) + "</head>") + rest + PAGE_TAIL


def main(argv: list[str] | None = None) -> int:
    """``python wrapper.py <page file>``: write that page, inside its wrapper, to standard output."""
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 1:
        print("usage: python wrapper.py <page file>   (the whole page goes to standard output)", file=sys.stderr)
        return 2
    with open(args[0], encoding="utf-8") as f:
        page = f.read()
    # Bytes, not text: the page is UTF-8 with "\n" line ends on every system, as drill-server sends it.
    sys.stdout.buffer.write(whole_page(page).encode("utf-8"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
