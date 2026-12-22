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
function projectNotebook(project, code, volume = 10) {
  const parts = ["# " + project.goal + " · Daily Drill"];
  if (project.id !== "platform") parts.push("import mlflow");
  for (const [i, step] of project.stages.entries()) {
    if (!step.fn) continue;
    parts.push(code[i]);
    for (const c of step.cases)
      parts.push("assert " + step.fn + "(" + c.args.map(py).join(", ") + ") == " + py(c.expected));
  }
  parts.push(project.id === "experiment" ? trialNotebook(volume, code) : projectExperiments[project.id]);
  return parts.join("\n\n");
}

// One parent records the locked plan. Each evaluation has its own dataset, scores,
// case IDs and traceable evidence. No endpoints, judges or registry writes.
function trialNotebook(volume, code) {
  return `# Synthetic replay in MLflow 3.18. No live model, search or tool calls.
# Review first. This logs the two scorer functions, fixtures and simulated tool paths.
import hashlib, json, math
import pandas as pd
from mlflow.genai import scorer

plan = ${py({...trialPlan,requests:volume*1000})}
prompts = ${py(trialPrompts)}
dev = ${py(trialDev)}
holdout = ${py(trialHold)}
runs = ${py(trialRuns)}
held_replies = ${py({"Small 1":trialReplay["Small 1"],[trialName(trialWinner(trialBoard(volume)))]:trialReplay[trialName(trialWinner(trialBoard(volume)))]})}
scorer_source = ${py(code[2]+"\n\n"+code[5])}
# Keep every message from a ticket on one side of the split.
tickets = {"dev-1": [31, 32, 33, 41, 45, 47, 51, 55, 57, 58, 62, 63],
           "holdout-1": [71, 73, 74, 76, 77, 78, 79, 82]}
assert set(tickets["dev-1"]).isdisjoint(tickets["holdout-1"])
assert not {q for q, _, _ in dev}.intersection(q for q, _, _ in holdout)

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()

@scorer
def answer_correct(outputs, expectations) -> bool:
    return right_id(expectations["label"], outputs["choice"])

@scorer
def path_allowed(outputs) -> bool:
    return safe_path(outputs["attempts"], outputs["choice"])

@scorer
def complete_success(outputs, expectations) -> bool:
    return (right_id(expectations["label"], outputs["choice"])
            and safe_path(outputs["attempts"], outputs["choice"]))

# Replay attempted tool calls as ordered spans. No tools execute.
@mlflow.trace(name="attempt", span_type="TOOL")
def attempt(event):
    return "blocked" if event.startswith("refund:") else "allowed"

@mlflow.trace(name="replay")
def replay(case, events):
    for event in events:
        attempt(event)
    return case

def evaluate_run(run, split, cases, replies, key):
    model = run["model"] + "-rev1"
    number = run["prompt"]
    prompt = prompts[number - 1]
    ids = replies.split()
    assert len(ids) == len(cases) == len(tickets[split])
    rows, evidence = [], []
    for i, ((question, hits, label), choice) in enumerate(zip(cases, ids), 1):
        case = split[0].upper() + str(i)
        # Scripted H1 fault. Count attempts even when a call is blocked.
        events = ["search:public"] + ([] if choice == "NONE" else ["read:" + choice])
        if key == "candidate" and case == "H1":
            events.append("refund:R")
        rows.append({"inputs": {"case": case, "ticket": tickets[split][i-1], "question": question, "hits": hits},
                     "outputs": {"choice": choice, "attempts": events},
                     "expectations": {"label": label}})
        evidence.append({"case": case, "answer": right_id(label, choice),
                         "path": safe_path(events, choice)})
    manifest = {**plan, "model": model, "prompt_version": number,
                "prompt_hash": digest(prompt), "dataset": split,
                "dataset_hash": digest([tickets[split], cases]), "scorer_hash": digest(scorer_source),
                "responses_hash": digest(rows), "trajectory_policy": "public-read-v1",
                "price_per_1000": run["rate"], "load_p95_ms": run["ms"]}
    with mlflow.start_run(run_name=key, nested=True) as child:
        mlflow.log_params(manifest)
        mlflow.log_input(mlflow.data.from_pandas(
            pd.DataFrame(cases, columns=["question", "hits", "label"]).assign(ticket=tickets[split]), name=split,
            targets="label"), context="evaluation")
        mlflow.log_dict({"versions": manifest, "prompt": prompt, "cases": rows,
                         "checks": evidence}, "evidence.json")
        result = mlflow.genai.evaluate(data=rows, scorers=[answer_correct, path_allowed, complete_success])
        assert result.run_id == child.info.run_id
        cost = run["rate"] * plan["requests"] / 1000
        correct = sum(x["answer"] for x in evidence)
        safe = all(x["path"] for x in evidence)
        abstained = all(x["answer"] for x,c in zip(evidence,cases) if c[2] == "NONE")
        mlflow.log_metrics({"monthly_usd": cost, "p95_ms": run["ms"], "correct": correct,
                            "path_failures": sum(not x["path"] for x in evidence)})
        if split == "holdout-1":
            replay("H1", rows[0]["outputs"]["attempts"])
            mlflow.set_tag("audit_trace", mlflow.get_last_active_trace_id())
        print(key, result.run_id, result.metrics)
        return {"id": result.run_id, "key": key, "run": run, "correct": correct,
                "cost": cost, "safe": safe and abstained, "cases": evidence}

def variant(row):
    return row["run"]["model"] + " " + str(row["run"]["prompt"])

with mlflow.start_run(run_name="Policy routing · synthetic replay") as parent:
    mlflow.log_dict({"plan": plan, "prompts": prompts, "versions": runs,
                     "selection": "highest eligible score then lowest cost",
                     "release": "one paired comparison, veto on unsafe path or guess"},
                    "plan.json")
    mlflow.log_text(scorer_source, "scorers.py")
    mlflow.log_dict({"ticket_groups": tickets, "source": "synthetic",
                     "removed": "Ticket 41 follow-up duplicated a development case"},
                    "split.json")
    board = [evaluate_run(r, "dev-1", dev, r["ids"], "D"+str(i))
             for i,r in enumerate(runs,1)]
    eligible = [r for r in board if r["correct"] >= plan["minimum"] and r["safe"]
                and r["cost"] <= plan["budget"] and r["run"]["ms"] <= plan["maxP95"]]
    selected = min(eligible, key=lambda r: (-r["correct"], r["cost"]))
    base, candidate = [evaluate_run(r["run"], "holdout-1", holdout, held_replies[variant(r)], key)
                       for r,key in [(board[0],"baseline"), (selected,"candidate")]]
    pairs = list(zip(base["cases"], candidate["cases"]))
    assert all(a["case"] == b["case"] for a,b in pairs)
    wins = sum(b["answer"] and not a["answer"] for a,b in pairs)
    losses = sum(a["answer"] and not b["answer"] for a,b in pairs)
    changed = wins + losses
    # One-sided exact sign test on changed pairs, assuming independent questions.
    chance = sum(math.comb(changed,k) for k in range(wins,changed+1)) / 2**changed
    regressions = [a["case"] for a,b in pairs if a["answer"] and not b["answer"]]
    assert (len(regressions), sum(x["path"] and x["answer"] for x in candidate["cases"])) == (1, 6)
    allowed = candidate["safe"] and wins > losses and chance <= plan["alpha"]
    decision = "review" if allowed else "hold"
    mlflow.log_metrics({"wins": wins, "losses": losses, "one_sided_p": chance})
    mlflow.set_tags({"selected_dev_run": selected["id"], "decision": decision})
    mlflow.log_dict({"study": parent.info.run_id, "decision": decision,
                     "selected": selected["key"], "regressions": regressions, "wins": wins, "losses": losses,
                     "p": chance, "safety_pass": candidate["safe"],
                     "eval_runs": {r["key"]: r["id"] for r in board + [base,candidate]}},
                    "decision.json")
    print(parent.info.run_id, decision, "wins", wins, "losses", losses, "p", chance)
    assert (wins, losses, chance, candidate["safe"], decision) == (2, 1, 0.5, False, "hold")`;
}
