# Putting Daily Drill in a work workspace

How to run Daily Drill in an Azure Databricks workspace for a team: the app, everyone's
progress in Lakebase, and a dashboard for managers. Nothing in the code changes; only settings,
which stay in a git-ignored file because this repository is public, and the real lessons, which
live in an overlay folder of the work copy ("Keeping the work copy in step", below).

## The quick way

From a clone of this repository, on a Mac, Windows (PowerShell or Windows Terminal) or Linux:

```bash
make setup        # or, without make: uv run drill cloud port --ask --target work
```

It checks the tools (git, uv, the Databricks CLI v1.20+, with the install command for your
system if one is missing), signs you in, asks four questions, shows the plan and asks before
changing anything. Answers can come from `DRILL_TARGET`, `DRILL_PROFILE`, `DRILL_HOST`,
`DRILL_CATALOG`, `DRILL_MODEL`, `DRILL_MANAGERS` and `DRILL_LEARNERS` instead. Run it again any
time; it only fills gaps. (`DRILL_HOST` here is the workspace's address. The local server reads
the same name as the address it listens on, so a `DRILL_HOST=0.0.0.0` line kept in `.env` for a
phone has to come out first.) The same thing by hand:

```bash
databricks auth login --host https://adb-<id>.azuredatabricks.net --profile work
uv run drill cloud port --target work --catalog <team catalog> --model <catalog.schema.service>
uv run drill cloud port --target work --catalog <team catalog> --model <catalog.schema.service> \
  --apply --managers <managers group> --learner <email>
```

## Before you start

| You need | Why |
|---|---|
| **Python 3.11–3.13** (3.12 in CI) | The locked app dependencies need Python 3.11 or newer. Rebuild an older virtual environment or base image before importing. |
| **Databricks Apps** and **serverless** on in the workspace | The app, and the warehouse the dashboard reads through |
| **Lakebase** (Autoscaling) in the workspace's region | Everyone's progress, study lists and activity |
| A **governed model service** in Unity Gateway, `catalog.schema.service` | The tutor's model, with the gateway's limits and usage reports |
| A **catalog** your team owns | Traces and prompts go in schemas inside it |
| **Network**: the app can reach PyPI (or a mirror via `PIP_INDEX_URL`); with Private Link, a private DNS zone for `*.azure.databricksapps.com` | The app installs its packages when it deploys |
| Rights to create schemas, a SQL warehouse, a Lakebase project and a catalog, and to grant on them | The script creates and grants these; `drill cloud port` says which are missing |

## What gets created

| Thing | Name | Notes |
|---|---|---|
| Schema for traces | `<catalog>.drill_traces` | MLflow keeps the app's traces here, so a storage firewall doesn't block them |
| Schema for prompts | `<catalog>.daily_drill` | Prompt versions, scorers and review cases |
| SQL warehouse | `daily-drill` | 2X-Small serverless, stops after 5 idle minutes |
| Lakebase project | `daily-drill` | Sleeps after 5 idle minutes |
| Experiment | `/Shared/daily-drill` (or `--experiment`) | Traces kept in `<catalog>.drill_traces` |
| App | `daily-drill` | Stops itself after 30 idle minutes |
| Catalog over Lakebase | `daily_drill_lakebase` | Read-only, for the dashboard |
| Dashboard | "Daily Drill: learners" | In your workspace folder, shared with the managers group |

## Who sees what

- **Learners** (`--learner`, or later `uv run drill cloud share <email>`) can use the app, and
  only ever see their own progress, study list and questions.
- **Managers** (`--managers <group>`) can use the app and read the dashboard: every learner's
  progress, where they're stuck, their study list, their questions and a weekly note.
- Tell learners up front that their manager can see this.

**Honoured guests.** A deployment can name a few people the hero greets specially
([CONTENT_PACKS.md](CONTENT_PACKS.md), "Honoured guests"). The list is a `guests` key in the
deployment's own private pack (`content-packs/internal/pack.yaml`), and nothing else changes: no
setting, no table, no grant. Only the named person sees their greeting; managers and other
learners do not, and nothing about it reaches the dashboard or the reports.

## What it costs

The app bills about 0.5 DBU an hour while it runs and stops itself after 30 idle minutes
(`DRILL_IDLE_STOP_MINUTES` in `app.yaml`; raise it if people study all day, to avoid cold
starts). The model is pay per token through the gateway; the app caps the tutor at 500,000 tokens a
day shared by everyone (`DRILL_HOSTED_DAILY_TOKENS`, about 330 questions), and the managers' weekly
notes at 150,000 on their own (`DRILL_NOTES_DAILY_TOKENS`). Lakebase
and the warehouse sleep when idle.

## When something is blocked

`drill cloud port` marks each blocked line with what to do. The usual ones:

| Blocked | Do this |
|---|---|
| signed in with profile 'work' | `databricks auth login --host https://adb-<id>.azuredatabricks.net --profile work` |
| Databricks Apps enabled / Lakebase available | Turn the feature on for the workspace, or use one that has it |
| model service | Create it in Unity Gateway, or pass `--model` with one that exists |
| catalog | Create the catalog, or pass `--catalog` with one you own |
| a grant after deploy | `uv run drill cloud check --target work --fix`, or grant what it lists |
| the deploy fails installing packages | Network: let apps reach PyPI, or set `PIP_INDEX_URL` as an app secret |

`uv run drill cloud check --target work` lists every permission the app needs and whether it
has it, at any time.

## Day to day

```bash
uv run drill cloud status --target work      # running or not, and its address
uv run drill cloud start  --target work      # after it stopped itself
uv run drill cloud deploy --target work      # after merging changes to the app
uv run drill cloud share <email> --target work
```

## Writing changes that port well

This part is for changes made **here**, in the public repository. The setup below is one way to
run a downstream copy. A downstream may merge whole releases, pick single commits, or adapt a
change to its own code, and this repository is not the source of truth for what it keeps
privately. So write each change so that it still makes sense when taken on its own.

**Which parts change how often.** This is a *proposal*, read from how the repository is built
today; nothing promises any of it yet.

| Kind | Paths | Why |
|---|---|---|
| Surfaces others rely on: change with care and say so | Lesson `id`s in `src/drill/content/modules/` and packs (progress is saved under them; pack lessons name core ids in `prerequisites`); the pack format and `content-packs/PUBLIC` ([CONTENT_PACKS.md](CONTENT_PACKS.md)); `/api/*` routes and MCP tools ([SERVER.md](SERVER.md)); the sign-in plug point ([below](#sign-in-from-your-own-identity-provider)); `drill` commands and flags; variables in `app.yaml` and `databricks.yml`; `tests/test_scrub.py` and its denylist settings; `templates/enterprise/overlay.yml`; `scripts/hooks/pre-push` | A downstream copy, a deployed app or a learner's saved progress depends on the name or shape |
| Generated: regenerate, never hand-edit | `dist/` and `docs/tutor/CURRICULUM_MAP.md` (both git-ignored), `requirements.txt` (`uv run drill cloud requirements`, from `uv.lock`), `docs/screens/` (`node scripts/screenshots.mjs`), `src/drill/content/prepared/` (`uv run drill tutor prepare`, which calls a paid model) | A downstream copy can regenerate them instead of merging them |
| Examples and learning material | `notebooks/`, `docs/course/`, `docs/proposals/`, `docs/research/` | Each can be taken or skipped independently |
| Implementation details: expected to change often | `src/drill/content/page.html`, `page/`, `tokens.css`, lesson wording, server internals behind the routes | Change freely, as long as the surfaces above keep working |

**Conventions** (the short list is in [AGENTS.md](../AGENTS.md), "Changes that port well"):

- One topic per pull request and per commit. Keep refactors, renames and reformatting out of
  behaviour changes, in pull requests of their own.
- A behaviour change comes with a test that shows it; generated files are regenerated in the same
  pull request.
- The pull request description says which areas it touches (the table in AGENTS.md) and has a
  **Compatibility** line: "none", or what breaks for someone who relied on a surface above and
  how to move over. To rename a pack lesson's id, keep the old one in `aliases`
  ([CONTENT_PACKS.md](CONTENT_PACKS.md)).
- Nothing about a downstream copy goes into this repository: no names, addresses, paths, branch
  names or code. The scrub (below) catches some of it, not all of it.

**Checks that exist today:**

| Where | What runs |
|---|---|
| Before each commit | `make check` (`uv run drill dev check`): builds the page, writes the tutor map, runs `pytest -q -m "not slow"` (includes the scrub) |
| Before each push, once set up | `scripts/hooks/pre-push` (`git config core.hooksPath scripts/hooks`): `uv run pytest -q tests/test_scrub.py` |
| CI, `.github/workflows/test.yml` (every push and pull request, and weekly) | `uv sync --dev`, then the full `uv run pytest -q` (with the `slow` notebook tests) on Python 3.12 with no cloud credentials; `make check` on Windows; a job that fails if a `notebooks/m*.ipynb` has no `NotImplementedError` left |
| CI, `.github/workflows/codeql.yml` | CodeQL `security-and-quality` on Python, JavaScript and the workflows, pull requests to `main` and weekly |
| CI, `.github/workflows/deck-image.yml` (only when the deck's page, its wrapper `src/drill/server/wrapper.py` or `deploy/deck/` changes) | Builds the deck's container image and reads the page back from it (`deploy/deck/check.sh`); from `main` in the public repository it also publishes the image to ghcr.io. A work copy never publishes |
| CI, `.github/workflows/app-image.yml` (only when something in the image or `deploy/app/` changes) | Builds the course's container image and tries it with its Kubernetes files in a throwaway cluster (`deploy/app/check.sh`). It never publishes |
| CI, `.github/workflows/infra.yml` (only when `infra/` changes) | Checks the Terraform for the deck's public website and runs its tests, offline. It never signs in to a cloud |
| Before a release is tagged, by hand | `make release` (`uv run drill dev release-check`): every package pinned in `uv.lock` against known security advisories (below) |
| CI, `.github/workflows/release-check.yml` (only when a `v0.*` tag is pushed, or started by hand from the Actions tab) | The same release check. Never on a pull request or a push to a branch |
| GitHub settings | Secret scanning, push protection and Dependabot alerts are on |
| Dependabot, `.github/dependabot.yml` | Monthly update pull requests: Python (uv) minor and patch grouped, majors one each; GitHub Actions grouped; the base images of the course's and the deck's container images, one group each; the Terraform providers of the deck's website grouped |

**Releases are tags.** Each time `main` is published to the claude.ai page as version N, that commit
is tagged `v0.N`, so a tag is a build someone has looked at. `git tag` lists them; the work copy merges
tags, never `main`.

**Before tagging, run the release check:** `make release` (`uv run drill dev release-check`). A
downstream copy may have its own dependency review, which stops a release that pins a package
with a known security advisory. This finds that here first. It reads `uv.lock`, sends each
package's name and version (nothing else) to the public [OSV database](https://osv.dev), and
prints one line for each advisory:

```text
pillow 13.0.0  GHSA-rr9w-vmjp-9cg9 (also CVE-2026-137940)  severity MODERATE  no fixed version yet  development only: dev group -> mlflow -> matplotlib -> pillow
```

- **Where it is installed** is the part to read first. `deployed app` means the package is in
  `requirements.txt`, so the running app has it. `project dependency` and `optional extra` mean
  the project asks for it but the deployed app does not install it. `development only` means it
  arrives only with the development group (tests, notebooks, the local MLflow), and the chain
  shows what brings it in.
- **It ends with 0, 1 or 2:** 0 when nothing was found, 1 when something was, 2 when the check
  could not be completed (no network, an answer that made no sense). A 2 is not a pass: run it again.
  It also ends with 2 when a package was left out: only packages from PyPI itself (`pypi.org`) are
  asked about, so one from a git source or from another package index is printed as `not checked`
  and its name is not sent anywhere. A lock file with no PyPI package in it ends with 2 as well.
- **A finding with a fixed version:** update the package in its own pull request
  (`uv lock --upgrade-package <name>`, then `uv run drill cloud requirements`, then `make check`),
  merge it, and run the release check again.
- **A finding with no fixed version yet, or one you have read and accept for this release:** pass
  it by name with `uv run drill dev release-check --allow GHSA-xxxx-xxxx-xxxx` (repeat `--allow`
  for more than one). It is still printed, marked `ALLOWED`. There is no saved list of allowed
  advisories on purpose: each release names them again, and the release notes should say which
  and why. `--json` prints the findings in a form to paste into a request.
- **It runs only at release time.** It is not part of `make check`, the tests or any pull
  request, because a new advisory is published on its own day and would turn an unrelated change
  red. `.github/workflows/release-check.yml` can be started by hand from the Actions tab before
  tagging; type the advisories you pass by name into its `allow` box, separated by spaces. That
  run is the record that the release was checked, and it shows what was allowed.
- **The same workflow runs again when a `v0.*` tag is pushed, and that run may be red.** A pushed
  tag cannot carry the `allow` list, so the run on the tag reports everything open on that day and
  fails whenever any advisory is open, even one you allowed. Read it as a report, not as a verdict
  on the release. The tag already exists by then, so it stops nothing.

The release check reads only the root `uv.lock` and `requirements.txt`. Check the training
lab's separate lockfile, the deck's container image and the iPhone app independently.
Dependabot monitors supported dependencies between releases.

**Not automated, on purpose.** A sync script, a path manifest or a workflow that labels pull
requests by surface would need to know which paths each downstream actually takes, how it
records the commit it last took, and which checks it runs. Those are not in this repository.
The table above is a starting point for a manifest, once it has been agreed.

## Keeping the work copy in step

The work copy is a **downstream** of this public repository, not a hand-made copy: it has the
public repository as a git remote named `upstream`, and it takes changes by merging, never by
retyping them. Everything work-specific lives in a few **overlay** paths that this repository
never creates, so a merge is fast and conflict-free:

| In the work copy | Holds |
|---|---|
| `content-packs/internal/` | The real lessons: a copy of `content-packs/iac-applied/` with the same lesson ids, filled in ([CONTENT_PACKS.md](CONTENT_PACKS.md)). "How this works at our company for lesson X" is a pack lesson there with `prerequisites: [<core lesson id>]`, never an edit to the core module |
| `.databricks/bundle/work/variable-overrides.json` | Real workspace names and ids (git-ignored, as here) |
| `.github/workflows/overlay.yml` | The guard below, copied from [`templates/enterprise/overlay.yml`](../templates/enterprise/overlay.yml) |
| `UPSTREAM` | One line: the public commit the work copy was last merged with |
| `README-internal.md` | Anything a colleague needs that cannot be said here |

**Set it up once** on the work laptop. Choose the reviewed full release tag `v0.N` and replace
the example version below. It pins both the app and the platform deck to one commit. A
`deck-vN` tag records a deck publication. An iOS build number and a container image tag also
have their own numbering. None of these establishes a full release.

```bash
git clone --branch v0.84 https://github.com/HuyD0/langgraph.git daily-drill && cd daily-drill
git switch -c main
git remote rename origin upstream                 # this repository is "upstream" from here on
git remote add origin <the work repository's address>
git rev-parse HEAD > UPSTREAM                     # the public commit this copy is built on
cp templates/enterprise/overlay.yml .github/workflows/overlay.yml
cp -R content-packs/iac-applied content-packs/internal
git add UPSTREAM .github/workflows/overlay.yml content-packs/internal
git commit -m "Daily Drill: downstream of the public repository at v0.84"
git push -u origin main
```

Only copy those slots on a first import. Keep an existing internal pack intact on later syncs.
Then fill `content-packs/internal/` ([CONTENT_PACKS.md](CONTENT_PACKS.md)) and run the quick
way above. The public test suite runs unchanged in the work copy: the `UPSTREAM` file switches the
few two-copy tests (`tests/test_porting.py`, `tests/test_packs.py`, `tests/test_scrub.py`) to the
work copy's expectations, so a sync pull request there is green when nothing is wrong. `app.yaml` already points `DRILL_CONTENT_PACKS` at that folder, so nothing the public
repository owns is edited at work.

**If the app lives inside another repository**, keep the parent repository's automation.
GitHub only runs workflows from the repository root. Leave the app's entire `.github/`
directory out of a nested import. In that layout only the public workflow and Dependabot
checks are inapplicable. The container, wrapper, base image pins, content and security
tests still run. A standalone checkout still checks its automation. Run checks from
the folder with the app's `pyproject.toml`, using its environment. Pytest puts that
folder's `src` first so a previous install cannot supply an older lesson list. If a
lesson appears missing, check both its file and its entry in
`src/drill/content/modules/__init__.py` against the same release.

**Check a staged import** with `python scripts/check_import.py v0.N` from the app folder.
Fetch the public tag into the local repository first and stage the imported files by path,
including deletions. The check reads the index, lists missing, changed, extra and unstaged
files, and compares the staged `UPSTREAM` marker if tracked. It leaves files untouched.
It ignores the internal pack, local configuration, internal README and repository automation.
Keep the page and its parts, tokens, module order, lesson files, tests and screenshot
gallery together from the same tag. Resolve differences before running `make check`.
Do not copy individual snippets across releases to satisfy a failing test.

**For a nested app with a clean, previously tagged copy**, apply the difference between
two fetched releases from the parent repository root. This carries deletions, binary art
and executable bits. Substitute your folder and the two tags. Keep the patch outside the
repository. Stop on any failed command, especially if local edits prevent the patch applying.

```bash
git diff --binary --output=../drill.patch OLD_TAG NEW_TAG -- . ':!.github' ':!.databricks' ':!content-packs/internal' ':!UPSTREAM' ':!README-internal.md'
git apply --check --index --directory=apps/course ../drill.patch
git apply --index --directory=apps/course ../drill.patch
cd apps/course
git rev-parse "NEW_TAG^{commit}" > UPSTREAM
git add -- UPSTREAM
python scripts/check_import.py NEW_TAG
uv sync --locked --python 3.12
uv run --locked drill dev check
```

Rebuild an internal deck with the commands below if the overlay supplies its own words.
Keep the same folder in deployment. The app and the standalone deck share the page wrapper.
An old interview practice file should disappear with the patch. Existing lesson IDs and
saved progress stay in place. The optional classic link in a lesson response is now null.

**Check the deployable files.** Run `uv run drill cloud requirements --check` first. It compares
`requirements.txt` with `uv.lock` line for line, changes nothing, and fails with the differing
lines if a merge left the two out of step (`uv run drill cloud requirements` rewrites the file).
Install the server from `requirements.txt` or use
`uv sync --locked --no-dev --extra lakebase` in the runtime image. This keeps the MLflow
tracking client and retrieval dependencies. Use the development group for the tests and
notebooks. Neither install has the full `mlflow` package: the MLflow UI and server run apart from the
project with `uv run drill tracing ui` (the README's "On MLflow" says how), and `tests/test_dependencies.py`
fails if the full package or Pillow comes back into the default install. Scan the lockfiles
as well as the installed image. The root `uv.lock` also includes development tools.
The training lab in `notebooks/learning/coach_retrieval/` has its own `uv.lock` with
full MLflow, Matplotlib and Pillow. The app and a root `uv sync` leave that environment out.
For JavaScript CodeQL, include the page parts and the assembled script. From the app folder,
run the following in a disposable scan copy before creating the database.

```bash
PYTHONPATH=src python3 -S -c 'from drill.content.build import page_source; print(page_source())' > codeql-page.html
```

Run the Python and JavaScript security-and-quality suites with the parent repository's
policy. Check the public and overlay builds at the deployment prefix, including `/`,
`/api/health` and `/deck.html`. For the [standalone deck](../deploy/deck/README.md),
scan the final image after its Alpine updates. Keep scanning and deployment credentials
in the parent environment.

**Bring in a new release** whenever one is tagged here. Do it on a branch and open a pull
request with the label `upstream-sync`: the guard in `overlay.yml` fails any other pull request
that touches a path outside the overlay.

```bash
git fetch upstream --tags
# Ask the public remote for full releases in numeric order. Ignore any local preview tags.
release=$(git ls-remote --refs --tags --sort=-v:refname upstream 'v0.*' |
  awk -F/ '$NF ~ /^v0[.][0-9]+$/ { print $NF; exit }')
git show --no-patch "refs/tags/$release"
```

Check the printed tag and commit. Stop if the lookup failed or this release is already
recorded in `UPSTREAM`. Start from the up-to-date work branch with a clean checkout.
Run each command in the same shell. Resolve any merge conflicts before updating `UPSTREAM`.

```bash
git switch -c "upstream-sync-$release"
git merge --no-ff --no-commit "refs/tags/$release"
git rev-parse --verify "refs/tags/$release^{commit}" > UPSTREAM
# If the work copy has its own deck, refresh only its generated page.
if test -f content-packs/internal/deck/words.json; then
  folder=content-packs/internal/deck
  node deck/build.mjs --words "$folder/words.json" --out "$folder/deck.html" &&
    node deck/build.mjs --words "$folder/words.json" --out "$folder/deck.html" --verify &&
    git add -- "$folder/deck.html"
fi
make check
```

After the checks pass, commit the merge and open the labelled pull request.

```bash
git add -- UPSTREAM
git commit -m "Merge daily-drill $release"
git push -u origin "upstream-sync-$release"
```

Use `^{commit}` so that an annotated tag records the commit ID in `UPSTREAM`.
`git diff $(cat UPSTREAM) -- . ':!content-packs/internal'
':!.github' ':!UPSTREAM' ':!README-internal.md'` shows what changed at work against the public
build, and should print nothing.

**The platform deck with the work copy's words.** The deck (`/deck.html`, built from `deck/`) shows
a branch, an environment's folder, four repos and three stacks with public defaults
(`deck/words.json`). The work copy keeps its own words beside its lessons, in
`content-packs/internal/deck/words.json` (the same keys, short values, no hosts, ids, people or
email), and builds its own page there with Node 18 or newer (no packages, no network):

```bash
node deck/build.mjs --words content-packs/internal/deck/words.json --out content-packs/internal/deck/deck.html
node deck/build.mjs --words content-packs/internal/deck/words.json --out content-packs/internal/deck/deck.html --verify
git add content-packs/internal/deck/words.json content-packs/internal/deck/deck.html
```

The server serves that page instead of the public one; if it is missing, empty or can't be read, it
logs one line and serves the public one. The build writes only into a pack folder that has its
`pack.yaml` (a folder without one would stop the app at start-up). An unknown key, a value of the wrong shape or
a word token left over stops the build: fix the words, never the checks. After a merge that changes
`deck/` or `src/drill/content/page/horizon.*`, build it again (`tests/test_deck.py` fails on a stale
one). Never edit `deck/` itself at work. Removing `content-packs/internal/deck/` goes back to the
public deck. Any other deck (`/decks/<name>.html`) works the same way: the work copy's build of it
goes in `content-packs/internal/decks/<name>/deck.html` and is served instead of the public
`src/drill/content/decks/<name>.html`.

For a separately hosted copy with those same words, use the
[private build context](../deploy/deck/README.md#private-build-from-a-work-copy).
Check the full app at `/`, the deck at `/deck.html` and the standalone deck at `/` before promotion.
Verify the internal words appear on both decks. A working page alone can hide a fallback to the public deck.

## Sign-in from your own identity provider

By default the server learns who is asking from a header that a login proxy in front of it sets
(`x-forwarded-email`; a Databricks App does this by itself). That needs no code, and it stays the
simplest choice wherever a login proxy fits.

Some deployments sign people in another way: the page gets a signed **token** (a short text the
identity provider gives a signed-in person, which the server can check) from an identity provider,
for example an OpenID Connect one, and sends it with every request. For that there is one plug
point with three parts. None of them needs an edit to `src/`, and this repository holds no code
for any particular provider.

| Part | Where it lives downstream | What names it |
|---|---|---|
| The check on the server | a small Python package of your own, installed beside the app | `DRILL_IDENTITY=package.module:function` in the deployment's settings |
| The settings the page needs | an `auth` dict on that function | `/api/health` passes it on as `auth` |
| The sign-in helper in the page | one `.js` file in your content pack | `sign_in_script:` in the pack's `pack.yaml` |

**1. The check on the server.** `drill/server/identity.py` is the only place that decides who is
asking; every route goes through it. `DRILL_IDENTITY` swaps its rule for a function of yours:

```python
# my_signin/provider.py: the whole contract, with a made-up token check
from drill.server.identity import Identity, SignedOut

def who(request):
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None                       # nobody: the personal routes answer 401
    claims = check_signature(token)       # yours: with keys you already hold, no network call
    if claims is None:
        raise SignedOut()                 # expired or not ours: also 401
    return Identity(key=claims["email"], name=claims.get("name", ""))  # or just the email as text

who.auth = {"audience": "your-app-id", "authority": "https://login.example"}  # public values for the page's helper
```

- Return **the same email the header gave before** (any case; the server trims and lowercases it).
  Progress, the study list, the leaderboard row and the managers' reports are all saved under that
  text, so a different one (a user id, another address) starts everyone from empty.
- Take the key from a part of the token **the identity provider vouches for** (a verified email),
  never from a name people choose for themselves: whoever can choose that text can choose to be
  someone else.
- `None`, empty text or `SignedOut` means nobody. Any other error also counts as nobody, never as a
  pass, and only the error's type is logged.
- Three answers count as nobody whatever the function meant: the name of the app's own account
  (`local`, or the value of `DRILL_OWNER`), which holds the shared answer cache and the team's daily
  count; a key longer than 320 characters; and one with a line break or another control character.
  So do not set `DRILL_OWNER` to a learner's email on a server with a provider.
- Write it as a plain `def`. An `async def` stops the server when it starts: the server would never
  wait for its answer.
- It runs once per request, sometimes on the server's event loop: keep it quick, and fetch signing
  keys in the background or at start, not while a request waits.
- With `DRILL_IDENTITY` set the server counts as behind a login: the identity header is not read
  at all, per-person tutor limits are on, and the MCP door at `/mcp` is left out. A value that is
  not `package.module:function`, cannot be imported or is not a function **stops the server when it
  starts**; it never falls back to the header or to "everyone is the owner". The server keeps to
  the setting it started with: if `DRILL_IDENTITY` changes or disappears while it runs, every
  request counts as nobody until the setting is put back or the server restarts.
- `/api/health` and the pages themselves answer without a token (the page must load and read
  `/api/health` before anyone can sign in). Health shows nothing personal to a request that names
  nobody: `owner` is null and `user` is `local`.

**2. The settings.** If the function carries an `auth` dict, `/api/health` gains
`"auth": {"kind": "token", "settings": {...}}`. Its presence tells the page "send a token"; the
settings go to your helper untouched, so the page never knows which provider is behind them.
`/api/health` answers anyone: **public values only**, never a client secret. A provider with no
`auth` (say, one that reads a header your own gateway sets) adds nothing to health and needs no helper.

**3. The helper in the page.** Every request the page makes goes through one function, `apiFetch`
in `src/drill/content/page/backends.js`. When health has `auth` and the page carries a helper at
`globalThis.drillAuth`, `apiFetch` waits for the helper's token, sends it as
`Authorization: Bearer <token>`, and on a 401 asks the helper to sign in once and sends the request
once more. Two limits protect the token and the identity provider:

- `apiFetch` only takes a path under `api/` beside the page. A whole address, a path from the top of
  the site or one with `..` in it is refused, so the token never goes anywhere but this server's API.
- A sign-in that did not help is not started again for 15 seconds. A helper that signs in by sending
  the browser to the identity provider and back loads the page again; if the server still refuses
  the token it returns with, signing in on every load would go round for ever. The page keeps the
  time it last started a sign-in (a number, in the tab's `sessionStorage`, key `drill-signin`) and
  forgets it once a sign-in has worked: the server names the person when the page starts, or accepts
  a request sent again after signing in. Until then the learner reads "You're not signed in".
- A page that starts with nobody signed in (the sign-in was closed, or did not help) stays signed out
  until it is reloaded. The page saves progress under the id the server gave when it started, so a
  sign-in later on would save that person's work under the wrong name.
- After a sign-in part-way through a visit (a token ran out and a request was refused), the page asks
  `api/health` who is signed in now, before it sends the refused request again. If it is the same
  person, the request goes out with the new token. If it is someone else, as on a shared computer,
  nothing is sent again and the page stays signed out until it is reloaded: it still holds the first
  person's progress, which must not be saved into the second person's rows.

The helper is three functions:

```js
// content-packs/internal/signin/helper.js
globalThis.drillAuth = {
  start: async settings => { /* optional: called once with health's auth.settings */ },
  token: async () => "...",   // the current token, or null; refresh it here when it is about to expire
  signIn: async () => { /* sign the person in: resolve when done, or send the browser to the login page */ },
};
```

```yaml
# content-packs/internal/pack.yaml
sign_in_script: signin/helper.js
```

The server pastes that file into the pages it sends (`/`, `/blueprint.html` and `/deck.html`), in a `<script>`
block of its own before the page's script. Rules for the file: it stays inside the pack folder,
ends in `.js`, and may not contain `</script` or `<!--`; only one loaded pack may carry one.
`drill build-page` never includes it, with or without `--pack`, so a page built for publishing
cannot carry a sign-in script. The blueprint page and the platform deck do not use `apiFetch`: they send the helper's
token with each action they record and never start a sign-in themselves, so when `token()` gives none
there, that visit is not recorded and nothing else changes. A pack's own `deck/deck.html` has the place for
the helper, and the thumbs, only once it is built again from this version's `deck/`; an older one
opens as before and records nothing. It runs with the page's full rights for every learner, so review a
change to it as you would a change to the server. Keep tokens in memory: never in the address, in
`localStorage` or in the console. If the provider returns to the page with an answer in the
address, take it from the query string and clean the address afterwards; the page reads the `#`
part itself to open a lesson. The server sends `frame-ancestors 'none'`, so a silent renewal that
loads the app's own address in a hidden frame will not work; use a redirect or a refresh token.

**Under a path prefix.** The pages name everything by relative paths (`api/health`, `art/...`,
`deck.html`), so the app works at `/` or at `/drill/` with **no setting**: there is no base path to
keep in step with the proxy. Two rules for the proxy in front: strip the prefix before passing the
request on, and send `/drill` (no last slash) on to `/drill/`, because a relative path is worked
out from the last slash of the address.

**What the public tests hold still for you.** `tests/test_identity.py` runs a fake provider
(`tests/fake_signin.py`) through `DRILL_IDENTITY`, a fake helper through `apiFetch`, and the whole
app under `/drill`; `tests/test_packs.py` covers the pack's script. A change here that would break
your sign-in fails there first.

**Compatibility:** none for existing deployments. With `DRILL_IDENTITY` unset, the header rule,
every saved key, the 401 answer and `/api/health` are as they were. New surfaces, all optional:
the `DRILL_IDENTITY` setting and its provider contract (`drill.server.identity`), the `auth` key in
`/api/health`, `globalThis.drillAuth` and `apiFetch` in the page, and `sign_in_script` in
`pack.yaml`. One change of form: the pages now call `api/...` relative to their own address instead
of `/api/...`; at the top of a site that is the same address.

## Found something while at work

A bug, a wrong fact, better wording: the fix goes to the public repository **first** and flows
down with the next merge. It is never retyped into the public copy from internal text, and never
fixed only at work. Security findings are the same: CodeQL and dependency alerts in the work
repository show up on code it did not write, so they are fixed here and flow down. A package
with a security advisory is the same: it is updated here first, the release check above
(`make release`) is run again, and the fix flows down with the next release.

1. Write it down as a note with no internal names: what, where, how to see it.
2. In the public clone, make the change, run `make check` (it runs the
   scrub), open a pull request; the owner merges and tags a release.
3. In the work copy, bring in that release as above.

If it must ship at work before that (a broken lesson learners are on today), make the change in
the work copy on a branch named `to-upstream/<topic>` (the `upstream/` prefix is taken by the
remote's branches), label its pull request `upstream-sync` so the guard lets it through, and port
it here the same week. The next merge from upstream then brings the same change back and git
merges it cleanly; if it conflicts, take upstream's version.

## Copilot and two copies

- The public clone lives on your own computer, the work copy on the work laptop, and **never both in one
  editor window** or one Copilot workspace: Copilot takes open files as context and will carry
  internal strings into public edits.
- In the work repository, configure Copilot content exclusion (repository settings, Copilot) for
  `.env`, `.databricks/**` and `content-packs/internal/assets/**`, so keys, workspace ids and
  screenshots never become context.
- `.env` is never committed (git ignores it) and never pasted into a chat, Copilot's or anyone's.
- Copilot reads `AGENTS.md`; its "Two copies" rules say which paths it may edit in each copy.
- **The scrub.** `tests/test_scrub.py` fails on real-looking names in any tracked text file: an
  Azure Databricks workspace address with a real id, a 32-character application id, an email at
  a company, and every word in your denylist, `~/.config/daily-drill/denylist.txt` (one word per
  line: team codes, group and catalog names, repository names, people; `re:` starts a pattern). The
  file lives outside the repository on both machines, so it is never committed; without it the
  test skips and says so. `make check` runs it with the other tests, and the pre-push hook
  (`git config core.hooksPath scripts/hooks`, once per clone) runs it alone before every push. In
  the work copy, `content-packs/internal/` is exempt, since that is where the real names belong.
  In the work repository's Actions, `overlay.yml` runs it with the denylist kept as the
  repository secret `DRILL_DENYLIST`. GitHub secret scanning and push protection are on for this
  public repository too (free for public repositories).

## Taking it down

Stop it with `uv run drill cloud stop --target work`; progress stays in Lakebase. To remove it
entirely, delete the app, the dashboard, the `daily_drill_lakebase` catalog, the Lakebase
project (this deletes everyone's progress), the warehouse and the two schemas, in the workspace
UI or with the Databricks CLI.

More detail: [DATABRICKS_APP.md](DATABRICKS_APP.md).
