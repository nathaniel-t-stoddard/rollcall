import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.index import app
from integrate import reconcile
from schools import clean_name


class Validation(unittest.TestCase):
    def test_names(self):
        for value, expected in [
            ("Â“47Â”", "“47”"),
            ("WomenÂ’s", "Women’s"),
            ("A Â– B", "A – B"),
            ("Ângela · 人", "Ângela · 人"),
        ]:
            self.assertEqual(clean_name(value), expected)
            self.assertEqual(clean_name(expected), expected)

    def test_outage_report(self):
        r = TestClient(app).get("/api?after=1&report=1&outage=1").json()
        self.assertTrue(r["failed"])
        self.assertEqual(r["cursor"], 1)
        self.assertEqual(r["metrics"][2]["codes"], [503] * 3)
        self.assertEqual(r["metrics"][2]["retries"], 2)
        self.assertEqual(r["metrics"][2]["pages"], 0)
        self.assertNotIn("rows", r)

    def test_parameters(self):
        for value in [
            "after=-1",
            "after=4",
            "source=unknown",
            "source=nyc&after=2",
            "outage=nope",
        ]:
            self.assertEqual(TestClient(app).get("/api?" + value).status_code, 422)

    def test_conflicts_and_missing(self):
        stats = {"duplicates": 0, "rejected": []}
        signed = {"studentId": "S1", "name": "A", "grade": 6, "status": "signed"}
        rows = reconcile([signed, dict(signed, name=""), None], [], [], stats)
        self.assertEqual(rows, [])
        rows = reconcile(
            [signed, signed],
            [{"studentId": "S1", "grade": i} for i in (6, 7)],
            [{"reference": "S-1", "deposit": "bad"}],
            stats,
        )
        self.assertEqual(rows[0]["issues"], ["Verify registration", "Verify deposit"])
        self.assertEqual(stats["duplicates"], 1)
        self.assertEqual(
            reconcile([signed], [], [], stats)[0]["issues"],
            ["Missing registration", "Verify deposit"],
        )

    def test_partial_contract_export(self):
        from api.index import fetch_pages

        async def partial(i, after, outage, metrics):
            rows = await fetch_pages(i, after, outage, metrics)
            return rows[1:] if i == 0 else rows

        with patch("api.index.fetch_pages", side_effect=partial):
            self.assertEqual(TestClient(app).get("/api").status_code, 502)

    def test_incomplete_delta(self):
        with patch("api.index.fetch_pages", return_value=[]):
            self.assertEqual(TestClient(app).get("/api?after=1").status_code, 502)

    def test_limit(self):
        from collections import deque
        from time import monotonic

        with patch("api.index.requests", deque([monotonic()] * 120)):
            res = TestClient(app).get("/api")
            self.assertEqual(res.status_code, 429)
            self.assertIn("retry-after", res.headers)

    def test_private_config(self):
        with patch.dict(
            "os.environ",
            SUPABASE_PUBLISHABLE_KEY="sb_secret_dummy",
            SUPABASE_URL="https://x.supabase.co",
            NEON_DATABASE_URL="dummy",
        ):
            self.assertEqual(
                TestClient(app).get("/api?source=config").json(),
                {"neon": True, "supabase": None},
            )
