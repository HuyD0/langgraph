# Looking after Daily Drill

This page is for the owner, not the code. It doesn't need any code knowledge. Its job is to help
you notice what breaks, decide what to do, and let the tests judge whether a change is safe.
Every command runs from the repository's root. Why it works this way, with the research behind it:
[WORKING_WITH_AGENTS.md](WORKING_WITH_AGENTS.md).

## What breaks it, even when nobody changes the code

| What | Why it happens | How you notice |
|---|---|---|
| Databricks changes | The tutor's model is retired or renamed; Lakebase, MLflow tracing or the Apps runtime change; a permission is removed | `uv run drill cloud check` (every permission and connection the app needs) |
| Libraries age | `uv.lock` pins exact versions, so nothing moves until you update, but security fixes pile up | Dependabot opens update pull requests each month (`.github/dependabot.yml`) |
| A library gets a security advisory | A flaw is found in a version `uv.lock` pins. Nothing here changes, so no test goes red, but a downstream copy's dependency review can stop the release | `make release` before each tag (below). GitHub's dependency alerts would also tell you between releases, but they are off: Dependabot alerts is a repository setting that only you can turn on |
| Something outside drifts | A library or platform change breaks a test even though nothing was pushed | The weekly scheduled test run goes red (`.github/workflows/test.yml`) |
| Lessons go stale | Product names and steps move on | The page warns on a lesson whose sources are over 180 days old |
| Security | A new CodeQL query, or a new finding | CodeQL runs weekly and on every pull request; GitHub emails you |
| Cost | Tokens, an app left running | `app.yaml` sets the token budgets, and the app stops after 30 idle minutes |
| The deck hosted on its own ([deploy/deck/README.md](../deploy/deck/README.md)) | Its web server gets security fixes only when its image is built again; visits past the free amount are billed | Dependabot's monthly pull request for `deploy/deck/Dockerfile`; **Cost analysis** in the Azure portal |
| The work copy falls behind | It only takes release tags | Tag a release (below); the work copy merges it |

## Every month (about 30 minutes)

1. `uv run drill cloud start`, then `uv run drill cloud check`. Every row should say ✓.
2. Look at the Actions tab. The weekly test run and CodeQL should both be green.
3. Merge the Dependabot pull requests that are green. A red one, or a major version: ask
   Claude Code to explain the failure before changing anything. One failure is expected: a pull
   request that changes `uv.lock` is red until `requirements.txt` is written again from it
   (`uv run drill cloud requirements`, then commit the file), because a test compares the two
   line for line. `uv run drill cloud requirements --check` shows the lines that differ.
4. Open the app at phone size: one lesson, the Notebook and the platform deck.
5. `uv run drill cloud stop`.
6. If you host the deck on its own ([deploy/deck/README.md](../deploy/deck/README.md)): open its
   address once, and look at **Cost analysis** in the Azure portal.

## Every quarter

- Look at the lessons that show the "may have moved on" warning, and refresh the ones that matter.
- Check whether the model gateway offers a newer model, and switch `model` in `databricks.yml`
  if it does (a pull request, tests, deploy, then a lesson tried by hand).
- Release for the work copy: publish the page to its artifact as version N, run `make release`,
  then tag `v0.N` (AGENTS.md, step 6). `make release` asks a public database whether any package
  pinned in `uv.lock` has a known security advisory, and says for each one whether the deployed
  app installs it or only the development tools do. It needs the network and ends with 0 (nothing
  found), 1 (something found) or 2 (it could not finish, which is not a pass). What to do with a
  finding: [PORTING.md](PORTING.md), "Releases are tags". It reads this repository's `uv.lock`
  only, not the separate ones under `ai-starter/` and `notebooks/learning/`.

## When something is red

Paste the failure to Claude Code and ask: "explain what failed and why, in plain words, before
changing anything." Then decide:

- **Our change caused it:** fix it in the same pull request.
- **The outside world changed** (a library, Databricks): one small pull request that adapts to it.
- **Unclear:** don't merge, don't deploy. The last release tag still works.

Never merge red, and never weaken a test to make it pass.

## Adding a feature

1. **Write the problem first, in one or two sentences:** who it's for, what they can't do
   today, and how you'll know it worked. Only you can write this, and it decides whether the
   feature is worth maintaining.
2. **Ask for a plan before any code** (plan mode). Use the questions below.
3. **Keep it small:** one feature, one pull request, a few files. Split anything bigger.
4. **Give the test in plain words** ("a platform learner sees the deck link on Home; an AI-track
   learner doesn't"), and ask for it to be written as a real test.
5. **Look at it yourself at phone size before merging.** You're checking that it's what you
   meant, not reviewing the code.
6. **Ship in steps:** merge, deploy to the personal app, try it, then publish and tag.

Prefer content over code. A new lesson costs almost nothing to maintain; a new model call, table
or service costs a lot. Removing a feature nobody uses is maintenance too.

A prompt to start from:

> Problem: [who] can't [what] today. Done when [what you'll see]. Plan this before writing any
> code: answer the questions in docs/MAINTENANCE.md, "Before you approve a plan", give the
> smallest version first, and tell me what you'd ask me before building it.

## Before you approve a plan

You don't need to judge whether the code is right. Judge what you can, and let the tests and a
second opinion do the rest.

**Every plan answers these in plain words:**

1. What will a learner see or do differently?
2. What does it cost to run each month?
3. What new things does it add (libraries, services, tables, model calls, cloud resources)?
4. What could break, and how would I notice?
5. How do I undo it?
6. What is the smallest version that still helps?
7. How will the tests show it works?
8. Which existing tests touch the same code?
9. Where does each merge land (`main`, or another branch)?

A plan that can't answer these plainly is off, even if you can't say why. Watch for a long answer
to 3, or "it's complicated" for 5.

**Get a second opinion** for anything bigger than a small fix:

- "Give me the three strongest reasons this plan is a bad idea, and a simpler alternative."
- "Give me two different approaches, with what each costs and risks." Choosing between two
  options is easier than judging one.
- A fresh session or a review agent that sees only the plan and the code, not the reasoning
  behind it.

**Ask a person** you trust for anything that touches money, security, people's data or work
systems.

## Lessons learned

Each one became one of the questions above. Add to this list when something surprises you.

- **2026-11-28, stacked pull requests.** Three pull requests were stacked, each based on the one
  before. Merging them put the second and third into their base branches, not into `main`, so the
  release missed them and needed a fourth pull request. *Question 9.*
- **2026-11-29, tests that read the code.** Wrapping `learnPane()` in a new function broke three
  tests that read its code to check the Learn step's wiring. CI caught it before it shipped.
  *Question 8, and: read the test run's summary line, not just whether the command finished.*
- **2026-11-29, a work copy's own code scanning.** The work copy's CodeQL didn't use this repo's
  `paths-ignore`, so it flagged `Math.random()` in the vendored three.js. Fixed at the source
  (crypto ids) rather than dismissed downstream.
