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
