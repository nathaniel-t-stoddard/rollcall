import unittest

from fastapi.testclient import TestClient

from api.index import app
from vendors import apps, paths


class Flow(unittest.TestCase):
    def test_auth(self):
        for vendor, path in zip(apps, paths):
            self.assertEqual(TestClient(vendor).get(path).status_code, 401)

    def test_checkpoints(self):
        api = TestClient(app)
        data = api.get("/api").json()
        self.assertEqual(len(data["rows"]), 32)
        self.assertEqual(sum(bool(r["issues"]) for r in data["rows"]), 13)
        self.assertEqual(data["metrics"][0]["pages"], 7)
        self.assertEqual(data["metrics"][2]["codes"], [429, 200])
        self.assertEqual(len(data["stats"]["rejected"]), 3)
        self.assertEqual(api.get("/api?after=1&outage=1").status_code, 502)
        self.assertEqual(
            api.get("/api?after=1").json()["registrations"][0]["studentId"], "S101"
        )
        self.assertEqual(
            api.get("/api?after=2").json()["payments"][0]["reference"], "S-104"
        )
        by_household = {}
        for r in data["rows"]:
            by_household.setdefault(r["paymentId"], set()).add(r["householdId"])
        # One family payment per household, shared by siblings.
        self.assertTrue(all(len(h) == 1 for h in by_household.values()))
        self.assertEqual(len({r["paymentId"] for r in data["rows"]}), 18)
        self.assertTrue(
            all(not m["rows"] for m in api.get("/api?after=3").json()["metrics"])
        )
