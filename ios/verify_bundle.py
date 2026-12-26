"""Check an assembled Daily Drill .app before installation or upload. Never echo matched bytes."""

import json
import re
import sys
from pathlib import Path

PRIVATE = re.compile(
    rb"sk-ant-[A-Za-z0-9_-]{16,}|sk-proj-[A-Za-z0-9_-]{16,}|"
    rb"-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|dapi[0-9a-f]{32}\b"
)
HOST = re.compile(r"(?=.{1,253}\Z)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}")  # as in prepare.py
FORBIDDEN = {".key", ".pem", ".p12", ".p8", ".xcconfig"}


def verify(app: Path) -> None:
    if not (app / "Course/index.html").is_file() or not (app / "DailyDrill").is_file():
        raise ValueError("Expected an assembled Daily Drill iPhone app.")
    gateway = None
    config = app / "Coach.json"
    if config.exists():
        data = json.loads(config.read_text(encoding="utf-8"))
        client, gateway = data.get("client"), data.get("gateway")
        if not (set(data) == {"client", "lessons"} and re.fullmatch(r"clid_[A-Za-z0-9]{24}", str(client))
                or set(data) == {"gateway", "lessons"} and HOST.fullmatch(str(gateway))):
            raise ValueError("Unexpected coach configuration. Use only a gateway host name or a public app integration ID.")
    for path in app.rglob("*"):
        if not path.is_file():
            continue
        content = path.read_bytes()
        if (path.suffix.lower() in FORBIDDEN or path.name.startswith(".env")
                or path.name in {"CoachClient.txt", "CoachGateway.txt"} or PRIVATE.search(content)):
            raise ValueError("Possible credential in the app. Check the build inputs before sharing.")
        if "Course" in path.relative_to(app).parts and (b"clid_" in content or gateway and gateway.encode() in content):
            raise ValueError("App registration or gateway address found inside the web content.")


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
    print("Checked the iPhone bundle for key files, common credential formats and web configuration.")
