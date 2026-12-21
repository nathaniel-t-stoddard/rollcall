import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from schools import engine, ingest, query


class SchoolStore(unittest.TestCase):
    def test_replay_and_update(self):
        with TemporaryDirectory() as folder:
            db = engine("sqlite:///" + Path(folder, "test.sqlite").as_posix())
            row = {
                "dbn": "A",
                "school_name": "Test",
                "borough": "Test",
                "total_students": 42,
            }
            ingest(db, [row])
            ingest(db, [row])
            self.assertEqual(query(db), [row])
            update = dict(row, total_students=47)
            ingest(db, [update])
            self.assertEqual(query(db), [update])
