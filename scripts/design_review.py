"""Compare the public course with the reference gallery using a disposable local server."""
import os
import socket
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import uvicorn

from drill.server.api import create_app
from drill.server.router import ModelRouter
from drill.server.store import DocStore


def main() -> int:
    os.environ.update(DRILL_TRACING="0", DRILL_RETRIEVAL="off", DRILL_CONTENT_PACKS="", DRILL_TEAM_SUMMARIES="0")
    with tempfile.TemporaryDirectory() as directory, socket.socket() as sock, ThreadPoolExecutor(1) as pool:
        sock.bind(("127.0.0.1", 0))
        host, port = sock.getsockname()
        store = DocStore(f"sqlite:///{Path(directory) / 'review.db'}")
        app = create_app(store, ModelRouter(None, None, store), with_mcp=False, host=host, port=port)
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        running = pool.submit(server.run, sockets=[sock])
        try:
            while not server.started:
                if running.done():
                    running.result()
                    raise RuntimeError("The design preview did not start")
                time.sleep(.05)
            script = Path(__file__).with_name("screenshots.mjs")
            return subprocess.run(["node", str(script), f"http://{host}:{port}", "--review"], check=False).returncode
        finally:
            server.should_exit = True


if __name__ == "__main__":
    raise SystemExit(main())
