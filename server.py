"""Private, dependency-free web entry point for DeadlinePilot on a Sprite."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json, time, os, threading
from collections import deque
from agent import plan, dt, connector_summary

ROOT = Path(__file__).resolve().parent
REQUEST_LIMIT = 50_000
WINDOW = 3600
MAX_CALLS = 5
calls = deque()
lock = threading.Lock()

def allow_explanation():
    now = time.monotonic()
    with lock:
        while calls and calls[0] <= now-WINDOW:
            calls.popleft()
        if len(calls) >= MAX_CALLS or calls and now-calls[-1] < 8:
            return False
        calls.append(now)
        return True

def compute(payload):
    if not isinstance(payload, dict):
        raise ValueError("Expected a JSON object")
    return plan(payload["tasks"], dt(payload["now"]), int(payload["hours"]), int(payload["days"]))

class Handler(BaseHTTPRequestHandler):
    def response_headers(self, status, typ, length):
        self.send_response(status)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        self.end_headers()

    def respond(self, status, payload):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.response_headers(status, "application/json; charset=utf-8", len(data))
        self.wfile.write(data)

    def do_GET(self):
        allowed = {"/":("index.html","text/html; charset=utf-8"), "/app.js":("app.js","text/javascript; charset=utf-8"),
                   "/style.css":("style.css","text/css; charset=utf-8")}
        if self.path == "/health":
            return self.respond(200, {"status":"ok","agent":"DeadlinePilot"})
        if self.path not in allowed:
            return self.respond(404, {"error":"Not found"})
        name, typ = allowed[self.path]
        data = (ROOT/name).read_bytes()
        self.response_headers(200, typ, len(data))
        self.wfile.write(data)

    def do_POST(self):
        if self.path not in ("/api/plan", "/api/explain"):
            return self.respond(404, {"error":"Not found"})
        if self.headers.get("Content-Type","").split(";")[0] != "application/json":
            return self.respond(415, {"error":"JSON required"})
        if self.headers.get("Sec-Fetch-Site") not in (None, "same-origin", "none"):
            return self.respond(403, {"error":"Cross-site requests rejected"})
        try:
            length = int(self.headers.get("Content-Length","0"))
            if not 1 <= length <= REQUEST_LIMIT:
                return self.respond(413, {"error":"Request too large or empty"})
            payload = json.loads(self.rfile.read(length))
            result = compute(payload)
        except (KeyError, TypeError, ValueError, OverflowError, AttributeError):
            return self.respond(400, {"error":"Check task names, dates, hours and priorities. Use unique names."})
        if self.path == "/api/plan":
            return self.respond(200, result)
        if payload.get("explain") is not True:
            return self.respond(400, {"error":"Explicit AI opt-in required"})
        if not allow_explanation():
            return self.respond(429, {"error":"AI request limit reached. Your plan still works offline."})
        try:
            advice = connector_summary(result)
        except Exception:
            return self.respond(503, {"error":"AI connector unavailable. Your computed schedule is still valid."})
        return self.respond(200, {"advice":advice, "provider":"Cohere via Fly Sprites"})
    def log_message(self, fmt, *args):
        # Never record task contents, names, or request bodies.
        pass

if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT","8080"))
    print(f"DeadlinePilot on {host}:{port}", flush=True)
    ThreadingHTTPServer((host, port), Handler).serve_forever()
