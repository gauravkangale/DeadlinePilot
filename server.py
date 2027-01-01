"""Private, dependency-free web entry point for DeadlinePilot on a Sprite."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json, time, os, threading
from collections import deque
from agent import plan, dt, connector_summary
from assistant_api import respond as assistant_respond, validate as assistant_validate
from newsletter import subscribe, apply_token
from account_store import verify_identity, load_events, save_events, load_migration, finish_migration, AuthError, AuthUnavailable, RevisionConflict, MAX_BYTES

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
        self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'self'; script-src 'self' https://apis.google.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://www.googleapis.com https://apis.google.com; frame-src https://grv-dp.firebaseapp.com https://accounts.google.com; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        self.end_headers()

    def respond(self, status, payload):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.response_headers(status, "application/json; charset=utf-8", len(data))
        self.wfile.write(data)

    def do_GET(self):
        allowed = {"/":("index.html","text/html; charset=utf-8"), "/app.js":("app.js","text/javascript; charset=utf-8"),
                   "/style.css":("style.css","text/css; charset=utf-8"), "/assistant-core.js":("assistant-core.js","text/javascript; charset=utf-8"), "/assistant.js":("assistant.js","text/javascript; charset=utf-8"), "/contact-pixel-mask.svg":("contact-pixel-mask.svg","image/svg+xml"), "/auth-client.bundle.js":("auth-client.bundle.js","text/javascript; charset=utf-8")}
        if self.path == "/newsletter":
            data=(ROOT/"newsletter-action.html").read_bytes();self.response_headers(200,"text/html; charset=utf-8",len(data));self.wfile.write(data);return
        if self.path == "/newsletter-action.js":
            data=(ROOT/"newsletter-action.js").read_bytes();self.response_headers(200,"text/javascript; charset=utf-8",len(data));self.wfile.write(data);return
        if self.path in ("/api/account/events", "/api/account/migration"):
            return self.account_route(False)
        if self.path == "/health":
            return self.respond(200, {"status":"ok","agent":"DeadlinePilot"})
        if self.path not in allowed:
            return self.respond(404, {"error":"Not found"})
        name, typ = allowed[self.path]
        data = (ROOT/name).read_bytes()
        self.response_headers(200, typ, len(data))
        self.wfile.write(data)

    def account_route(self, write):
        if self.headers.get("Sec-Fetch-Site") not in (None, "same-origin", "none"):
            return self.respond(403, {"error":"Cross-site requests rejected"})
        origin=self.headers.get("Origin")
        if origin and origin != "http://" + self.headers.get("Host",""):
            return self.respond(403, {"error":"Cross-site requests rejected"})
        try:
            uid=verify_identity(self.headers.get("Authorization"))
            if not write:
                return self.respond(200, load_migration(uid) if self.path == "/api/account/migration" else load_events(uid))
            if self.headers.get("Content-Type","").split(";")[0] != "application/json":
                return self.respond(415, {"error":"JSON required"})
            length=int(self.headers.get("Content-Length","0"))
            if not 1<=length<=MAX_BYTES+4096: return self.respond(413, {"error":"Workspace too large or empty."})
            payload=json.loads(self.rfile.read(length))
            if self.path == "/api/account/migration":
                if not isinstance(payload,dict) or set(payload)!={"revision"}: raise ValueError("Invalid migration payload.")
                return self.respond(200,finish_migration(uid,payload["revision"]))
            if not isinstance(payload,dict) or set(payload)!={"revision","events"}:
                raise ValueError("Invalid workspace payload.")
            return self.respond(200,save_events(uid,payload["revision"],payload["events"]))
        except AuthError as exc: return self.respond(401,{"error":str(exc)})
        except AuthUnavailable as exc: return self.respond(503,{"error":str(exc)})
        except RevisionConflict: return self.respond(409,{"error":"Schedule changed elsewhere. Refresh before editing."})
        except (ValueError,TypeError): return self.respond(400,{"error":"Invalid workspace data."})
        except OSError: return self.respond(503,{"error":"Account storage is unavailable."})
        except Exception: return self.respond(500,{"error":"Account storage is unavailable."})

    def do_PUT(self):
        if self.path not in ("/api/account/events", "/api/account/migration"): return self.respond(404,{"error":"Not found"})
        return self.account_route(True)

    def newsletter_route(self):
        if self.headers.get("Sec-Fetch-Site") not in (None, "same-origin", "none"):
            return self.respond(403, {"error":"Cross-site requests rejected"})
        origin = self.headers.get("Origin")
        if origin and origin != "http://" + self.headers.get("Host",""):
            return self.respond(403, {"error":"Cross-site requests rejected"})
        if self.headers.get("Content-Type","").split(";")[0] != "application/json":
            return self.respond(415, {"error":"JSON required"})
        try:
            length = int(self.headers.get("Content-Length","0"))
            if not 1 <= length <= 1024:
                return self.respond(413, {"error":"Invalid subscription request"})
            payload = json.loads(self.rfile.read(length))
            if self.path == "/api/newsletter/action":
                if not isinstance(payload,dict) or set(payload)!={"kind","token"}:raise ValueError("Invalid request.")
                return self.respond(200,apply_token(payload["kind"],payload["token"]))
            if not isinstance(payload, dict) or set(payload) != {"email","consent"}:
                raise ValueError("Invalid subscription request.")
            return self.respond(200, subscribe(payload["email"],payload["consent"]))
        except (ValueError,TypeError):
            return self.respond(400, {"error":"Enter a valid email and consent to updates."})
        except Exception:
            return self.respond(503, {"error":"Subscription storage unavailable."})

    def do_POST(self):
        if self.path in ("/api/newsletter/subscribe","/api/newsletter/action"):
            return self.newsletter_route()
        if self.path not in ("/api/plan", "/api/explain", "/api/assistant"):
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
            if self.path == "/api/assistant":
                assistant_validate(payload)
                if os.environ.get("DP_ASSISTANT_CONNECTOR")!="1": return self.respond(503, {"error":"AI runs on the Fly Sprite preview."})
                if not allow_explanation(): return self.respond(429, {"error":"Free AI usage limit reached."})
                try: return self.respond(200,assistant_respond(payload))
                except Exception: return self.respond(503, {"error":"Connector unavailable. Local schedule remains available."})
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
