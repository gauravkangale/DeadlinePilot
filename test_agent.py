import unittest
from agent import dt,plan
class PlannerTests(unittest.TestCase):
    def test_priority_and_no_overlap(self):
        now=dt("2026-12-29T16:00:00+05:30")
        result=plan([{"name":"Later","deadline":"2026-12-31T21:00:00+05:30","hours":3},
                     {"name":"Earlier","deadline":"2026-12-29T19:00:00+05:30","hours":2}],now,3,3)
        self.assertEqual(result["schedule"][0]["task"],"Earlier")
        self.assertEqual(result["allocated_hours"],5)
        self.assertEqual(len({x["start"] for x in result["schedule"]}),5)
        self.assertFalse(result["blocked"])
    def test_infeasible(self):
        result=plan([{"name":"Impossible","deadline":"2026-12-29T18:00:00+05:30","hours":4}],dt("2026-12-29T16:00:00+05:30"),3,1)
        self.assertEqual(result["allocated_hours"],1)
        self.assertEqual(result["blocked"][0]["hours_missing"],3)
    def test_passed_deadline(self):
        result=plan([{"name":"Expired","deadline":"2026-12-28T18:00:00+05:30","hours":2}],dt("2026-12-29T16:00:00+05:30"),3,1)
        self.assertEqual(result["allocated_hours"],0)
        self.assertEqual(result["blocked"][0]["hours_missing"],2)
    def test_timezone_required(self):
        with self.assertRaises(ValueError): dt("2026-12-29T16:00:00")
    def test_bad_input(self):
        with self.assertRaises(ValueError): plan([{"name":"Invalid","deadline":"2026-12-29T18:00:00+05:30","hours":0}],dt("2026-12-29T16:00:00+05:30"))
if __name__=="__main__": unittest.main()
