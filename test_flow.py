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
        self.assertEqual(len(data["rows"]), 12)
        self.assertEqual(sum(bool(r["issues"]) for r in data["rows"]), 7)
        self.assertEqual(data["metrics"][0]["pages"], 3)
        self.assertEqual(data["metrics"][2]["codes"], [429, 200])
        self.assertEqual(len(data["stats"]["rejected"]), 2)
        self.assertEqual(api.get("/api?after=1&outage=1").status_code, 502)
        self.assertEqual(
            api.get("/api?after=1").json()["registrations"][0]["studentId"], "S101"
        )
        self.assertEqual(
            api.get("/api?after=2").json()["payments"][0]["reference"], "S-104"
        )
        self.assertTrue(
            all(not m["rows"] for m in api.get("/api?after=3").json()["metrics"])
        )
