import unittest
from server import compute
from agent import dt,plan
from pathlib import Path
from unittest.mock import patch
import agent, json
class WebTests(unittest.TestCase):
    def test_plan_payload(self):
        result=compute({"tasks":[{"name":"Demo","deadline":"2027-01-01T19:00:00+05:30","hours":4}], "now":"2027-01-01T16:00:00+05:30","hours":3,"days":1})
        self.assertEqual(result["allocated_hours"],2)
        self.assertEqual(result["blocked"][0]["hours_missing"],2)
    def test_duplicates_rejected(self):
        task={"name":"Demo","deadline":"2027-01-01T19:00:00+05:30","hours":1}
        with self.assertRaises(ValueError): plan([task,task],dt("2027-01-01T16:00:00+05:30"))
    def test_untrusted_gateway_rejected(self):
        obj={"match":"connected","connector":{"gateway_base_url":"http://example.com/v1/gateway/cohere/test"}}
        with patch("agent.subprocess.run") as mocked,patch("agent.urllib.request.urlopen") as network:
            mocked.return_value.stdout=json.dumps(obj)
            with self.assertRaises(RuntimeError):agent.connector_summary({"schedule":[],"blocked":[]})
            network.assert_not_called()
    def test_title_anonymized(self):
        result=compute({"tasks":[{"name":"Private title","deadline":"2027-01-01T19:00:00+05:30","hours":4}], "now":"2027-01-01T16:00:00+05:30","hours":3,"days":1})
        obj={"match":"connected","connector":{"gateway_base_url":"http://sprite.internal/v1/gateway/cohere/test"}}
        with patch("agent.subprocess.run") as mocked,patch("agent.urllib.request.urlopen") as network,patch("agent.json.load") as response:
            mocked.return_value.stdout=json.dumps(obj);response.return_value={"message":{"content":[{"type":"text","text":"Start Task 1"}]}}
            advice=agent.connector_summary(result)
            req=network.call_args.args[0]
            self.assertNotIn(b"Private title",req.data);self.assertIn(b"Task 1",req.data)
            self.assertIn("Private title",advice)

class HttpTests(unittest.TestCase):
    def setUp(self):
        from server import ThreadingHTTPServer, Handler
        import threading
        self.server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
        self.worker=threading.Thread(target=self.server.serve_forever,daemon=True)
        self.worker.start()
        self.base=f"http://127.0.0.1:{self.server.server_port}"
    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.worker.join(timeout=2)
    def test_http_routes_and_rejections(self):
        from urllib.request import urlopen,Request
        from urllib.error import HTTPError
        for path in ("/","/style.css","/app.js","/contact-pixel-mask.svg","/health"):
            with urlopen(self.base+path,timeout=3) as response:
                self.assertEqual(response.status,200);self.assertTrue(response.read())
                self.assertEqual(response.headers["X-Content-Type-Options"],"nosniff")
        data={"tasks":[{"name":"Demo","deadline":"2027-01-01T19:00:00+05:30","hours":4}],"now":"2027-01-01T16:00:00+05:30","hours":3,"days":1}
        def call(path,body,headers=None):
            return urlopen(Request(self.base+path,data=json.dumps(body).encode(),headers=headers or {"Content-Type":"application/json"}),timeout=3)
        with call("/api/plan",data) as response:
            result=json.load(response);self.assertEqual(result["allocated_hours"],2)
            self.assertTrue(result["schedule"][0]["start"].endswith("+05:30"))
        with self.assertRaises(HTTPError) as ctx:call("/api/explain",data)
        self.assertEqual(ctx.exception.code,400);ctx.exception.close()
        with self.assertRaises(HTTPError) as ctx:call("/api/plan",data,{"Content-Type":"application/json","Sec-Fetch-Site":"cross-site"})
        self.assertEqual(ctx.exception.code,403);ctx.exception.close()
if __name__=="__main__": unittest.main()
