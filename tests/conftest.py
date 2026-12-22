"""Shared test fixtures.

Note what is *not* here: no Spark, no Databricks Connect, no cloud client of any
kind. The previous version of this file raised ImportError unless
``databricks-connect`` was installed, which meant `pytest` failed before
collecting a single test. A test suite you cannot run is not a test suite.

Every test in this project runs offline, with no credentials.
"""

from __future__ import annotations

import os
import re
from contextlib import nullcontext
from pathlib import Path

import pytest

from drill.config import DrillSettings, LLMSettings
from drill.deps import Deps
from drill.graph import build_drill_graph
from drill.progress import ProgressStore


class FakeChatModel:
    """A chat model that never touches the network.

    Records the messages it was sent so tests can assert on what the tutor
    actually asked, and returns canned replies in order (repeating the last one
    once they run out).
    """

    def __init__(self, replies: list[str] | None = None):
        self.replies = list(replies or ["a canned tutor reply"])
        self.calls: list[list] = []

    def invoke(self, messages, *args, **kwargs):
        self.calls.append(messages)
        index = min(len(self.calls) - 1, len(self.replies) - 1)

        class _Response:
            content = self.replies[index]

        return _Response()

    @property
    def last_prompt(self) -> str:
        """Everything sent in the most recent call, flattened to text."""
        return "\n".join(str(getattr(m, "content", m)) for m in self.calls[-1])


@pytest.fixture
def fake_model() -> FakeChatModel:
    return FakeChatModel()


@pytest.fixture
def progress_path(tmp_path: Path) -> Path:
    return tmp_path / "progress.json"


@pytest.fixture
def store(progress_path: Path) -> ProgressStore:
    return ProgressStore(progress_path)


@pytest.fixture
def settings(progress_path: Path) -> DrillSettings:
    """Settings that never read the real environment."""
    return DrillSettings(
        llm=LLMSettings(),
        max_attempts=3,
        sandbox_timeout=15,
        progress_path=progress_path,
        mlflow_tracking_uri=None,
        mlflow_experiment="test",
    )


@pytest.fixture
def deps(fake_model: FakeChatModel, settings: DrillSettings, store: ProgressStore) -> Deps:
    return Deps(chat_model=fake_model, settings=settings, progress=store)


@pytest.fixture
def graph():
    return build_drill_graph()


@pytest.fixture(autouse=True)
def _isolate_env(monkeypatch: pytest.MonkeyPatch, request: pytest.FixtureRequest):
    """Stop a developer's real Azure variables from leaking into tests.

    Without this, running the suite on a machine that has AZURE_OPENAI_API_KEY set
    would exercise different code paths than CI, which is exactly the kind of
    "works on my machine" that wastes an afternoon.
    """
    for var in (
        "AZURE_OPENAI_ENDPOINT", "AZURE_INFERENCE_ENDPOINT", "AZURE_AI_ENDPOINT",
        "AZURE_OPENAI_DEPLOYMENT", "AZURE_OPENAI_DEPLOYMENT_NAME", "AZURE_INFERENCE_MODEL",
        "AZURE_OPENAI_API_KEY", "AZURE_INFERENCE_CREDENTIAL", "AZURE_FOUNDRY_FLAVOUR",
        "AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET",
        "OLLAMA_MODEL", "OLLAMA_BASE_URL", "MLFLOW_GATEWAY_ENDPOINT", "MLFLOW_GATEWAY_URL",
        "DRILL_MAX_ATTEMPTS", "DRILL_SANDBOX_TIMEOUT", "DRILL_PROGRESS_PATH",
        "MLFLOW_TRACKING_URI", "MLFLOW_EXPERIMENT_NAME", "MLFLOW_EXPERIMENT_ID", "DRILL_MLFLOW_EXPERIMENT",
        "MLFLOW_CLAUDE_TRACING_ENABLED",  # set by `mlflow autolog claude` for Claude Code sessions
    ):
        monkeypatch.delenv(var, raising=False)
    # Scripted CLI and graph tests only need the inline prompts and a fake learner.
    # Keep them out of the local registry and tracking store, even with MLflow installed.
    if request.node.get_closest_marker("mlflow") is None:
        monkeypatch.setattr("drill.prompts.load_prompt", lambda registry_name, default: default)
        monkeypatch.setattr("drill.session.drill_run", lambda *args: nullcontext())
        monkeypatch.setattr("drill.session.log_session_metrics", lambda state: None)
    # Tracing stays off unless a test turns it on with a throwaway store; otherwise the
    # MCP tools would write their traces into the developer's real .drill/mlflow.db.
    from drill.server import observe

    monkeypatch.setenv("DRILL_TRACING", "0")
    monkeypatch.setattr(observe, "_default", {})
    # Retrieval stays off too, so a test server never embeds every lesson with the developer's Ollama;
    # tests/test_retrieve.py hands its servers a retriever with a fake embedding model.
    monkeypatch.setenv("DRILL_RETRIEVAL", "off")


@pytest.fixture(scope="session")
def nested_import() -> bool:
    """Only a subdirectory import leaves repository-level automation to a parent."""
    import subprocess

    root = Path(__file__).resolve().parents[1]
    prefix = subprocess.check_output(["git", "rev-parse", "--show-prefix"], cwd=root).strip()
    return bool(prefix) and not (root / ".github").exists()


# ---------- tests that need node ----------
# About twenty tests run the page's own script in node and skip when node is missing. A skip is easy to
# miss: `pytest -q` shows it as one "s". So a missing node is a failure where nobody is watching (CI
# sets CI=true), and a plain line at the end of the run everywhere else.
_NODE_SKIP = re.compile(r"\bnode\b", re.I)
_node_skips: list[str] = []


def node_is_required() -> bool:
    return os.environ.get("CI", "").lower() == "true"


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    report = outcome.get_result()
    if not report.skipped or hasattr(report, "wasxfail"):
        return
    reason = report.longrepr[2] if isinstance(report.longrepr, tuple) else str(report.longrepr)
    if not _NODE_SKIP.search(reason):
        return
    if node_is_required():
        report.outcome = "failed"
        report.longrepr = (f"{item.nodeid} needs node and was about to be skipped ({reason.removeprefix('Skipped: ')}). "
                           "CI=true, so a skipped page test is a failure: install Node 18 or newer on this runner.")
    else:
        _node_skips.append(item.nodeid)


def pytest_terminal_summary(terminalreporter):
    if _node_skips:
        terminalreporter.write_sep("=", "node is missing", yellow=True, bold=True)
        terminalreporter.write_line(
            f"Tests that run the page's own script were SKIPPED because node is not installed (or is too old): "
            f"{len(_node_skips)}. The page's logic was not checked. Install Node 18 or newer and run again. "
            "With CI=true these skips are failures.")
