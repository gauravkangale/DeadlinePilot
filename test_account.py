import base64,json,os,tempfile,time,unittest
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from unittest.mock import patch
from threading import Thread
from account_store import verify_identity, AuthError, AuthUnavailable, PROJECT, load_events
from server import Handler,ThreadingHTTPServer

def encode(data):
    return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")

def token(uid="uid-A", **changes):
    now=int(time.time())
    claims={"sub":uid,"aud":PROJECT,"iss":"https://securetoken.google.com/"+PROJECT,"iat":now-1,"exp":now+600,"auth_time":now-1,"email_verified":True,"firebase":{"sign_in_provider":"google.com"}}
    claims.update(changes)
    return encode({"alg":"RS256","kid":"synthetic-test-key"})+"."+encode(claims)+".synthetic-signature"

def account(uid):
    return {"users":[{"localId":uid,"emailVerified":True,"providerUserInfo":[{"providerId":"google.com"}],"validSince":"0"}]}

def event(id="work", title="Private A"):
    return {"id":id,"title":title,"date":"2027-01-04T10:00:00.000Z","end":None,"status":"active","link":"","category":"Deadline","effort":0,"priority":3,"location":"","notes":"","createdAt":"2026-12-30T07:00:00.000Z","changedAt":None}

class IdentityTests(unittest.TestCase):
    def test_identity_uses_google_lookup(self):
        with patch("account_store.urlopen") as lookup,patch("account_store.json.load",return_value=account("uid-A")):
            self.assertEqual(verify_identity("Bearer "+token()),"uid-A")
            request=lookup.call_args.args[0]
            self.assertTrue(request.full_url.startswith("https://identitytoolkit.googleapis.com/v1/accounts:lookup?"))
            self.assertEqual(json.loads(request.data)["idToken"],token())
    def test_invalid_claims_never_reach_lookup(self):
        for changes in [{"aud":"foreign"},{"iss":"https://example.test"},{"email_verified":False},{"firebase":{"sign_in_provider":"password"}},{"exp":0},{"iat":time.time()+600},{"auth_time":time.time()+600}]:
            with self.subTest(changes=changes),patch("account_store.urlopen") as lookup:
                with self.assertRaises(AuthError):verify_identity("Bearer "+token(**changes))
                lookup.assert_not_called()
    def test_invalid_lookup_not_authenticated(self):
        with patch("account_store.urlopen") as lookup:
            lookup.side_effect=HTTPError("https://example.test",400,"invalid",{},None)
            with self.assertRaises(AuthError):verify_identity("Bearer "+token())
    def test_mismatched_uid_disabled_and_revoked(self):
        for result in [account("uid-B"),{"users":[{"localId":"uid-A","emailVerified":True,"disabled":True}]},{"users":[{"localId":"uid-A","emailVerified":True,"providerUserInfo":[{"providerId":"google.com"}],"validSince":str(int(time.time())+100)}]}]:
            with patch("account_store.urlopen"),patch("account_store.json.load",return_value=result):
                with self.assertRaises(AuthError):verify_identity("Bearer "+token())
    def test_missing_and_forged_token(self):
        for value in [None,"", "Basic fake","Bearer not-a-token"]:
            with self.assertRaises(AuthError):verify_identity(value)

class PrivateHTTPTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.store=Path(self.tmp.name)/"private"/"accounts.sqlite3"
        self.env=patch.dict(os.environ,{"DP_ACCOUNT_STORE":str(self.store)})
        self.env.start()
        # Mock only the trusted external verification service, not API auth guards or DB.
        def identity(header):
            if header=="Bearer synthetic-A":return "uid-A"
            if header=="Bearer synthetic-B":return "uid-B"
            raise AuthError("Sign in.")
        self.mock=patch("server.verify_identity",side_effect=identity);self.mock.start()
        self.server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
        self.thread=Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
        self.url="http://127.0.0.1:"+str(self.server.server_port)+"/api/account/events"
    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.thread.join();self.mock.stop();self.env.stop();self.tmp.cleanup()
    def call(self,who=None,data=None,more=None):
        headers=dict(more or {})
        if who:headers["Authorization"]="Bearer synthetic-"+who
        if data is not None:headers["Content-Type"]="application/json"
        req=Request(self.url,data=json.dumps(data).encode() if data is not None else None,headers=headers,method="PUT" if data is not None else "GET")
        try:
            with urlopen(req,timeout=3) as response:return response.status,json.load(response),response.headers
        except HTTPError as response:
            with response:return response.code,json.load(response),response.headers
    def test_account_isolation_and_logout(self):
        self.assertEqual(self.call()[0],401)
        self.assertEqual(self.call(None,{"revision":0,"events":[event()]})[0],401)
        self.assertEqual(self.call("A")[1],{"revision":0,"events":[]})
        self.assertEqual(self.call("A",{"revision":0,"events":[event()]})[:2],(200,{"revision":1}))
        self.assertEqual(self.call("B")[1],{"revision":0,"events":[]})
        self.assertEqual(self.call("B",{"revision":0,"events":[event("b","Private B")]})[:2],(200,{"revision":1}))
        self.assertEqual(self.call("A")[1]["events"][0]["title"],"Private A")
        self.assertEqual(self.call("B")[1]["events"][0]["title"],"Private B")
        self.assertEqual(self.call()[0],401)
        self.assertEqual(self.call("A")[2]["Cache-Control"],"no-store")
        self.assertEqual(self.store.stat().st_mode & 0o777,0o600)
        self.assertEqual(self.store.parent.stat().st_mode & 0o777,0o700)
    def test_forced_uid_conflict_and_cross_site(self):
        self.assertEqual(self.call("A",{"uid":"uid-B","revision":0,"events":[event()]})[0],400)
        self.assertEqual(self.call("A",{"revision":0,"events":[event()]})[0],200)
        self.assertEqual(self.call("A",{"revision":0,"events":[]})[0],409)
        self.assertEqual(self.call("A",more={"Sec-Fetch-Site":"cross-site"})[0],403)
        self.assertEqual(self.call("A",more={"Origin":"https://evil.example"})[0],403)
        self.assertEqual(load_events("uid-A")["revision"],1)
    def test_cloud_migration_is_private_and_one_time(self):
        self.assertEqual(self.call("A",{"revision":0,"events":[event()]})[:2],(200,{"revision":1}))
        original=self.url
        self.url=original.replace("/events","/migration")
        self.assertEqual(self.call()[0],401)
        self.assertEqual(self.call("B")[1],{"pending":False})
        self.assertEqual(self.call("A")[1]["events"],[event()])
        self.assertEqual(self.call("A",{"revision":0})[0],409)
        self.assertEqual(self.call("A",{"revision":1,"uid":"uid-B"})[0],400)
        self.assertEqual(self.call("A",{"revision":1})[:2],(200,{"migrated":True}))
        self.assertEqual(self.call("A")[1],{"pending":False})
        self.assertEqual(self.call("B")[1],{"pending":False})
        self.url=original
        self.assertEqual(self.call("A",{"revision":1,"events":[]})[0],409)
        self.assertEqual(self.call("A")[1]["events"],[event()])
    def test_data_validation(self):
        for data in [[event(),event()],[dict(event(),link="javascript:alert(1)")],[dict(event(),end="2026-12-30T07:00:00.000Z")],[dict(event(),title="")],[dict(event(),uid="uid-B")],[dict(event(),date="2027-02-31")]]:
            self.assertEqual(self.call("A",{"revision":0,"events":data})[0],400)
        self.assertEqual(self.call("A")[1],{"revision":0,"events":[]})
if __name__=="__main__":unittest.main()
