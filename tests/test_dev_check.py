"""Routine edits keep integration runs opt-in. The full check remains unfiltered."""

from pathlib import Path
from types import SimpleNamespace

import pytest
import typer

from drill import cli, tutor
from drill.content import build


def test_checks_load_the_app_beside_the_tests():
    root = Path(__file__).resolve().parents[1]
    assert cli.PROJECT_ROOT == root
    assert Path(build.__file__).resolve() == root / "src/drill/content/build.py"


@pytest.mark.parametrize("all_tests,ui", [(False, False), (False, True), (True, False)])
def test_check_selects_the_requested_suite(monkeypatch, all_tests, ui):
    calls = []

    def capture(command, **kwargs):
        calls.append(command)
        return SimpleNamespace(returncode=0)

    monkeypatch.setattr(build, "main", lambda args: 0)
    monkeypatch.setattr(tutor, "write_map", lambda: None)
    monkeypatch.setattr(cli.subprocess, "run", capture)
    with pytest.raises(typer.Exit) as result:
        cli.dev_check_cmd(all_tests=all_tests, ui=ui)
    assert result.value.exit_code == 0
    command, = calls
    selection = command[command.index("-q") + 1:]
    if all_tests:
        assert selection == []
    elif ui:
        assert "tests/test_journey.py" in selection and "tests/test_ios.py" in selection
        assert "tests/test_scrub.py" in selection
        assert all((cli.PROJECT_ROOT / path).is_file() for path in selection)
    else:
        assert selection == ["-m", "not slow and not mlflow"]


def test_ui_only_and_all_are_mutually_exclusive():
    with pytest.raises(typer.BadParameter):
        cli.dev_check_cmd(all_tests=True, ui=True)
