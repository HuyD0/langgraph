"""A stand-in for the model: answers any chat request with one fixed sentence, whole or streamed."""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TEXT = "A token is a small piece of text."
USAGE = {"prompt_tokens": 10, "completion_tokens": 8, "total_tokens": 18}


class Model(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        base = {"id": "1", "created": 0, "model": "stand-in"}
        self.send_response(200)
        if body.get("stream"):
            self.send_header("content-type", "text/event-stream")
            self.end_headers()
            for choices, usage in (
                ([{"index": 0, "delta": {"role": "assistant", "content": TEXT}, "finish_reason": None}], None),
                ([{"index": 0, "delta": {}, "finish_reason": "stop"}], None),
                ([], USAGE),
            ):
                chunk = {**base, "object": "chat.completion.chunk", "choices": choices, "usage": usage}
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
            self.wfile.write(b"data: [DONE]\n\n")
        else:
            message = {"index": 0, "message": {"role": "assistant", "content": TEXT}, "finish_reason": "stop"}
            self.send_header("content-type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({**base, "object": "chat.completion", "choices": [message], "usage": USAGE}).encode())


ThreadingHTTPServer(("0.0.0.0", 8000), Model).serve_forever()
