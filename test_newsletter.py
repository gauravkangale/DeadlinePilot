import os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from newsletter import subscribe, counts, apply_token, broadcast, connect
from urllib.parse import urlparse, parse_qs

class NewsletterTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.db=Path(self.tmp.name)/"newsletter.sqlite3"
        self.env=patch.dict(os.environ,{"DP_NEWSLETTER_STORE":str(self.db),"DP_NEWSLETTER_CONFIG":str(Path(self.tmp.name)/"mail.json")});self.env.start()
    def tearDown(self):self.env.stop();self.tmp.cleanup()
    def test_consent_and_dedup(self):
        for email,consent in [("bad",True),("a@example.com",False),("a@example.com\nBcc: x@y.com",True)]:
            with self.assertRaises(ValueError):subscribe(email,consent)
        self.assertIn("saved locally",subscribe("Example@EXAMPLE.COM",True)["message"])
        subscribe("example@example.com",True)
        self.assertEqual(counts(),{"pending":1})
        self.assertEqual(self.db.stat().st_mode&0o777,0o600)
    def test_double_opt_in_broadcast_and_unsubscribe(self):
        conf={"sender":"writtenby.grvua@gmail.com","password":"TEST","base":"http://localhost:8087"}
        messages=[]
        with patch("newsletter.config",return_value=conf),patch("newsletter.send",side_effect=lambda c,m:messages.append(m)):
            subscribe("one@example.com",True);subscribe("one@example.com",True)
            self.assertEqual(len(messages),1)
            self.assertIn("Thanks for subscribing",messages[0]["Subject"])
            html=messages[0].get_body(preferencelist=("html",)).get_content()
            self.assertIn(".confirm-cta:hover",html)
            self.assertIn("Good to have",html)
            self.assertIn("CONFIRM SUBSCRIPTION",html)
            self.assertNotIn("01 / PROJECTS",html)
            self.assertNotIn("[ SUBSCRIPTION ]",html)
            self.assertIn("NOTES FROM GAURAV",html)
            self.assertEqual(broadcast("Hello","News"),{"eligible":0,"sent":0})
            link=next(l for l in messages[0].get_body(preferencelist=("plain",)).get_content().splitlines() if l.startswith("http"))
            token=parse_qs(urlparse(link).fragment)["confirm"][0]
            apply_token("confirm",token)
            self.assertEqual(broadcast("Hello","News"),{"eligible":1,"sent":0})
            self.assertEqual(broadcast("Hello","News",confirm=True),{"eligible":1,"sent":1})
            self.assertEqual(broadcast("Hello","News",confirm=True),{"eligible":0,"sent":0})
            link=messages[1]["List-Unsubscribe"].strip("<>")
            apply_token("unsubscribe",parse_qs(urlparse(link).fragment)["unsubscribe"][0])
            self.assertEqual(broadcast("Other","News"),{"eligible":0,"sent":0})
            self.assertEqual(counts(),{"unsubscribed":1})
