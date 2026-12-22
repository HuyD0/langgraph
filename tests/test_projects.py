"""Project contracts. No network, model calls, MLflow tracking or learner files."""

import json
import shutil
import subprocess
from pathlib import Path

import pytest

from drill.content import build_data
from drill.content.build import page_source


@pytest.fixture(scope="module")
def projects():
    node = shutil.which("node")
    if node is None:
        pytest.skip("Node is needed to check the browser project data")
    page = page_source()
    parts = [
        page[page.index("function py(v)"):page.index("const short =")],
        page[page.index("function projectChoice("):page.index("function projectView(")],
        """
const result = PROJECTS.map(p => {
  const code = p.stages.map(step => step.solution);
  return {...p, notebook: projectNotebook(p, code)};
});
process.stdout.write(JSON.stringify(result));
""",
    ]
    # The page receives a fresh, in-memory store with deliberately malformed saved progress.
    parts.insert(0, """const store = {get: () => '{"last":"bogus","model":{"count":99,"code":{"2":42}}}'};""")
    parts.append("""
if (projectBook.last !== "" || projectBook.model.count !== 2) throw Error("Untrusted local progress");
""")
    result = subprocess.run([node, "-"], input="\n".join(parts), capture_output=True, encoding="utf-8", timeout=20)
    assert result.returncode == 0, result.stderr
    return json.loads(result.stdout)


def test_every_project_maps_to_the_course(projects):
    data = build_data()
    assert {p["id"] for p in projects} == {"facts", "experiment", "rag", "model", "release", "ops", "agent", "platform"}
    assert len(projects) == 8
    assert {m for p in projects for m in p["modules"]} == {m["id"] for m in data["modules"]}
    for project in projects:
        assert len(project["stages"]) == len(data["lifecycle"]) == 6
        for step in project["stages"]:
            assert step["lesson"] in data["lessons"]
            assert step["idea"] and step["task"] and step["clue"] and step["why"]
            if "options" in step:
                assert 0 <= step["answer"] < len(step["options"])
                assert len(set(step["options"])) == len(step["options"])
            else:
                assert len(step["cases"]) >= 3 and step["starter"] != step["solution"]


def test_notebook_handoff_is_ready_to_review(projects):
    for project in projects:
        code = project["notebook"]
        compile(code, project["id"], "exec")
        assert ("import mlflow" in code) == (project["id"] != "platform")
        for step in project["stages"]:
            if "solution" in step:
                assert step["solution"] in code
                assert f"assert {step['fn']}(" in code
    rag = next(p["notebook"] for p in projects if p["id"] == "rag")
    assert 'endpoint = ""' in rag and 'azure_url, azure_index = "", ""' in rag
    assert 'db_endpoint, db_index = "", ""' in rag
    assert "DefaultAzureCredential()" in rag and "hit_rate_at_2" in rag
    assert "api_key" not in rag and "DATABRICKS_TOKEN" not in rag


def test_projects_are_in_the_offline_source():
    root = Path(__file__).parents[1] / "src" / "drill" / "content" / "page"
    source = (root / "project.js").read_text(encoding="utf-8")
    assert "saveProgress(" not in source and "fetch(" not in source
    assert "projectStep(activeProject.id,projectIndex)" in source


def test_experiment_requires_paired_evidence_and_safe_actions(projects):
    experiment = next(p for p in projects if p["id"] == "experiment")
    source = experiment["notebook"]
    assert "mlflow.genai.evaluate" in source and "mlflow.log_input" in source
    assert "dataset_hash" in source and "prompt_hash" in source and "scorer_hash" in source
    assert "decision.json" in source and "audit_trace" in source
    assert "WorkspaceClient" not in source and "requests.post" not in source
    for step in experiment["stages"]:
        if "solution" in step:
            assert step["fn"] in {"right_id", "safe_path"}
    page = page_source()
    js = page[page.index("function projectChoice("):page.index("const projectExperiments = ")]
    js += """
const assert = require("node:assert/strict");
const check = trialCheck(1,{});
assert.equal(check.key, "split");
assert.equal(trialCheck(1,{split:true}), null);
assert.equal(trialCheck(3,{}).key,"regression");
assert.equal(trialCheck(3,{regression:true}),null);
assert.equal(trialRisks.length,6);
assert.equal(trialBatch(trialProject(10).stages[2]).cases.length,48);
for (const n of [10,20]) {
  const board = trialBoard(n), [one,two] = board, best = trialWinner(board);
  assert.deepEqual(board.map(r => r.correct),[8,10,11,12]);
  assert.deepEqual(one.passes.flatMap((ok,i)=>ok&&!two.passes[i]?[i+1]:[]),[10]);
  assert.equal(best.key,n===10 ? "D4" : "D2");
  assert.equal(trialProject(n).stages[3].answer,board.indexOf(best));
  const pairs = trialPairs(best);
  assert.deepEqual([-1,0,1].map(v=>pairs.filter(x=>x.result===v).length),[1,5,2]);
  assert.equal(pairs[0].before,pairs[0].after);
  assert.equal(pairs[0].after,pairs[0].expected);
  assert.equal(pairs.filter(x=>x.before===x.expected).length,6);
  assert.equal(pairs.filter(x=>x.after===x.expected).length,7);
}
"""
    result = subprocess.run([shutil.which("node"), "-"], input=js, capture_output=True,
                            encoding="utf-8", timeout=20)
    assert result.returncode == 0, result.stderr
