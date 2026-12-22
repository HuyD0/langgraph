"""Check an assembled Daily Drill .app before installation or upload. Never echo matched bytes."""

import json
import re
import sys
from pathlib import Path

PRIVATE = re.compile(
    rb"sk-ant-[A-Za-z0-9_-]{16,}|sk-proj-[A-Za-z0-9_-]{16,}|"
    rb"-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|dapi[0-9a-f]{32}\b"
)
FORBIDDEN = {".key", ".pem", ".p12", ".p8", ".xcconfig"}


def verify(app: Path) -> None:
    if not (app / "Course/index.html").is_file() or not (app / "DailyDrill").is_file():
        raise ValueError("Expected an assembled Daily Drill iPhone app.")
    config = app / "Coach.json"
    if config.exists():
        data = json.loads(config.read_text(encoding="utf-8"))
        if set(data) != {"client", "lessons"} or not re.fullmatch(r"clid_[A-Za-z0-9]{24}", data["client"]):
            raise ValueError("Unexpected coach configuration. Use only a public app integration ID.")
    for path in app.rglob("*"):
        if not path.is_file():
            continue
        content = path.read_bytes()
        if (path.suffix.lower() in FORBIDDEN or path.name.startswith(".env")
                or path.name == "CoachClient.txt" or PRIVATE.search(content)):
            raise ValueError("Possible credential in the app. Check the build inputs before sharing.")
        if "Course" in path.relative_to(app).parts and b"clid_" in content:
            raise ValueError("App registration found inside the web content.")


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
    print("Checked the iPhone bundle for key files, common credential formats and web configuration.")
