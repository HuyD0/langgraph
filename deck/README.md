# The platform deck

A self-contained 3D deck, "The platform, one ticket at a time", served by the app at
`/deck.html`. This folder is its source. It is a copy: the deck is authored elsewhere and copied
here by an export script, so change it there, not here.

## Build

Node 18 or newer, no packages, no network. Never on the app (`deck/**` is not synced).

    node deck/build.mjs              # writes src/drill/content/deck.html (commit it)
    node deck/build.mjs --verify     # builds in memory; exit 1 if the committed page differs
    node deck/build.mjs --lint       # only the checks on the scenes

The build checks every scene and every file or output it shows, then checks the page for
anything that looks real (Daily Drill's scrub shapes over the whole page, the deck's own rules
over what a viewer reads, and your denylist when there is one). Two builds are byte-identical.

## Words

`words.json` holds the words a viewer reads for the branch, the environment's folder, the four
repos (a short title and the GitHub name), the three stacks, and `drill.link` (the "Practise in Daily Drill"
row of Practice and of the final card's Keep practising, shown only where `./api/health` answers with
`"deck": true`; `./#track-platform` here, the platform track's room). In the sources a word is a token,
`__DECK_BRANCH__`. Another set of words is a file with some of the same keys:

    node deck/build.mjs --words <file> --out <page.html>

An unknown key, a value of the wrong shape (a title is 16 characters or fewer) or a token left
over stops the build. With `--words` the denylist is not used: an overlay is where real names go.

## Thumbnails

`thumbs/` holds the pictures on the cards of "Review a chapter" (a row of Practice and of the final
card). They are made where the deck is authored and show the
default words; a scene whose steps change loses its picture until they are made again (a note,
not an error).

## Rebuilding the renderer

The authoring checkout uses Three.js 0.187.0 and esbuild 0.28.2. The generator
in `tools/vendor-three.mjs` applies source checks before bundling and preserves
the license. Only a renderer update needs those packages. Regular builds read
the pinned file offline. The guide embeds the marked drawing sections from
`horizon.js` and leaves course interactions and saved progress in the app.

## CodeQL

`vendor/` (three.js, pinned in `vendor/three.version`), `example/` and `content/` (files the
deck shows) and the built page are left out of the scan; `src/` and `build.mjs` are scanned.
