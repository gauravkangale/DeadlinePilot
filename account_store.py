"""Account-private storage and Firebase identity verification for the local server."""
import base64
from contextlib import closing
import json
import math
import os
import sqlite3
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

CONFIG = json.loads((Path(__file__).parent / "firebase-config.json").read_text())
PROJECT = CONFIG["projectId"]
MAX_BYTES = 700_000
MAX_EVENTS = 5000
DEFAULT_STORE = Path.home() / "Library" / "Application Support" / "DeadlinePilot" / "accounts.sqlite3"

class AuthError(Exception): pass
class AuthUnavailable(Exception): pass
class RevisionConflict(Exception): pass

def verify_identity(authorization):
    """Ask Firebase's official Identity Toolkit to validate the bearer ID token.
    Only after authenticated lookup succeeds inspect its signed project/provider claims.
    No admin credential or unverified client UID is accepted.
    """
    if not isinstance(authorization, str) or not authorization.startswith("Bearer "):
        raise AuthError("Sign in with Google to continue.")
    token = authorization[7:]
    if not token or len(token) > 12000 or token.count(".") != 2:
        raise AuthError("Sign in with Google to continue.")
    try:
        encoded = token.split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)))
        header64 = token.split(".")[0]
        header = json.loads(base64.urlsafe_b64decode(header64 + "=" * (-len(header64) % 4)))
        now = time.time()
        uid = claims["sub"]
        if (header.get("alg") != "RS256" or not header.get("kid") or
            claims.get("aud") != PROJECT or claims.get("iss") != "https://securetoken.google.com/" + PROJECT or
            not isinstance(uid, str) or not 1 <= len(uid) <= 128 or
            claims.get("firebase", {}).get("sign_in_provider") != "google.com" or claims.get("email_verified") is not True or
            not all(isinstance(claims.get(k), (int, float)) and not isinstance(claims.get(k), bool) and math.isfinite(claims[k]) for k in ("exp","iat","auth_time")) or
            claims["exp"] <= now or claims["iat"] > now + 30 or claims["auth_time"] > now + 30):
            raise AuthError("Sign in with Google to continue.")
    except (TypeError, AttributeError, KeyError, ValueError):
        raise AuthError("Sign in with Google to continue.") from None
    request = Request("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + quote(CONFIG["apiKey"], safe=""),
                      data=json.dumps({"idToken":token}).encode(), headers={"Content-Type":"application/json"}, method="POST")
    try:
        with urlopen(request, timeout=10) as response:
            account = json.load(response)["users"][0]
    except HTTPError as exc:
        status=exc.code
        exc.close()
        if status in (400,401,403,404): raise AuthError("Google session invalid or authentication not configured.") from None
        raise AuthUnavailable("Could not verify your account. Try again.") from None
    except (URLError, TimeoutError, ValueError, KeyError, IndexError):
        raise AuthUnavailable("Could not verify your account. Try again.") from None
    if (account.get("localId") != uid or account.get("disabled") is True or account.get("emailVerified") is not True or
        not any(p.get("providerId") == "google.com" for p in account.get("providerUserInfo", []))):
        raise AuthError("Google session invalid.")
    # Firebase accounts may revoke older sessions.
    try:
        if claims["auth_time"] < int(account.get("validSince", "0")):
            raise AuthError("Google session expired. Sign in again.")
    except (TypeError, ValueError):
        raise AuthError("Google session invalid.") from None
    return uid

def valid_date(value):
    if not isinstance(value, str): return False
    try:
        d = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return d.tzinfo is not None
    except ValueError: return False

def validate_events(data):
    if not isinstance(data, list) or len(data) > MAX_EVENTS: raise ValueError("Invalid event list.")
    ids = set()
    allowed = {"id","title","date","end","status","link","category","effort","priority","location","notes","createdAt","changedAt"}
    for event in data:
        if not isinstance(event,dict) or set(event)-allowed: raise ValueError("Invalid event.")
        for key, limit in {"id":200,"title":100,"category":100,"link":4096,"location":160,"notes":10000}.items():
            item=event.get(key,"")
            if not isinstance(item,str) or len(item)>limit or key in ("id","title") and not item.strip(): raise ValueError("Invalid event text.")
        if event["id"] in ids: raise ValueError("Duplicate event ID.")
        ids.add(event["id"])
        if event.get("status") not in ("active","completed","deleted") or not valid_date(event.get("date")): raise ValueError("Invalid event date or status.")
        for key in ("end","createdAt","changedAt"):
            if event.get(key) is not None and not valid_date(event[key]): raise ValueError("Invalid event date.")
        if event.get("end") and datetime.fromisoformat(event["end"].replace("Z","+00:00")) <= datetime.fromisoformat(event["date"].replace("Z","+00:00")): raise ValueError("End must follow start.")
        if event.get("link"):
            url=urlparse(event["link"])
            if url.scheme not in ("http","https") or not url.netloc: raise ValueError("Invalid link.")
        effort=event.get("effort",0); priority=event.get("priority",3)
        if isinstance(effort,bool) or not isinstance(effort,(int,float)) or not math.isfinite(effort) or not 0<=effort<=100 or isinstance(priority,bool) or not isinstance(priority,int) or not 1<=priority<=5: raise ValueError("Invalid event estimate.")
    payload=json.dumps(data,ensure_ascii=False,separators=(",",":"),allow_nan=False)
    if len(payload.encode()) > MAX_BYTES: raise ValueError("Workspace exceeds its private storage size limit.")
    return payload

def _open_store():
    path = Path(os.environ.get("DP_ACCOUNT_STORE", str(DEFAULT_STORE)))
    path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    path.parent.chmod(0o700)
    fd = os.open(path, os.O_CREAT | os.O_RDWR, 0o600)
    os.close(fd)
    path.chmod(0o600)
    connection = sqlite3.connect(path, timeout=5)
    connection.execute("PRAGMA secure_delete=ON")
    connection.execute("CREATE TABLE IF NOT EXISTS workspaces(uid TEXT PRIMARY KEY, revision INTEGER NOT NULL, events TEXT NOT NULL)")
    connection.execute("CREATE TABLE IF NOT EXISTS cloud_migrations(uid TEXT PRIMARY KEY, revision INTEGER NOT NULL)")
    connection.commit()
    return connection

def load_events(uid):
    with closing(_open_store()) as conn, conn:
        row=conn.execute("SELECT revision, events FROM workspaces WHERE uid=?", (uid,)).fetchone()
    return {"revision":row[0],"events":json.loads(row[1])} if row else {"revision":0,"events":[]}

def save_events(uid, revision, events):
    if isinstance(revision,bool) or not isinstance(revision,int) or revision<0: raise ValueError("Invalid revision.")
    payload=validate_events(events)
    with closing(_open_store()) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        if conn.execute("SELECT 1 FROM cloud_migrations WHERE uid=?", (uid,)).fetchone(): raise RevisionConflict()
        row=conn.execute("SELECT revision FROM workspaces WHERE uid=?", (uid,)).fetchone()
        current=row[0] if row else 0
        if current!=revision: raise RevisionConflict()
        next_revision=current+1
        conn.execute("INSERT INTO workspaces(uid,revision,events) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET revision=excluded.revision,events=excluded.events",(uid,next_revision,payload))
        conn.commit()
    return {"revision":next_revision}


def load_migration(uid):
    """Read only this authenticated account's remaining local migration source."""
    with closing(_open_store()) as conn, conn:
        if conn.execute("SELECT 1 FROM cloud_migrations WHERE uid=?", (uid,)).fetchone():
            return {"pending": False}
        row=conn.execute("SELECT revision,events FROM workspaces WHERE uid=?", (uid,)).fetchone()
        if not row:
            return {"pending": False}
        return {"pending": True, "revision": row[0], "events": json.loads(row[1])}

def finish_migration(uid, revision):
    if isinstance(revision,bool) or not isinstance(revision,int) or revision<0:
        raise ValueError("Invalid revision.")
    with closing(_open_store()) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        row=conn.execute("SELECT revision FROM workspaces WHERE uid=?", (uid,)).fetchone()
        if not row or row[0]!=revision:
            raise RevisionConflict()
        conn.execute("INSERT OR IGNORE INTO cloud_migrations(uid,revision) VALUES(?,?)",(uid,revision))
    return {"migrated": True}
