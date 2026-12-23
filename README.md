# daily-drill

An agentic coding-interview tutor. It picks a problem from the topic you are
weakest at, waits while you write a solution, runs it against held-back tests, and
gives you a hint instead of the answer — up to three times, then it walks you
through it.

Built on **LangGraph** for the control flow and **MLflow** for tracing, run
tracking and evaluation, against **Azure AI Foundry** for the model.

The point is to learn two things at once. Using it drills interview patterns;
rebuilding it — there is a track of milestone notebooks with failing tests waiting for you —
teaches the engineering. See [docs/CURRICULUM.md](docs/CURRICULUM.md), and
[docs/TEACHING.md](docs/TEACHING.md) if you are running a session for other people.

A session looks like this (the hint text is illustrative — everything else is
real output):

```
$ uv run drill start

╭─ Two Sum · easy · hash-map ──────────────────────────────────────────────╮
│ Given a list of integers `nums` and an integer `target`, return the      │
│ indices of the two numbers that add up to `target`.                      │
╰───────────── target: walk through the list once. Using extra memory is fine ╯

  example call            expected
  two_sum([2,7,11,15], 9) [0, 1]

attempt 1 of 3
[your $EDITOR opens]

2/5 test cases passed
╭─ first failing case ─────────────────────────────────────────────────────╮
│ call:     ([3, 2, 4], 6)                                                 │
│ expected: [1, 2]                                                         │
│ got:      [0, 1]                                                         │
╰──────────────────────────────────────────────────────────────────────────╯
╭─ hint ───────────────────────────────────────────────────────────────────╮
│ Your code finds the first pair that works from the left. Walk through    │
│ [3, 2, 4] by hand — which pair does it land on, and which one did the    │
│ problem want? What are you checking against as you scan?                 │
╰──────────────────────────────────────────────────────────────────────────╯
```

## Quick start

Use Python 3.11–3.13. The test workflow uses 3.12. The app and the development group both use
`mlflow-skinny`: MLflow's client, tracing and trace storage, without its web page. The
development group adds the test and notebook tools. MLflow's own page of traces and runs (the
tracking UI) is only in the full `mlflow` package, which this project does not install; one
command runs it apart from the project, see [On MLflow](#on-mlflow).

```bash
uv sync --dev          # install
uv run pytest          # 143 tests, no credentials needed
uv run drill list      # see the problem bank
```

`drill list`, `drill check` and `drill solution` work with no credentials at all.
The tutored session (`drill start`) needs a model — below.

## Connecting a model

Four ways, all in [docs/SETUP.md](docs/SETUP.md): a local model with Ollama (free, offline),
an Azure AI Foundry resource `scripts/azure_up.sh` creates for you, one you already have, or
an MLflow AI Gateway endpoint. Values go in a `.env` at the repo root; if something is
missing, `drill start` names the variable.

## The Daily Drill page, and the tutor as a local service

The repo also holds a second way to learn: the **Daily Drill** page, about 190 lessons in 25
modules on AI engineering (use cases and fit, foundations, RAG, agents and agent teams, security, pricing
and sizing, production, the Azure Databricks platform), each going Learn, Check, Build,
Explain. It is published on claude.ai
and can be served from your own machine, with Ollama answering and your progress in SQLite:

```bash
uv run drill-server        # http://localhost:8787, plus MCP tools at /mcp for Claude Code
uv run drill build-page    # the page as one HTML file, in dist/
```

Run the same public lessons offline in the [iPhone app](ios/README.md). On iOS 27 the optional
[AI coach](ios/README.md#optional-ai-coach) uses App Attest and requires no API key.
See the [journey review](docs/UX_REVIEW.md) and [screen gallery](docs/screens/README.md).

[docs/PAGE.md](docs/PAGE.md) is the content and how to add a lesson; [docs/SERVER.md](docs/SERVER.md)
is the server, the phone, Claude Code and the cloud.
[docs/DATABRICKS_APP.md](docs/DATABRICKS_APP.md) runs it as a Databricks App (`uv run drill cloud deploy`).
To put it in a work workspace for a team, run `make setup` ([docs/PORTING.md](docs/PORTING.md)). `make help` lists every shortcut; each one works from PowerShell too.
The look (tokens, components, the Dusk and Light looks, motion) and how to change it: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).
Optional private lessons (the internal IaC curriculum) as content packs: [docs/CONTENT_PACKS.md](docs/CONTENT_PACKS.md).
Looking after it (what breaks it over time, a monthly routine, adding features, and what to ask before approving a plan): [docs/MAINTENANCE.md](docs/MAINTENANCE.md).
Working with a coding agent that writes most of the code, and what the research says about it: [docs/WORKING_WITH_AGENTS.md](docs/WORKING_WITH_AGENTS.md).

## Commands

```bash
uv run drill start                        # weakest topic picks the problem
uv run drill start --problem two_sum      # a specific problem
uv run drill start --topic sliding-window # a specific topic
uv run drill list                         # the bank, with what you have solved
uv run drill stats                        # solve rate per topic
uv run drill check mine.py -p two_sum     # just run the tests, no tutor, no LLM
uv run drill solution two_sum             # the worked answer
```

## How it works

```
START -> select_problem -> await_submission -> run_tests
                                ^                  |
                                |    passed -------+---> review --+
                                |    no tries left -+--> explain --+
                                +--- otherwise ----+--> hint       |
                                                                   v
                                                         record -> END
```

`await_submission` calls LangGraph's `interrupt()`, which suspends the entire
graph and hands control back to the CLI. You write code; the CLI resumes with
`Command(resume={"submission": ...})` and the node picks up where it left off.
That is what makes this a human-in-the-loop agent rather than a chatbot, and it is
why a checkpointer is mandatory — there has to be somewhere to save the
half-finished state.

The loop from `hint` back to `await_submission` is the reason this is a graph and
not a pipeline.

| Module | Job |
|---|---|
| `config.py` | Settings from the environment. No I/O at import. |
| `llm.py` | Builds the Azure Foundry chat model, either surface. |
| `state.py` | The state every node reads and writes. |
| `problems/` | The problem bank. |
| `sandbox.py` | Runs submissions in a subprocess with a timeout. |
| `nodes.py` | One function per step. |
| `graph.py` | The wiring. |
| `session.py` | Drives one session; calls back for code. |
| `tracking.py` | MLflow traces and per-session runs. |
| `evaluation.py` | Scores the tutor — mainly, does it leak answers. |
| `cli.py` | The terminal. |
| `content/` | The Daily Drill modules, page template and build. |
| `server/` | The page and the MCP tools as a local service: model routing, SQLite store, tracing. |

### On the sandbox

`sandbox.py` runs **your** code on **your** machine in a subprocess with a
timeout. That protects you from the infinite loop you will eventually write and
stops a crash from taking the session down. It is **not** a security boundary and
does not try to be — code run through it has your privileges. Do not paste
anything you would not run directly.

### On MLflow

One `mlflow.langchain.autolog()` call traces the whole graph: every node, every
prompt, every response. Each session is also an MLflow run with metrics
(`attempts`, `hints_used`, `solved`, `duration_s`) tagged by topic — so after a
couple of weeks you have an honest chart of what you are still bad at.

```bash
uv run drill tracing ui     # http://localhost:5000
```

**If you installed this project before it moved to `mlflow-skinny`,** run this once after updating:

```bash
uv sync --reinstall-package mlflow-skinny
```

Both packages keep their files in one `mlflow` folder, so removing the full package also removes
files that `mlflow-skinny` needs, and you would see `No module named 'mlflow'`. A new install
doesn't need this.

`uv run mlflow ui` does not work here, and neither does `uv run mlflow server`. The tracking UI
and its server are part of the full `mlflow` package, and this project installs only
`mlflow-skinny`, so the full package and the picture library it brings (Pillow) stay out of the
project's install and its lock file. `uv run drill tracing ui` runs the full package with `uvx`
instead, in its own throwaway environment, at the same version as the MLflow installed here, so
the page and the app read the store the same way. That environment does contain Pillow, but
nothing is added to this project. The command prints the `uvx` line it runs, and anything after
`ui` goes to MLflow as it is:

```bash
uv run drill tracing ui --backend-store-uri sqlite:///.drill/mlflow.db   # the drill server's traces
uv run drill tracing ui --port 5050    # the local MLflow server, with its AI Gateway (docs/SETUP.md)
```

`drill.evaluation` scores the tutor itself. The rule that matters is that hints
must never contain code, and it is checked by a deterministic detector — regexes
for the obvious shapes, plus Python's own parser for the rest, because no regex
can tell `for i in range(n):` from the English phrase "...for each element in the
list:". Edit a prompt, re-run the eval, and a regression shows up as a number.

## Tests

```bash
make ui                            # page, progress, navigation and offline iPhone package
make design                        # compare 16 screens locally, without changing the gallery
make check                         # local checks without MLflow integrations or notebooks
make test                          # everything, including MLflow and notebook executions
make release                       # before tagging a release: locked packages against known security advisories
uv run jupyter lab notebooks/      # the milestone track (tests run inside each notebook)
```

For the [visual comparison](docs/DESIGN_SYSTEM.md#daily-drill-art-direction), use `uv run python scripts/design_review.py`.
For the test suites without Make use `uv run drill dev check --ui`, `uv run drill dev check` or
`uv run drill dev check --all`. CI continues to run `uv run pytest -q`. `make release`
(`uv run drill dev release-check`) is not a test: it asks the public OSV database about the
packages in `uv.lock`, needs the network, and runs only before a release is tagged
([docs/PORTING.md](docs/PORTING.md), "Releases are tags"). To exercise
just the MLflow integration tests use `uv run pytest -q -m mlflow`. For a design preview,
`make preview` disables tracing and retrieval and uses a separate database on port 8788.

Everything runs offline. The graph tests use a fake chat model injected through the
config, which is the entire reason the dependencies are passed around instead of
being module globals.

The page's content is tested too (`tests/test_content.py`): every exercise's solution and
its fill-in-the-blanks scaffold run against the exercise's own cases. The app includes only the
lesson exercises. Learner-facing text avoids Big-O notation.

The notebooks are tested too, which matters if you teach from them.
`tests/test_notebooks.py` substitutes the answer key in `notebooks/solutions/`
into every exercise cell, executes each notebook in a real kernel, and requires
all of its embedded tests to pass. That catches a spec that cannot be satisfied,
and it catches drift — an exercise renamed without updating the key, or a stale
solution left behind. A second CI job fails if a notebook is ever committed with
its `TODO`s already filled in.

## History

This started as a Databricks Asset Bundle containing a LangGraph map-reduce RAG
agent. That code was replaced, and some of it is worth recording as a warning:

- The project was named `langgraph` in `pyproject.toml`, shadowing the real
  package, and its console script pointed at a module that did not exist.
- The package directory was `src/lg-agent` — not a legal Python identifier, so its
  `__init__.py` could never be imported. The notebook worked around it with a bare
  `from agent import ...` that depended on the working directory.
- `agent.py` built a `WorkspaceClient`, a `ChatDatabricks` and an Azure Search
  client at import time, so importing the module required live cloud credentials.
  Nothing in it could be unit-tested.
- `tests/` contained no tests, and `conftest.py` raised `ImportError` unless
  `databricks-connect` was installed — so `pytest` failed before collecting
  anything.

The last two are the ones to take forward: **side effects at import time make code
untestable**, and **a test suite you cannot run is not a test suite**.
