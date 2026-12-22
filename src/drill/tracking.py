"""MLflow: tracing what the tutor did, and tracking how you are improving.

Two separate things, often confused:

**Tracing** answers "what happened inside that session?" - every node, every model
call, every prompt and response, as a tree you can open in the MLflow UI. One call
to ``mlflow.langchain.autolog()`` gets this for the whole LangGraph app.

**Run tracking** answers "am I getting better?" - one MLflow run per drill session,
with params (which problem, which topic) and metrics (attempts, hints, solved,
seconds). Over weeks this becomes the chart that tells you which patterns you still
fumble, which is exactly what you want to know before an interview.

Everything degrades gracefully: with no tracking server reachable, practice still
works and you simply get no traces.
"""

from __future__ import annotations

import contextlib
from typing import Any, Iterator

from drill.config import DrillSettings, databricks_user, experiment_path, is_databricks_uri
from drill.problems import Problem
from drill.state import DrillState

def tracking_ui_command(*options: str) -> list[str]:
    """The command that starts MLflow's page of traces and runs (the tracking UI), as a list of words.

    This project installs ``mlflow-skinny``: MLflow's client and trace storage without the web
    page or its server. Those are only in the full ``mlflow`` package, so ``uvx`` runs that
    package in a separate, throwaway environment; nothing is added to this project's own install.
    The version is the installed ``mlflow-skinny`` one, so the page reads the store the same way
    the app wrote it. ``options`` are passed to ``mlflow ui`` as they are (``--port``,
    ``--backend-store-uri``). ``uv run drill tracing ui`` runs it.
    """
    from importlib.metadata import version

    return ["uvx", "--from", f"mlflow=={version('mlflow-skinny')}", "mlflow", "ui", *options]


def setup_tracing(settings: DrillSettings | None = None) -> bool:
    """Turn on MLflow tracing for LangGraph. Returns True if it took effect.

    ``mlflow.langchain.autolog()`` is the only instrumentation this app needs -
    it captures LangGraph node execution and model calls on its own. There is
    deliberately no ``@mlflow.trace`` on the nodes: adding one would produce a
    duplicate span for every node autolog already records.
    """
    settings = settings or DrillSettings.from_env()

    try:
        import mlflow

        if settings.mlflow_tracking_uri:
            mlflow.set_tracking_uri(settings.mlflow_tracking_uri)
        experiment = settings.mlflow_experiment
        if is_databricks_uri(settings.mlflow_tracking_uri):
            experiment = experiment_path(experiment, settings.mlflow_tracking_uri,
                                         databricks_user(settings.mlflow_tracking_uri))
        mlflow.set_experiment(experiment)
        mlflow.langchain.autolog()
        _patch_graph_lifecycle_hooks()
        return True
    except Exception:
        return False


def _patch_graph_lifecycle_hooks() -> None:
    """Give MLflow's tracer no-op ``on_interrupt`` / ``on_resume`` methods.

    autolog patches ``BaseCallbackManager.__init__`` to inject its tracer into every
    callback manager - including LangGraph's graph-lifecycle manager, which is meant
    to hold only ``GraphCallbackHandler``s. Every ``interrupt()`` then logs an
    ``AttributeError`` from the tracer. Harmless, but noisy mid-session.
    """
    from mlflow.langchain.langchain_tracer import MlflowLangchainTracer

    for name in ("on_interrupt", "on_resume"):
        if not hasattr(MlflowLangchainTracer, name):
            setattr(MlflowLangchainTracer, name, lambda self, event: None)


@contextlib.contextmanager
def drill_run(problem: Problem, settings: DrillSettings, thread_id: str) -> Iterator[Any]:
    """One MLflow run per practice session.

    Yields the active run, or ``None`` when MLflow is unavailable - so the caller
    writes the same code either way and never needs a tracking server to practise.
    """
    try:
        import mlflow
    except Exception:
        yield None
        return

    # Start the run on its own: if that fails, practise without one. The session itself
    # runs outside any try below, so its own errors (Ollama down, say) reach you as they
    # are, instead of being caught here and turned into a confusing RuntimeError.
    run = None
    try:
        run = mlflow.start_run(run_name=f"{problem.id}")
        mlflow.log_params(
            {
                "problem_id": problem.id,
                "topic": problem.topic,
                "difficulty": problem.difficulty,
                "pattern": problem.pattern,
                "max_attempts": settings.max_attempts,
            }
        )
        from drill import mlflow_names
        from drill.server.observe import app_version

        mlflow.set_tags({"thread_id": thread_id, "app": "daily-drill", **mlflow_names.context_tags(app_version())})
    except Exception:
        if run is not None:  # only end a run we started, never one that was already open
            _end_run_quietly("FAILED")
        yield None
        return

    status = "FINISHED"
    try:
        yield run
    except BaseException:
        status = "FAILED"
        raise
    finally:
        # A tracking failure must never cost you a practice session, even at the very end.
        _end_run_quietly(status)


def _end_run_quietly(status: str) -> None:
    try:
        import mlflow

        if mlflow.active_run() is not None:
            mlflow.end_run(status=status)
    except Exception:
        pass  # tracking is optional: never fail a practice session over closing a run


def log_session_metrics(state: DrillState) -> None:
    """Record the outcome of a finished session as MLflow metrics."""
    try:
        import mlflow

        if mlflow.active_run() is None:
            return

        result = state.get("result") or {}
        duration = state.get("finished_at", 0) - state.get("started_at", 0)
        mlflow.log_metrics(
            {
                "solved": float(bool(result.get("passed"))),
                "attempts": float(state.get("attempts", 0)),
                "hints_used": float(len(state.get("hints", []))),
                "cases_passed": float(result.get("passed_count", 0)),
                "cases_total": float(result.get("total", 0)),
                "duration_s": float(max(duration, 0.0)),
            }
        )
    except Exception:
        pass  # tracking is optional: a metric that fails to save must not fail the session


def tag_trace(thread_id: str, problem_id: str) -> None:
    """Stamp the current trace so you can filter traces by session and problem.

    Lets you run, for example::

        mlflow.search_traces(filter_string="metadata.`mlflow.trace.session` = '<id>'")
    """
    try:
        import mlflow

        mlflow.update_current_trace(
            metadata={"mlflow.trace.session": thread_id, "problem_id": problem_id}
        )
    except Exception:
        pass  # tracing is optional: an unstamped trace is better than a failed session
