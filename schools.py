"""Read-only directory adapters and an explicit, idempotent import command."""

import os
import re
import unicodedata
from functools import lru_cache
from time import monotonic

import httpx
from sqlalchemy import Column, Integer, MetaData, String, Table, create_engine, select
from sqlalchemy.pool import NullPool

SOURCE = "https://data.cityofnewyork.us/resource/s3k6-pzi2.json"
metadata = MetaData()
schools = Table(
    "rollcall_schools",
    metadata,
    Column("dbn", String, primary_key=True),
    Column("school_name", String, nullable=False),
    Column("borough", String, nullable=False),
    Column("total_students", Integer, nullable=False),
)
cache = (0, [])


def clean_name(name):
    # Source exports sometimes leave a stray UTF-8 lead marker before
    # Windows punctuation. Keep genuine accented letters intact.
    return unicodedata.normalize("NFC", re.sub(r"Â(?=[‘’“”–—… ])", "", name)).strip()


def directory():
    global cache
    if cache[0] > monotonic():
        return cache[1]
    res = httpx.get(
        SOURCE,
        params={
            "$select": "dbn,school_name,borough,total_students",
            "$limit": 1000,
            "$order": "dbn",
        },
        timeout=10,
    )
    res.raise_for_status()
    rows = [
        {
            "dbn": r["dbn"].strip(),
            "school_name": clean_name(r["school_name"]),
            "borough": (r.get("borough") or "").strip().upper() or "UNREPORTED",
            "total_students": int(r["total_students"]),
        }
        for r in res.json()
    ]
    if (
        not rows
        or len(rows) >= 1000
        or len({r["dbn"] for r in rows}) != len(rows)
        or any(
            not r["dbn"]
            or not r["school_name"]
            or not r["borough"]
            or r["total_students"] < 0
            for r in rows
        )
    ):
        raise ValueError("Incomplete directory")
    cache = monotonic() + 300, rows
    return rows


@lru_cache
def engine(url):
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    return create_engine(url, poolclass=NullPool)


def query(db):
    with db.connect() as conn:
        return [
            {**row, "school_name": clean_name(row["school_name"])}
            for row in conn.execute(
                select(schools).order_by(schools.c.dbn).limit(1000)
            ).mappings()
        ]


def ingest(db, rows):
    if db.dialect.name == "postgresql":
        from sqlalchemy.dialects.postgresql import insert
    elif db.dialect.name == "sqlite":
        from sqlalchemy.dialects.sqlite import insert
    else:
        raise ValueError("Unsupported import dialect")
    with db.begin() as conn:
        metadata.create_all(conn)
        stmt = insert(schools)
        conn.execute(
            stmt.on_conflict_do_update(
                index_elements=["dbn"],
                set_={
                    k: stmt.excluded[k]
                    for k in ("school_name", "borough", "total_students")
                },
            ),
            rows,
        )


if __name__ == "__main__":
    db = engine(os.environ["ROLLCALL_IMPORT_URL"])
    data = directory()
    ingest(db, data)
    print(f"Imported {len(data)} school records. Read back {len(query(db))}.")
