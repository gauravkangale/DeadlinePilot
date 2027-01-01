import unittest
from assistant_api import validate, sanitize
class AssistantApiTest(unittest.TestCase):
    def setUp(self):
        self.p={"question":"When is my hackathon?","events":[{"ref":0,"title":"Fly Hack-mas","date":"2027-01-02T13:29:00+05:30"}],"now":"2027-01-01T20:00:00+05:30","timezone":"Asia/Kolkata","consent":True}
    def test_validate(self):
        self.assertEqual(validate(self.p),self.p)
    def test_no_consent(self):
        with self.assertRaises(ValueError):validate({**self.p,"consent":False})
    def test_no_unexpected_fields(self):
        with self.assertRaises(ValueError):validate({**self.p,"password":"fake"})
    def test_refs(self):
        r=sanitize({"mode":"lookup","refs":[0,99,0,True],"draft":None,"message":""},self.p)
        self.assertEqual(r["refs"],[0]);self.assertIsNone(r["draft"])
    def test_draft_link_untrusted(self):
        r=sanitize({"mode":"capture","refs":[],"draft":{"title":"Review","date":"2027-01-02T18:00:00+05:30","link":"https://untrusted.test"}},self.p)
        self.assertEqual(r["draft"]["link"],"")
    def test_reject_naive_date(self):
        with self.assertRaises(ValueError):sanitize({"mode":"capture","draft":{"title":"Review","date":"2027-01-02T18:00:00"}},self.p)
    def test_invalid_refs(self):
        with self.assertRaises(ValueError):sanitize({"mode":"lookup","refs":"0"},self.p)
if __name__=="__main__":unittest.main()
