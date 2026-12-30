"""Owner-controlled, double-opt-in newsletter. No credentials in the repository."""
from pathlib import Path
import os, re, sqlite3, time, json, secrets, hashlib, ssl, smtplib, tempfile
from datetime import datetime, timezone
from contextlib import closing
from email.message import EmailMessage
from urllib.parse import urlparse
from newsletter_welcome import render_welcome

SENDER = "writtenby.grvua@gmail.com"
APP_DIR = Path.home() / "Library" / "Application Support" / "DeadlinePilot"
DEFAULT_STORE = APP_DIR / "newsletter.sqlite3"
DEFAULT_CONFIG = APP_DIR / "newsletter-mail.json"
EMAIL = re.compile(r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?\.[A-Za-z]{2,63}$")
TOKEN = re.compile(r"^[A-Za-z0-9_-]{40,100}$")
def normalize_email(value):
    if not isinstance(value, str) or len(value) > 254: raise ValueError("Enter a valid email address.")
    value = value.strip().lower()
    if not EMAIL.fullmatch(value) or ".." in value or value.startswith(".") or ".@" in value: raise ValueError("Enter a valid email address.")
    return value

def connect():
    path = Path(os.environ.get("DP_NEWSLETTER_STORE", str(DEFAULT_STORE)))
    path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    fd = os.open(path, os.O_CREAT | os.O_RDWR, 0o600); os.close(fd); path.chmod(0o600)
    con = sqlite3.connect(path, timeout=5)
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA secure_delete=ON")
    con.execute("CREATE TABLE IF NOT EXISTS subscribers(email TEXT PRIMARY KEY, consent_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','verified','unsubscribed')))")
    con.execute("CREATE TABLE IF NOT EXISTS mail_tokens(digest TEXT PRIMARY KEY,email TEXT NOT NULL REFERENCES subscribers(email) ON DELETE CASCADE,kind TEXT NOT NULL CHECK(kind IN ('confirm','unsubscribe')),expires INTEGER,created INTEGER NOT NULL)")
    con.execute("CREATE INDEX IF NOT EXISTS mail_tokens_email ON mail_tokens(email,kind)")
    con.execute("CREATE TABLE IF NOT EXISTS mail_attempts(email TEXT PRIMARY KEY,last_attempt INTEGER NOT NULL)")
    con.execute("CREATE TABLE IF NOT EXISTS campaign_deliveries(campaign TEXT NOT NULL,email TEXT NOT NULL,sent_at INTEGER NOT NULL,PRIMARY KEY(campaign,email))")
    con.commit()
    return con

def valid_base(base):
    u=urlparse(base)
    if u.scheme=='http' and u.netloc in ('localhost:8087','127.0.0.1:8087') and u.path in ('','/') and not u.query and not u.fragment:return base.rstrip('/')
    if u.scheme=='https' and u.netloc=='dp.grvua.me' and u.path in ('','/') and not u.query and not u.fragment:return base.rstrip('/')
    raise ValueError("Use the local preview address or approved hosted DeadlinePilot domain.")

def config_path():return Path(os.environ.get("DP_NEWSLETTER_CONFIG",str(DEFAULT_CONFIG)))
def config():
    path=config_path()
    if not path.exists():return None
    if path.stat().st_mode & 0o077:raise ValueError("Mail configuration is not private.")
    info=json.loads(path.read_text())
    if info.get("sender")!=SENDER:raise ValueError("Invalid sender.")
    return {"sender":SENDER,"password":info["password"],"base":valid_base(info["base"])}

def smtp_login(password):
    smtp=smtplib.SMTP_SSL("smtp.gmail.com",465,timeout=15,context=ssl.create_default_context())
    try:smtp.login(SENDER,password)
    except Exception:smtp.close();raise
    return smtp

def configure(password,base="http://localhost:8087"):
    password=password.replace(" ","")
    if len(password)!=16 or not password.isalnum():raise ValueError("Enter a 16-character Google app password.")
    base=valid_base(base)
    with smtp_login(password):pass
    path=config_path();path.parent.mkdir(parents=True,mode=0o700,exist_ok=True)
    fd,tmp=tempfile.mkstemp(dir=path.parent,prefix=".newsletter-")
    try:
        os.fchmod(fd,0o600)
        with os.fdopen(fd,"w") as f:json.dump({"sender":SENDER,"password":password,"base":base},f)
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)

def issue(con,email,kind):
    token=secrets.token_urlsafe(32)
    expires=int(time.time())+86400 if kind=="confirm" else None
    con.execute("INSERT INTO mail_tokens VALUES(?,?,?,?,?)",(hashlib.sha256(token.encode()).hexdigest(),email,kind,expires,int(time.time())))
    return token

def action_url(conf,kind,token):return conf["base"]+"/newsletter#"+kind+"="+token

def message(to,subject,body,unsubscribe=None):
    if not isinstance(subject,str) or not 1<=len(subject.strip())<=180 or "\r" in subject or "\n" in subject:raise ValueError("Invalid announcement subject.")
    if not isinstance(body,str) or not 1<=len(body.strip())<=20000:raise ValueError("Invalid announcement body.")
    msg=EmailMessage();msg["From"]="DeadlinePilot <"+SENDER+">";msg["To"]=to;msg["Reply-To"]=SENDER;msg["Subject"]=subject
    if unsubscribe:
        msg["List-Unsubscribe"]="<"+unsubscribe+">"
        body+= "\n\nYou received this because you confirmed your DeadlinePilot subscription.\nUnsubscribe: "+unsubscribe
    msg.set_content(body)
    return msg

def send(conf,msg):
    with smtp_login(conf["password"]) as smtp:smtp.send_message(msg)

def subscribe(email, consent):
    if consent is not True:raise ValueError("Please choose to subscribe to email updates.")
    email=normalize_email(email); now=int(time.time()); conf=config()
    with closing(connect()) as con,con:
        row=con.execute("SELECT status FROM subscribers WHERE email=?",(email,)).fetchone()
        if not row:con.execute("INSERT INTO subscribers VALUES(?,?,'pending')",(email,datetime.now(timezone.utc).isoformat()))
        elif row[0]=='unsubscribed':con.execute("UPDATE subscribers SET status='pending',consent_at=? WHERE email=?",(datetime.now(timezone.utc).isoformat(),email))
        elif row[0]=='verified':return {"message":"If this address needs confirmation, check your inbox."}
        if not conf:return {"message":"Subscription saved locally. Gmail delivery is not configured in this preview."}
        previous=con.execute("SELECT last_attempt FROM mail_attempts WHERE email=?",(email,)).fetchone()
        if previous and now-previous[0]<900:return {"message":"If this address needs confirmation, check your inbox."}
        con.execute("INSERT INTO mail_attempts VALUES(?,?) ON CONFLICT(email) DO UPDATE SET last_attempt=excluded.last_attempt",(email,now))
        token=issue(con,email,"confirm")
    try:
        text,html=render_welcome(action_url(conf,"confirm",token),os.environ.get("DP_WELCOME_VERSION","v3"))
        welcome=message(email,"Thanks for subscribing | GRVUA",text)
        welcome.add_alternative(html,subtype="html")
        send(conf,welcome)
    except Exception:
        # Allow a retry if sending failed; do not expose mail credentials or other subscribers.
        with closing(connect()) as con,con:con.execute("DELETE FROM mail_attempts WHERE email=? AND last_attempt=?",(email,now))
        raise RuntimeError("Confirmation email could not be sent. Please try again later.") from None
    return {"message":"If this address needs confirmation, check your inbox for the welcome email."}

def apply_token(kind,token):
    if kind not in ("confirm","unsubscribe") or not isinstance(token,str) or not TOKEN.fullmatch(token):raise ValueError("Invalid or expired link.")
    digest=hashlib.sha256(token.encode()).hexdigest()
    with closing(connect()) as con,con:
        row=con.execute("SELECT email,kind,expires FROM mail_tokens WHERE digest=?",(digest,)).fetchone()
        if not row or row[1]!=kind or row[2] is not None and row[2]<int(time.time()):raise ValueError("Invalid or expired link.")
        if kind=="confirm":
            updated=con.execute("UPDATE subscribers SET status='verified' WHERE email=? AND status='pending'",(row[0],)).rowcount
            if not updated:raise ValueError("Invalid or expired link.")
            con.execute("DELETE FROM mail_tokens WHERE email=? AND kind='confirm'",(row[0],))
            return {"message":"Thank you! Your DeadlinePilot email subscription is confirmed."}
        con.execute("UPDATE subscribers SET status='unsubscribed' WHERE email=?",(row[0],))
        con.execute("DELETE FROM mail_tokens WHERE email=?",(row[0],))
        return {"message":"You have unsubscribed. You will not receive further newsletters."}
def counts():
    with closing(connect()) as con:return dict(con.execute("SELECT status, COUNT(*) FROM subscribers GROUP BY status"))
def recipient_count():
    return counts().get("verified",0)

def broadcast(subject,body,confirm=False,max_batch=100):
    # Identical retries skip already sent messages. Only verified opt-ins are eligible.
    campaign=hashlib.sha256((subject+"\0"+body).encode()).hexdigest()
    with closing(connect()) as con:
        recipients=[r[0] for r in con.execute("SELECT email FROM subscribers WHERE status='verified' AND NOT EXISTS(SELECT 1 FROM campaign_deliveries d WHERE d.campaign=? AND d.email=subscribers.email) ORDER BY email",(campaign,))]
    message("preview@example.invalid",subject,body)
    if not confirm:return {"eligible":len(recipients),"sent":0}
    if len(recipients)>max_batch:raise ValueError("Too many recipients for a single local batch; use a dedicated mail provider.")
    conf=config()
    if not conf:raise ValueError("Configure Gmail before broadcasting.")
    sent=0
    for email in recipients:
        with closing(connect()) as con,con:
            if not con.execute("SELECT 1 FROM subscribers WHERE email=? AND status='verified'",(email,)).fetchone():continue
            token=issue(con,email,"unsubscribe")
        send(conf,message(email,subject,body,action_url(conf,"unsubscribe",token)))
        with closing(connect()) as con,con:con.execute("INSERT OR IGNORE INTO campaign_deliveries VALUES(?,?,?)",(campaign,email,int(time.time())))
        sent+=1
    return {"eligible":len(recipients),"sent":sent}
