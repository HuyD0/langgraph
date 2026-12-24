"""The music (page/music.js): off until asked for, quiet in lessons, and never downloaded unless it is on."""

from __future__ import annotations

import json
import re
import shutil
import subprocess

import pytest
from fastapi.testclient import TestClient

from drill.content.build import PAGE_PARTS, page_source
from drill.server.api import create_app
from drill.server.bank import Bank
from drill.server.router import ModelRouter
from drill.server.store import DocStore

CLIPS = ("calm", "done")


def test_music_plays_only_when_on_and_only_on_home_and_the_first_finish():
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    src = (PAGE_PARTS / "music.js").read_text(encoding="utf-8")
    rule = src[src.index("function musicWants("):src.index("function musicState(")]
    cases = [
        ({"on": False, "view": "home", "scene": True}, ""),
        ({"on": True, "view": "home", "scene": True}, "calm"),
        ({"on": True, "view": "home", "scene": False}, ""),  # Quick practice is drawn on Home and has no scene
        ({"on": True, "view": "", "scene": True}, ""),  # a lesson
        ({"on": True, "view": "done", "finished": True, "scene": True}, "done"),
        ({"on": True, "view": "done", "finished": False, "scene": True}, ""),  # a lesson done again
        ({"on": True, "view": "home", "scene": True, "hidden": True}, ""),
    ]
    script = rule + f"\nconsole.log(JSON.stringify({json.dumps([c for c, _ in cases])}.map(musicWants)));"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-800:]
    assert json.loads(out.stdout) == [want for _, want in cases]


def test_music_is_off_until_the_learner_turns_it_on():
    page = page_source()
    assert 'store.get(MUSIC_KEY) === "on"' in page
    assert '<button data-music-pick="off" aria-pressed="true">' in page


def test_the_single_page_carries_the_clips_and_the_server_sends_them_apart(tmp_path):
    store, bank = DocStore(f"sqlite:///{tmp_path / 'm.db'}"), Bank.load()
    assert page_source().count("data:audio/mp4;base64,") == len(CLIPS)
    client = TestClient(create_app(store=store, router=ModelRouter(None, None, store), bank=bank, with_mcp=False))
    page = client.get("/").text
    assert "data:audio/mp4" not in page
    keys = re.findall(r'"music/([0-9a-f]{64})\.m4a"', page)
    assert len(set(keys)) == len(CLIPS)
    for key, name in zip(keys, CLIPS, strict=True):
        clip = client.get(f"/music/{key}.m4a")
        assert clip.headers["content-type"] == "audio/mp4" and "immutable" in clip.headers["cache-control"]
        assert clip.content == (PAGE_PARTS / f"music-{name}.m4a").read_bytes()
    assert client.get("/music/unknown.m4a").status_code == 404


def test_a_stop_during_the_fade_in_only_gets_quieter_and_a_finish_plays_once():
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    src = (PAGE_PARTS / "music.js").read_text(encoding="utf-8")
    code = src[src.index("function musicStop("):src.index("async function musicPlay(")]
    script = """
      const MUSIC_LEVEL = .36, MUSIC_FADE = .25, log = [];
      const gain = { gain: { cancelScheduledValues: t => log.push("cancel"), setValueAtTime: v => log.push(+v.toFixed(3)), setTargetAtTime: v => log.push(v) } };
      const MUSIC = { ctx: { currentTime: 10.5 }, finished: true, now: { name: "done", source: { stop() {} }, gain, at: 10, rise: 1 } };
    """ + code + "\nmusicStop(); console.log(JSON.stringify([log, MUSIC.finished, MUSIC.now]));"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-800:]
    assert json.loads(out.stdout) == [["cancel", .18, 0], False, None]
