# Daily Drill as a Databricks App

The same server that runs on your computer (`uv run drill-server`) runs as a Databricks App, with
the same page, the same lessons and the same tutor. Only the settings change:

| | On your computer | As a Databricks App |
|---|---|---|
| Who answers | Ollama, then a hosted fallback | a Claude model, through a Unity Gateway model service |
| Who finds the lesson for a question with none | Ollama's `bge-large` | nobody: off in the app (`DRILL_RETRIEVAL=off`) |
| Where progress lives | `.drill/drill.db` (SQLite) | Lakebase, in its own `drill` schema |
| Who you are | `local` | your Databricks email, from the app's sign-in |
| Traces | your computer's MLflow | the workspace experiment (Unity Catalog tables) |

## Your personal workspace

Three commands, the first only once:

```bash
uv run drill cloud port --catalog <catalog> --apply   # first time: makes everything, then deploys
uv run drill cloud deploy                    # upload the code and start the app (a few minutes)
uv run drill cloud status                    # running or not, and its address
uv run drill cloud check                     # every permission the app needs (deploy runs it too)
```

Open the address it prints and sign in as you would to the workspace. `drill cloud stop`
and `drill cloud start` switch it off and on.

## What it costs, and what scales to zero

| Piece | Scales to zero? | How |
|---|---|---|
| The model | Yes | Pay per token; nothing when nobody asks. A daily cap (`DRILL_HOSTED_DAILY_TOKENS`, 500,000 in `app.yaml`) stops runaway use. |
| Lakebase | Yes | The compute sleeps after 5 idle minutes and wakes in under a second on the next request. Storage is a few cents a month. |
| Traces | Mostly | Writing them costs very little. Reading them uses a SQL warehouse; pick a small serverless one with a short auto-stop. |
| The app | **No** | A running app bills about 0.5 DBU an hour whether anyone uses it or not. Databricks Apps have no scale to zero (even horizontally scaled apps keep at least one instance). |

So the app **stops itself** after 30 minutes with no requests (`DRILL_IDLE_STOP_MINUTES` in
`app.yaml`; `0` keeps it running). Stopped, it costs nothing and your progress waits in
Lakebase. Coming back is `uv run drill cloud start` (or **Start** on the app's page in the
workspace), then a minute or two while it boots. For this, `drill cloud deploy` gives the
app's service principal `CAN_MANAGE` on its own app.

**Sharing the platform deck.** `/deck.html` asks the server for something only when someone opens it, answers or
rates a question or finishes a chapter, so the idle stop
still comes 30 minutes after the last of those, even while someone reads it or you present it. Start the
app (`uv run drill cloud start`) before you share the deck's link or begin a talk. A tab that is
already open keeps working after the app stops, and answers given then wait in the browser until the deck is next open with the app
running; a rating says it didn't save; a reload needs the app running again. The
30-minute idle stop stays: keeping the app up for the deck would bill for every hour it is up.
To share the deck without starting the app, host it on its own:
[deploy/deck/README.md](../deploy/deck/README.md).

## Taking over what already exists

If the Lakebase project, warehouse, schemas or experiment were made by hand or by an older version of
this repo, tell the bundle they are its own before you deploy. Nothing is copied or lost:

```bash
databricks bundle deployment bind progress projects/daily-drill --target personal
databricks bundle deployment bind feedback <warehouse id> --target personal
databricks bundle deployment bind trace_schema <catalog>.drill_traces --target personal
databricks bundle deployment bind prompt_schema <catalog>.daily_drill --target personal
databricks bundle deployment bind app_traces <experiment id> --target personal
```

Then run
`databricks bundle plan --target personal`: it must not say `delete` or `recreate`.

After a `bundle destroy`, a deleted Lakebase project is kept for 7 days and its name can't be used again
until then, unless you delete it for good with `databricks postgres delete-project projects/daily-drill --purge`.

## How it is put together

- **`app.yaml`** says how the app starts and where each setting comes from. It names no
  workspace: the model, the database and the experiment arrive from resources.
- **`databricks.yml`** is the bundle: one app, what it is given (a Unity Gateway model service,
  a Lakebase database, an MLflow experiment, a SQL warehouse), and two targets, `personal` and
  `work`. Attaching a resource grants the app's service principal what it needs on it.
  In `personal` the bundle also **makes** the Lakebase project, the warehouse, two schemas and the
  experiment, so one deploy builds everything and `databricks bundle destroy` removes it all,
  **progress included**. The catalog must exist first. In `work` those things are given by name,
  because a platform team often owns them.
- **`.databricks/bundle/<target>/variable-overrides.json`** holds the values that name real
  things (the catalog, the model; at work also the Lakebase paths and ids). `drill cloud port`
  and `drill cloud setup` write it, and git ignores it, because this repository is public.
  In `personal`, the ids of what the bundle made go next to it in `made-by-bundle.json`, which the
  Databricks CLI doesn't read: a saved id there would win over the bundle's own link.
- **`requirements.txt`** is generated from `uv.lock` (`uv run drill cloud requirements`), so the
  app installs the exact versions the tests ran. Its last line, `-e .`, installs this repo.
  `uv run drill cloud requirements --check` compares the file with `uv.lock` line for line and
  writes nothing: it prints the lines that differ and fails when there are any. The same
  comparison is a test in `tests/test_cloud.py`, so `make check` and CI fail while the two disagree.
- **`src/drill/content/blueprint.html`** is the Unity Gateway blueprint, a second page the server
  serves at `/blueprint.html` (the Platform track room on Home links to it). It ships with the app
  like the page does, so people without claude.ai can open it. What people do on it (opened, each
  layer shown, the whole system reached, a lesson link tapped) is recorded as events under the
  signed-in person, so the manager's reports count it (`POST /api/blueprint`, see SERVER.md).
- **`src/drill/content/story/`** holds the films ("The Watch"): an overview of the path (about two and a half minutes)
  and one short film per phase, which the server builds when it starts and serves at
  `/the-watch.html` and `/the-watch-<phase>.html`. Existing web links still work. The course no longer links to the films and the iPhone app leaves them out. These pages need no additional configuration. Watching a film does not count as studying. Their Start button opens the lesson in the app (`./#<lesson id>`).
- **`src/drill/content/deck.html`** is the platform deck ("The platform, one ticket at a time"), a
  page of its own built from `deck/` on a developer machine (`node deck/build.mjs`; `deck/**` is not
  synced, and the app runs no Node or npm). The server reads it once when it starts and serves it at
  `/deck.html` from memory, so opening the page touches no warehouse or model. Opening it, answers, ratings and
  finished chapters are saved as events in Lakebase under the signed-in person (`POST /api/deck`, see SERVER.md),
  and the managers' dashboard shows them on its Platform deck page. The Platform track room on Home links to it, and its last card links back to that room
  (`./#track-platform`). A work copy can
  put its own build, with its own words, in its overlay pack at `deck/deck.html`
  ([PORTING.md](PORTING.md)); that one is served instead. With no deck file the app starts as before,
  with no `/deck.html`. Any other deck, `src/drill/content/decks/<name>.html` (or an overlay pack's
  `decks/<name>/deck.html`), is served the same way at `/decks/<name>.html`, and the Platform track
  room links to it.

Inside the app the server notices it is an app (`DATABRICKS_APP_NAME`) and changes three
things: it listens on every address (on your computer it keeps to `127.0.0.1`, this computer
only) on the port the platform gives it, it believes the `x-forwarded-email`
header the platform's sign-in adds (and only there, so nobody on your home Wi-Fi can claim
to be someone else), and each request reads and writes that person's rows.

## Finding the lesson for a question with none

On your computer, a question that comes with no lesson is searched against every Learn paragraph
with `bge-large` (SERVER.md, "Finding the lesson when a question comes with none"). **In the app it
is off**: `app.yaml` sets `DRILL_RETRIEVAL=off`, and `tests/test_cloud.py` keeps it that way.

- **Why off.** The page sends the lesson with almost every question. In the app the only question
  without one is a follow-up on a study list item saved outside a lesson, and the app has no MCP
  door (where Claude's `ask_tutor` would send them). On, the app would embed every Learn paragraph
  each time it starts (about 55,000 tokens, because the platform wipes its disk on every restart,
  and it restarts after each idle stop), through a second model the bundle attaches nowhere: no
  grant for `drill cloud check` to find, and no Unity Gateway in front unless named by its
  three-part name. Off, those few questions are answered as they were before retrieval existed.
- **Turning it on later** is a change in this repository, not at work: attach the embedding model
  as a `MODEL_SERVICE` resource in `databricks.yml` (a bundle variable, as for the tutor's model, so
  each workspace names its own governed service, such as `system.ai.bge-large-en`), set
  `DRILL_EMBEDDING_ENDPOINT` from it with `valueFrom`, teach `drill cloud check` and `drill cloud
  port` to check it, and drop the `off` line. The code already sends a three-part name to the
  gateway (`DatabricksEmbedder` in `retrieve.py`).

## What MLflow records, and where

Every name comes from settings ([`src/drill/mlflow_names.py`](../src/drill/mlflow_names.py)), so
none of it changes in code between workspaces:

| What | Where | Named by |
|---|---|---|
| The deployed app's traces | its own experiment, `/Shared/daily-drill`, traces in Unity Catalog tables `<trace_schema>.<prefix>_otel_*` (Databricks picks the prefix in `personal`; `daily_drill` at work) | `drill cloud setup --experiment --trace-schema` |
| Your laptop's traces and evals | `daily-drill` (on Databricks `/Users/<you>/daily-drill`) | `DRILL_MLFLOW_EXPERIMENT` |
| The terminal tutor's practice runs | `daily-drill-cli` | `DRILL_CLI_MLFLOW_EXPERIMENT` |
| Prompts | `<prompt_schema>.use_case_review`, `.use_case_challenge`, alias `production` | `DRILL_PROMPT_SCHEMA` / `--prompt-schema` |
| The review cases | evaluation dataset `<prompt_schema>.review_cases` (a Unity Catalog table) | the same |
| The tutor's cases | evaluation dataset `<prompt_schema>.tutor_cases`: answers that didn't help (Still stuck, or asked again), with the simpler answer that worked when there was one | `drill tutor feedback --dataset` |
| Each app version | logged model `daily-drill-<commit>`: description, parameters (model, prompt versions, review, challenge and judge versions, target), linked prompt versions | written by `drill cloud deploy` |
| Scorers | `answer_rules`, registered on the app's experiment | written by `drill cloud deploy` |
| A person's review of prepared answers | review queues `tutor-answers`, `tutor-answers-2`... (150 answers each) in the app's experiment (the Beta preview "MLflow Review Queues"), one trace per answer tagged `kind = tutor_review`, HUMAN feedback from the reviewer and LLM_JUDGE votes naming `<prompt_schema>.tutor_judge` versions | `drill tutor review send --target personal`, then `read --apply` |

Deployment, tracing and evaluation use the same logged model name. Without a
`.drill-version` file or Git history, Daily Drill uses the installed package version.
For example, version `0.1.0` logs to `daily-drill-0-1-0` and keeps `0.1.0` in the
`app_version` tag. Git commit names stay unchanged.

**On every trace:** the name is what it was for (`ask_lesson`, `hint`, `use_case_review`...);
tags say `feature`, `door`, `lesson_id`, `step`, `environment` (`local` or `app`), `app_name`,
`workspace_id`, `app_version`, `model`, `route`, `cached`, and for reviews the `prompt` version,
and for questions with no lesson `retrieval` (`on`, `off`, `error` or `timeout`, with a RETRIEVER span);
MLflow's own fields hold the user (`mlflow.trace.user`, the signed-in email in the app), the
session (each page visit, or one Ask thread), the commit (`mlflow.source.git.commit`), the version
(`mlflow.modelId`), token counts, and the page's request id as `client_request_id`. Spans record
the full prompt, the model, timings (time to first word, total), finish reason and fallbacks, and
a `checks` span the answer rules. Feedback buttons attach HUMAN feedback (who clicked, why). On the
tutor's answers that is `resolved` (Got it / Still stuck), and a re-explanation after Still stuck
is tagged `retry_of` with the request id of the answer it follows. What the page sees the learner
do next is CODE feedback from `drill.page.signals`: `saved`, `asked_again`, `gave_up` (opened the
answer) and `next_right` (the first try at the next question).

**Scoring.** The answer rules are on every trace as tags and a span. In the app they are not
written as assessments one by one, because each write to traces kept in Unity Catalog wakes the
SQL warehouse. Instead, score them in a batch, one evaluation run with a pass rate per rule:

```bash
uv run drill traces score --days 7
```

**The tutor's feedback.** How often its answers worked, and the eval cases they make:

```bash
uv run drill tutor feedback --days 7              # this computer's traces
uv run drill tutor feedback --target work --dataset   # the app's, and add cases to tutor_cases
```

It reports the share of first answers that got Got it (re-explanations left out), how often the
simpler answer then worked, each quiet signal, and the lessons where answers most often didn't help.
In the app each feedback write lands on a trace kept in Unity Catalog, which wakes the SQL warehouse,
so Got it / Still stuck is written straight away and the quiet signals are held and written once an
hour (`DRILL_SIGNALS_EVERY_MINUTES=60` in `app.yaml`).

**Evals.** `drill review eval` runs the review prompt over the `review_cases` dataset, linked to the
dataset, the registered prompt version and the app version, with parameters (model, tier, prompt,
judge) and a description; its scores show on the version too. On Databricks set
`DRILL_PROMPT_SCHEMA` (and `MLFLOW_TRACING_SQL_WAREHOUSE_ID`) in `.env` first.

**Embedding models, compared on the course's own text.** Free and local: Ollama serves the models.

```bash
ollama pull bge-large && ollama pull embeddinggemma
uv run drill experiment embeddings              # 150 Check questions, stratified by module
uv run drill experiment embeddings --sample 0   # all of them
```

It searches every Learn paragraph for each question's own lesson and logs a parent run (the
comparison, the paired tests, the sample's question ids) with one child run per setup: each model
with and without its recommended search prompt, and embeddinggemma's vectors cut to 256 numbers.
`bge-large` is the same model as Databricks' `databricks-bge-large-en` endpoint. Only the questions
are sampled; the search always covers every paragraph, because a smaller haystack flatters every
model. Check questions share words with the Learn text, so read the ranking, not the level.

On Databricks a prompt's links to traces are kept with the prompt version in the registry (its page
lists the traces), not on the trace; the `prompt` tag is there to filter traces by it.

## Practising work's model catalog at home

If work names its model services in a catalog of its own (say `<gateway_catalog>.<schema>.<service>`),
make the same names in your personal workspace, so the app, `drill cloud check` and the grants
behave as they will at work. Each service routes to a Databricks-hosted model:

```bash
databricks catalogs create <gateway_catalog> --storage-root <a storage location> --profile DEFAULT
databricks schemas create <schema> <gateway_catalog> --profile DEFAULT
databricks api post "/api/2.1/unity-catalog/model-services?parent=schemas/<gateway_catalog>.<schema>&model_service_id=<service>" --profile DEFAULT --json '{
  "config": {"routing": {"destinations": [{
    "name": "system.ai.databricks-claude-sonnet-4-6",
    "destination_type": "DESTINATION_TYPE_PAY_PER_TOKEN_FOUNDATION_MODEL",
    "traffic_percentage": 100,
    "pay_per_token_config": {"model": "models/system.ai.databricks-claude-sonnet-4-6"}}]}}}'
uv run drill cloud setup --model <gateway_catalog>.<schema>.<service>
uv run drill cloud deploy
```

(A workspace on Default Storage needs a `--storage-root` for a new catalog; the one your
existing catalog uses works, since a catalog of model services stores no data.) Unlike
`system.ai`, account users have no rights on a new catalog, so the deploy has to grant the app
its access: the same path as at work, which `drill cloud check` then confirms.

## Moving it to work

**The short way:** `make setup` (see [PORTING.md](PORTING.md)), or one command. Sign in, then look at the plan (it changes nothing):

```bash
databricks auth login --host https://adb-<id>.azuredatabricks.net --profile work
uv run drill cloud port --target work --catalog <team catalog> --model <catalog.schema.service>
```

It checks your CLI and sign-in, that the workspace has Apps, serverless and Lakebase, and
that the model service, catalog, schemas, warehouse, Lakebase project and experiment exist,
marking each ✓ ready, ＋ to be created or ✗ blocked (with what to do). When nothing is blocked:

```bash
uv run drill cloud port --target work --catalog <team catalog> --model <catalog.schema.service> \
  --apply --managers <managers group> --learner <email> --learner <email>
```

That creates what is missing (`<catalog>.drill_traces` for traces, `<catalog>.daily_drill` for
prompts, a 2X-Small serverless warehouse that stops after 5 idle minutes, the Lakebase project,
the experiment), saves the settings (git-ignored), grants the app what it needs, deploys,
builds the managers' dashboard and shares: learners may use the app; the managers group may use
it and read the dashboard and its catalog. Run it again any time: it only fills gaps.
`uv run drill cloud share <email>...` adds people later. The rest of this section is what the
command does, step by step, for when you'd rather do it by hand.

Porting is setup and deploy against the `work` target. Before you start, check these with
your platform team; each one is a setting, not a code change:

1. **A CLI profile for the work workspace.** `databricks auth login --host https://adb-<id>.azuredatabricks.net --profile work`.
   The target expects a profile named `work`; pass `--profile` to use another. Use CLI v1.20 or
   newer; `bundle validate` may warn that `MODEL_SERVICE` is not a known `securable_type`, because
   the CLI's schema lags the API, which accepts it.
2. **The model you are given**, by its three-part name (`catalog.schema.name`): pass it as
   `--model`. Use one your runbook lists as a governed model service, not just one in the
   capacity inventory. It is a Unity Gateway model service on both sides (the default is
   `system.ai.claude-haiku-5-5`), attached as the app's `model` resource, so requests go through the gateway, its
   limits and its usage reports. Attaching it grants the app `EXECUTE` (and `USE CATALOG`,
   `USE SCHEMA`), but only if you hold `MANAGE` on it or every account user already has those
   rights; otherwise ask the platform team to grant the app's service principal directly.
3. **Lakebase.** Use a project the platform team gives you (`--lakebase-project <id>`), or
   create one with `--create-lakebase` if you are allowed. The app creates and owns its
   `drill` schema, so no admin SQL is needed for the app itself.
4. **Where traces go.** A shared path suits a team: `--experiment /Shared/daily-drill`.
   Behind a storage firewall, create the experiment linked to a Unity Catalog schema first
   (`uv run drill tracing check --uc-schema <catalog>.<schema>`, see [SERVER.md](SERVER.md)),
   and grant the app's service principal `USE CATALOG`, `USE SCHEMA`, `SELECT` and `MODIFY` there.
5. **Experiments and prompts at work.** `/Shared` may be locked down: pass a team folder with
   `--experiment /Workspace/Groups/<team>/daily-drill` or similar. Give `--trace-schema` and
   `--prompt-schema` schemas your team owns. Registering scorers and evaluation datasets from your
   laptop uses the `databricks-agents` package (a dev dependency: `uv sync`); the app does not need it.
   Tools on your laptop may set `MLFLOW_EXPERIMENT_NAME` (Claude Code's tracing does); every drill
   command names its experiment outright, so they can't redirect it.
6. **Network.** The app installs packages from PyPI when it deploys. If egress is locked down,
   allow `pypi.org` and `files.pythonhosted.org`, or set `PIP_INDEX_URL` to your mirror as an
   app secret. With Private Link, apps live under `*.azure.databricksapps.com`, which needs its
   own private DNS zone.
7. **Limits for a team.** The daily token cap is shared by everyone using the app: set
   `DRILL_HOSTED_DAILY_TOKENS` in `app.yaml` to the number of learners times each person's share
   (`DRILL_PERSON_DAILY_TOKENS`, 15,000: about ten questions). `app.yaml` sets 500,000, about 330
   questions a day: a full share for about 33 people on the same day. At 200,000 a load test of
   109 learners ran out after roughly 130 questions. Each
   person's share, the off-topic rule and the size caps are in [SERVER.md](SERVER.md), "Keeping
   the tutor for the course"; the managers' notes have their own cap. The gateway's own limits apply to
   the app as a whole, not per learner: the app calls the gateway as one service principal, so
   every learner is the same caller to it. With people studying all day, a longer
   `DRILL_IDLE_STOP_MINUTES` (or `0`) avoids cold starts.

Before deploying, `uv run drill cloud check --target work` says whether you can: it checks
your sign-in, that the model service, Lakebase project and experiment exist, and that you hold
the rights the deploy must hand on to the app. After deploying (which runs it again), it checks
the app's service principal itself, and `--fix` grants what is missing where you are allowed to.

| The app needs | On | Given by |
|---|---|---|
| `USE CATALOG`, `USE SCHEMA`, `EXECUTE` | the model service | the `model` resource |
| a Postgres role | the Lakebase branch | the `postgres` resource |
| `CAN_EDIT` | the MLflow experiment | the `experiment` resource |
| `USE CATALOG`, `USE SCHEMA`, `SELECT`, `MODIFY` | the trace tables (spans, logs and annotations) | nobody: `--fix`, or the platform team |
| `CAN_USE` | the SQL warehouse, to attach feedback to those traces | the `sql-warehouse` resource (or the workspace `users` group) |
| `USE CATALOG`, `USE SCHEMA`, `EXECUTE` | the prompts schema, to link traces to prompt versions | nobody: `--fix`, or the platform team |
| `CAN_MANAGE` | its own app, to stop when idle | `drill cloud deploy` |

And **you** need `USE SCHEMA`, `CREATE FUNCTION`, `CREATE TABLE` and `EXECUTE` on the prompts schema
to register the prompts and the review cases; `drill cloud check` says so before you try.

At home every account user holds broad rights, so all of this passes without effort; at work
the trace tables are the one most likely to need a grant.

Then:

```bash
uv run drill cloud setup --target work --lakebase-project <id> --model <catalog.schema.service> \
  --experiment /Shared/daily-drill --trace-schema <catalog.schema> --prompt-schema <catalog.schema> --warehouse <id>
uv run drill cloud check --target work
uv run drill cloud deploy --target work
```

At work the team's Spacelift stack can run the same `databricks bundle deploy -t work`, with
the overrides file written from its own variables instead of by `drill cloud setup`.

**Managers' view.** One command gives managers a dashboard of every learner:

```bash
uv run drill cloud manager-view --target work --warehouse <serverless warehouse id>
```

It registers the app's Lakebase database in Unity Catalog as a read-only catalog
(`daily_drill_lakebase`, or `--catalog`), then creates and publishes an AI/BI dashboard,
**Daily Drill: learners**, in your workspace folder. Running it again updates both. The pages:

| Page | Shows |
|---|---|
| Team | One row per learner: lessons done and current lesson, last active, days active this week, Check right %, exercises solved and hints per exercise, questions this week, open study list items; lessons finished and days active per week |
| Where they're stuck | Check answers they got wrong (with the right one), exercises that took 2 or more hints, their study list |
| Questions | Every question they asked the tutor, with the lesson and step |
| Weekly notes | A few plain sentences per learner per week, written by the app's model (below) |

The dashboard runs with **your** credentials (embedded), so it shows everyone's rows. Share it,
and grant `USE CATALOG` and `SELECT` on the catalog, to a managers group only: the catalog has
no per-person filter. Learners keep using the app, which only ever shows them their own rows.
If the Lakebase project was not created by you, ask for a Postgres role: the app grants the
role `drill_managers`, if it exists, read access to every table when it starts.

The app writes what the dashboard needs beside progress and the study list
(`src/drill/server/team.py`): a `lessons` table (numbers, titles, phases, right Check answers),
the text of each question in the `asked` events, and a `summaries` table. The weekly notes are
written while the app runs, at most once a day per learner and only after new activity, by the
same model and daily token cap as the tutor; a week nobody studies costs nothing.
`DRILL_TEAM_SUMMARIES=0` in `app.yaml` turns them off.

Learners are told up front: in team mode the page says "At work, your manager can see your progress, your study list, the questions you ask the tutor, and your answers, ratings and notes on the platform deck" on the first-visit card and in the Notebook's Settings.

**Insights.** The next step up from this dashboard is a commented layer over the same catalog, a Genie Agent that answers questions about the whole programme, and this dashboard rebuilt on top: `uv run drill cloud insights`, described in [INSIGHTS.md](INSIGHTS.md) (every statement there is a draft until the owner runs it).
