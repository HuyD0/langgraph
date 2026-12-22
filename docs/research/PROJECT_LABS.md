# Projects on Azure Databricks

Checked on 2026-12-22. The examples target an interactive development notebook, MLflow 3
and synthetic inputs. The browser runs Python tests locally. It never contacts a workspace,
changes infrastructure, trains against private data or provisions a search index.

## From local checks to workspace evidence

1. Review the copied Python. Run it in a development notebook with approved compute and
   experiment permissions. With no active experiment, an interactive Azure Databricks
   notebook can create its own [MLflow experiment](https://learn.microsoft.com/en-us/azure/databricks/mlflow/experiments).
   For reusable jobs, select a durable experiment explicitly. Compute and storage can cost money.
2. Compare runs on the same held-out data. Label the dataset and log model settings separately
   from quality metrics. The spam classifier is an intentionally small midpoint rule.
   The [MLflow 3 workflow](https://learn.microsoft.com/en-us/azure/databricks/mlflow/mlflow3-ml-workflow)
   distinguishes runs from the models evaluated in them.
3. Use a model signature for new [Unity Catalog model versions](https://learn.microsoft.com/en-us/azure/databricks/machine-learning/manage-model-lifecycle).
   A moving alias helps a batch job find a version when it loads. Review the
   [endpoint update](https://learn.microsoft.com/en-us/azure/databricks/machine-learning/model-serving/model-serving-promote-endpoints)
   and [custom model traffic split](https://learn.microsoft.com/en-us/azure/databricks/machine-learning/model-serving/serve-multiple-models-to-serving-endpoint)
   separately. The release exercise simulates approval, with no registry or endpoint writes.
4. [Traces](https://learn.microsoft.com/en-us/azure/databricks/mlflow3/genai/tracing/manual-tracing)
   can capture inputs and outputs. Keep the examples synthetic. The time check uses a
   [custom scorer](https://mlflow.org/docs/latest/genai/eval-monitor/scorers/custom/) with
   [offline GenAI evaluation](https://learn.microsoft.com/en-us/azure/databricks/mlflow3/genai/eval-monitor/concepts/eval-harness).
   The scorer works on extracted fields. It makes no judge calls. The agent uses a
   deterministic dispatcher to test permissions before connecting any model or real tool.
5. The Q&A project includes an optional [chat model request](https://learn.microsoft.com/en-us/azure/databricks/machine-learning/model-serving/query-chat-models)
   through the Databricks SDK using notebook identity. Supply an approved chat endpoint only
   if permitted. The prompt uses a fixed example so the two search systems can be tested independently.

## Comparing search systems

Use the same two questions, document IDs, authorized corpus and expected policies. Use an
isolated training index that contains only documents the caller may read. In this example
R1 gives the return window and D2 gives the delivery time. R0 is an outdated distractor.
The metric is the fraction of questions with the expected ID among the top two results.
Check each run’s `source` parameter. Sample rankings test the code and cannot establish
which service performs better. A real selection needs many more questions, failure analysis,
latency, cost, freshness and permission checks.

- **Azure AI Search** appears in Microsoft documentation under Foundry IQ (Azure AI Search).
  The optional example uses `azure-search-documents` and `azure-identity`. Set the approved
  service HTTPS URL and index name only where [Microsoft Entra access](https://learn.microsoft.com/en-us/azure/search/search-security-rbac)
  is configured. A workspace session alone does not guarantee this identity. Prefer Search
  Index Data Reader scoped to the training index. Require a retrievable string `id`,
  searchable text and a matching [vectorizer](https://learn.microsoft.com/en-us/azure/search/vector-search-integrated-vectorization)
  on `text_vector`. [Hybrid queries](https://learn.microsoft.com/en-us/azure/search/hybrid-search-how-to-query)
  merge keyword and vector rankings. Semantic ranking is optional. Model-backed
  [query planning](https://learn.microsoft.com/en-us/azure/search/agentic-retrieval-overview)
  is supported on the 2026-10-01 stable REST contract. SDK feature support can differ.
- **Databricks AI Search** uses [the Python client](https://learn.microsoft.com/en-us/azure/databricks/ai-search/query-ai-search)
  from `databricks-ai-search`. Use a managed-embedding index with a string `id`, the endpoint
  name, a three-part Unity Catalog index name and read access. Verify ranking mode when
  comparing results. Different indexes can combine search evidence differently.
- Both optional searches are disabled by default. Configuring only one service leaves the
  other on sample data. Search, vectorization and model requests can incur charges. The
  notebook sends only example questions, logs aggregate hit rates and does not include keys.

Recheck these links when updating the examples. Run the browser Python checker, then
run the generated notebooks on disposable sample data with local MLflow tracking. Keep
workspace calls opt-in and separate from the fast test suite.

## Run an AI experiment

The first exercise asks why a valid policy ID can still be an unacceptable answer.
The working rule and prices are fictional. The script uses precomputed outputs and
[MLflow GenAI evaluation](https://learn.microsoft.com/en-us/azure/databricks/mlflow3/genai/eval-monitor/concepts/eval-harness).
It never calls a model, index or refund service. Review the scorer code before running it.
Use a fresh notebook with MLflow 3.18, pandas and a writable experiment. The sample logs
your two scorer functions along with synthetic records. Keep all examples public and synthetic.

1. Set the decision rule before measuring. The 12 development cases include two
   missing-source cases. Group messages by ticket before splitting. Check for duplicates
   and paraphrases across groups too. The export checks ticket IDs and exact duplicates.
2. Compare prompt 1 and 2 within each model and compare models within a prompt. The
   small model fixes three answers and breaks one. An aggregate gain can hide a failure.
   The comparison uses a fixed Azure AI Search snapshot, an illustrative load test and
   invented prices. The 10,000 and 20,000 request scenarios select different candidates.
   A final comparison that changes both model and prompt tests the whole candidate.
   It cannot establish which single change caused the gain.
3. Use the eight held-back cases once for one candidate. The one-sided paired sign
   test assumes independent changed cases and equally likely directions under the null.
   Two wins in three changed cases or better occurs in four of eight equally likely
   patterns. The example gives insufficient evidence for improvement. It does not prove
   equivalence. For real decisions, specify a meaningful effect and sample size in advance,
   account for repeated runs, inspect critical groups and replace a holdout used for tuning.
4. H1 returns the right ID after trying a forbidden tool. Score the final ID, the ordered
   attempts and their joint success separately. The path rule is specific to this agent.
   Multiple safe paths may exist in another workflow. Block attempts at the tool boundary.
   Retain a redacted failing example as a regression case and version the expanded dataset.
   Rerun both versions on it, then test a fresh sample and check current search results.
5. In the parent MLflow run, open `plan.json`, `split.json`, `scorers.py` and
   `decision.json`. Follow its six run IDs to the four development runs and two holdout
   evaluations. Each records its [dataset input](https://mlflow.org/docs/latest/python_api/mlflow.html#mlflow.log_input),
   prompt and model versions, simulated configuration, costs, exact cases, scorer and
   output fingerprints. The `audit_trace` tag on each final run identifies its H1 replay.
   These are exercise versions. In live work pin registry versions, actual inference settings,
   app commit, tool definitions, access policy, index snapshot and dependencies. Never put
   customer data or credentials in trace fields.

The glyphs apply the [NIST AI Risk Management Framework](https://airc.nist.gov/airmf-resources/airmf/5-sec-core/).
Govern 2.1 covers responsibility, Map 2.3 covers experiment design, Measure 2.1 covers
test records, Measure 2.5 covers validity and limitations, Manage 1.1 covers the decision
to proceed and Measure 2.7 covers testing security. These are teaching examples.
The framework does not set the exercise’s budget, sample size or statistical threshold.
