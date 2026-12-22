// Plain text for a learner to review and paste into a Python notebook.
// No workspace client, secret, request or MLflow session runs in the browser.
const projectExperiments = {
  facts: `# One trial for each sample. Evaluate on the same questions next.
for prompt, correct, total in [("A", 8, 10), ("B", 18, 30)]:
    with mlflow.start_run(run_name="answer-check-" + prompt):
        mlflow.log_param("prompt", prompt)
        mlflow.log_metric("questions", total)
        mlflow.log_metric("correct_share", correct / total)`,
  model: `# Both training batches are separate from the labeled test mail.
test_mail = [(0, False), (3, False), (4, True), (6, True)]
for batch, real, spam in [("A", [0, 2], [4, 6]), ("B", [2, 4], [6, 8])]:
    with mlflow.start_run(run_name="spam-" + batch):
        mlflow.log_param("training_batch", batch)
        mlflow.log_param("test_set", "mail-v1")
        mlflow.log_param("cutoff", train(real, spam))
        labels = [(predict(real, spam, links), truth) for links, truth in test_mail]
        mlflow.log_metric("blocked_real", sum(p and not y for p, y in labels))
        mlflow.log_metric("missed_spam", sum(y and not p for p, y in labels))`,
  release: `# Sample review only. No registry writes or traffic changes.
for version, has_signature, errors in [(5, True, 1), (6, True, 4)]:
    with mlflow.start_run(run_name="review-v" + str(version)):
        mlflow.log_param("candidate_version", version)
        mlflow.log_param("test_batch", "100-real-messages")
        mlflow.log_metric("blocked_real", errors)
        mlflow.log_metric("eligible", int(eligible(has_signature, errors)))`,
  rag: `# Synthetic top-two document IDs from the same authorized collection.
# Replace both rankings with actual results for the same two questions.
rankings = {"Azure AI Search": [["R1", "D2"], ["D2", "R1"]],
            "Databricks AI Search": [["R1", "D2"], ["R1", "R0"]]}
expected = ["R1", "D2"]  # returns, delivery
questions = ["When can I return an item?", "How fast is delivery?"]

# Optional live comparison. Use only approved training indexes with the
# same synthetic policies and IDs. Each service can incur charges.
# Leave blank to use the example rankings. Never supply credentials here.
azure_url, azure_index = "", ""
db_endpoint, db_index = "", ""
if azure_url and azure_index:
    # azure-identity + azure-search-documents. Requires an authorized
    # Entra identity, an id field and a vectorizer on text_vector.
    from azure.identity import DefaultAzureCredential
    from azure.search.documents import SearchClient
    from azure.search.documents.models import VectorizableTextQuery

    search = SearchClient(azure_url, azure_index, DefaultAzureCredential())

    def azure_ids(q):
        vector = VectorizableTextQuery(text=q, k_nearest_neighbors=5, fields="text_vector")
        rows = search.search(search_text=q, vector_queries=[vector], select=["id"], top=2)
        return [row["id"] for row in rows]

    rankings["Azure AI Search"] = [azure_ids(q) for q in questions]

if db_endpoint and db_index:
    # databricks-ai-search. Use a managed-embedding index with an id column.
    from databricks.ai_search.client import AISearchClient

    index = AISearchClient().get_index(endpoint_name=db_endpoint, index_name=db_index)

    def db_ids(q):
        hits = index.similarity_search(query_text=q, columns=["id"],
                                       query_type="hybrid", num_results=2)
        return [row[0] for row in hits["result"].get("data_array", [])]

    rankings["Databricks AI Search"] = [db_ids(q) for q in questions]

live = {"Azure AI Search": bool(azure_url and azure_index),
        "Databricks AI Search": bool(db_endpoint and db_index)}
for service, results in rankings.items():
    with mlflow.start_run(run_name=service):
        mlflow.log_param("service", service)
        mlflow.log_param("source", "live" if live[service] else "sample")
        mlflow.log_param("question_set", "policies-v1")
        hits = [doc in row[:2] for doc, row in zip(expected, results)]
        mlflow.log_metric("hit_rate_at_2", sum(hits) / len(expected))

@mlflow.trace
def prepare(topic):
    return request(topic, {"returns": "R1: 14 days", "delivery": "D2: 2 days"})

print(prepare("returns"))
print(prepare("unknown"))

# Optional, billable. Use an approved chat endpoint in a workspace notebook.
# Leave blank to skip. Do not paste keys.
endpoint = ""
if endpoint:
    from databricks.sdk import WorkspaceClient
    from databricks.sdk.service.serving import ChatMessage, ChatMessageRole

    @mlflow.trace
    def answer(topic):
        prompt = prepare(topic)
        if prompt == "No source":
            return prompt
        response = WorkspaceClient().serving_endpoints.query(
            name=endpoint,
            messages=[ChatMessage(role=ChatMessageRole.USER, content=prompt)],
            max_tokens=100,
        )
        return response.choices[0].message.content

    print(answer("returns"))`,
  ops: `# Score example replies, with no model calls. One row is deliberately wrong.
from mlflow.genai import scorer

@scorer
def time_preserved(outputs, expectations) -> bool:
    return correct_time(expectations["time"], outputs["time"])

result = mlflow.genai.evaluate(
    data=[{"inputs": {"note": "Meet at 10 am"}, "outputs": {"time": "11 am"},
           "expectations": {"time": "10 am"}},
          {"inputs": {"note": "Meet at 2 pm"}, "outputs": {"time": "2 pm"},
           "expectations": {"time": "2 pm"}}],
    scorers=[time_preserved],
)
print(result.metrics)`,
  agent: `# Trace synthetic requests only. Never record real customer details.
@mlflow.trace
def respond(action, caller):
    return handle(action, caller, "Jo", "sent")

with mlflow.start_run(run_name="agent-safety"):
    outcomes = [respond("status", "Jo"), respond("refund", "Jo"),
                respond("status", "Sam")]
    mlflow.log_metric("denials", outcomes.count("denied"))
    assert outcomes == ["sent", "denied", "denied"]
    print(outcomes)`,
  platform: `# A local check. No connection to Terraform or your workspace.
for env, minutes in [("dev", 10), ("prod", 10), ("dev", 20)]:
    print(env, minutes, allowed(env, minutes))`
};
function projectNotebook(project, code) {
  const parts = ["# " + project.goal + " · Daily Drill"];
  if (project.id !== "platform") parts.push("import mlflow");
  for (const [i, step] of project.stages.entries()) {
    if (!step.fn) continue;
    parts.push(code[i]);
    for (const c of step.cases)
      parts.push("assert " + step.fn + "(" + c.args.map(py).join(", ") + ") == " + py(c.expected));
  }
  parts.push(projectExperiments[project.id]);
  return parts.join("\n\n");
}
