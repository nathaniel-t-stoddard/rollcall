import asyncio
import os
import re
from collections import deque
from threading import Lock
from time import monotonic
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.exc import SQLAlchemyError

from integrate import cents, grade, reconcile
from schools import directory, engine, query
from vendors import AUTH, apps, paths


async def school_data(source):
    from urllib.parse import urlparse

    if source == "config":
        url = os.getenv("SUPABASE_URL", "").rstrip("/")
        key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
        return {
            "neon": bool(os.getenv("NEON_DATABASE_URL")),
            "supabase": {"url": url, "key": key}
            if key.startswith("sb_publishable_")
            and re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co", url)
            and re.fullmatch(r"sb_publishable_[A-Za-z0-9_-]+", key)
            else None,
        }
    try:
        if source == "nyc":
            rows = await run_in_threadpool(directory)
        else:
            url = os.getenv("NEON_DATABASE_URL", "")
            if not (urlparse(url).hostname or "").endswith(".neon.tech"):
                raise HTTPException(503, "Neon is not configured")
            rows = await run_in_threadpool(query, engine(url))
        return {"rows": rows}
    except HTTPException:
        raise
    except (
        SQLAlchemyError,
        httpx.HTTPError,
        KeyError,
        ValueError,
        TypeError,
        AttributeError,
        OSError,
    ):
        raise HTTPException(502, "Directory unavailable") from None


app = FastAPI()
households = [
    ("H01", "Chen", [101, 107, 114]),
    ("H02", "Brooks", [102, 115]),
    ("H03", "Bell", [103]),
    ("H04", "Patel", [104, 110, 116]),
    ("H05", "Wells", [105]),
    ("H06", "Park", [106, 117]),
    ("H07", "Diaz", [108, 118, 119]),
    ("H08", "Greene", [109]),
    ("H09", "Ross", [111]),
    ("H10", "Lane", [112, 120]),
    ("H11", "Okafor", [121, 122]),
    ("H12", "Nguyen", [123, 124, 125]),
    ("H13", "Morales", [126]),
    ("H14", "Kim", [127, 128]),
    ("H15", "Foster", [129]),
    ("H16", "Haddad", [130, 131]),
    ("H17", "Silva", [132]),
    ("H18", "Johansson", [133]),
]


# A per-process backstop for this public demo, not distributed user quotas.
requests = deque()
lock = Lock()


def limit():
    now = monotonic()
    with lock:
        while requests and requests[0] <= now - 60:
            requests.popleft()
        if len(requests) >= 120:
            raise HTTPException(
                429, "Please wait before retrying.", headers={"Retry-After": "60"}
            )
        requests.append(now)


async def pull(i, after, outage):
    start = monotonic()
    metrics = {"pages": 0, "retries": 0, "rows": 0, "codes": [], "failed": False}
    try:
        rows = await fetch_pages(i, after, outage, metrics)
        metrics["rows"] = len(rows)
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        metrics["failed"] = True
        rows = []
    metrics["ms"] = round((monotonic() - start) * 1000)
    return rows, metrics


async def fetch_pages(i, after, outage, metrics):
    remote = os.getenv("VENDOR_HTTP") == "1"
    transport = None if remote else httpx.ASGITransport(app=apps[i])
    rows = []
    async with httpx.AsyncClient(
        transport=transport,
        base_url=f"http://127.0.0.1:{8101 + i}",
        headers=AUTH[i],
        timeout=3,
        trust_env=False,
    ) as client:
        offset = 0
        for _ in range(20):
            for attempt in range(3):
                try:
                    response = await client.get(
                        paths[i],
                        params={
                            "offset": offset,
                            "after": after,
                            "attempt": attempt,
                            "outage": int(outage),
                        },
                    )
                    metrics["codes"].append(response.status_code)
                    if response.status_code not in (429, 503) or attempt == 2:
                        response.raise_for_status()
                        break
                    delay = min(
                        2, max(0, int(response.headers.get("retry-after", "1")))
                    )
                except httpx.TransportError:
                    if attempt == 2:
                        raise
                    delay = 0.2 * (2**attempt)
                metrics["retries"] += 1
                await asyncio.sleep(delay)
            body = response.json()
            batch = body["items"] if i == 0 else body["data"] if i == 1 else body
            if not isinstance(batch, list) or len(batch) > 1000:
                raise ValueError("invalid page")
            rows.extend(batch)
            metrics["pages"] += 1
            if i or body["next"] is None:
                break
            if type(body["next"]) is not int or body["next"] <= offset:
                raise ValueError("pagination stalled")
            offset = body["next"]
        else:
            raise ValueError("page limit")
    return rows


@app.get("/api")
@app.get("/api/index")
async def sync(
    after: int = Query(0, ge=0, le=3),
    outage: bool = False,
    report: bool = False,
    source: Literal["nyc", "neon", "config"] | None = None,
):
    limit()
    if source:
        if after or outage or report:
            raise HTTPException(422, "Incompatible parameters")
        return await school_data(source)
    results = await asyncio.gather(*(pull(i, after, outage) for i in range(3)))
    metrics = [r[1] for r in results]
    if any(m["failed"] for m in metrics):
        # A simulated run report can succeed even though a vendor failed.
        if report and outage:
            return {"failed": True, "metrics": metrics, "cursor": after}
        raise HTTPException(502, "Vendor request failed. Retry the same checkpoint.")
    contracts, sis, finance = [r[0] for r in results]
    stats = {"duplicates": 0, "rejected": []}
    lookup = {f"S{n}": (hid, name) for hid, name, ids in households for n in ids}
    if not after:
        rows = reconcile(contracts, sis, finance, stats)
        if (
            not rows
            or not sis
            or not finance
            or {r["studentId"] for r in rows} != set(lookup)
        ):
            raise HTTPException(502, "Incomplete or unrecognized school export")
        for r in rows:
            hid, name = lookup[r["studentId"]]
            n = r["studentId"][1:]
            # One contract per student; one family payment covers every child's deposit in a household.
            r.update(
                householdId=hid,
                household=name,
                contractId=f"C-{n}",
                registrationId=f"R-{n}" if r["sisGrade"] is not None else None,
                paymentId=f"PAY-{hid[1:]}",
            )
    else:
        rows = []
        # This fixture supports exactly two versioned deltas. Fail closed
        # on missing pages, unexpected keys, conflicts or changed shapes.
        try:
            if (
                contracts
                or len(sis) != int(after == 1)
                or len(finance) != int(after == 2)
            ):
                raise ValueError
            if sis:
                if sis[0]["studentId"] != "S101":
                    raise ValueError
                sis = [{"studentId": "S101", "grade": grade(sis[0])}]
            if finance:
                if finance[0]["reference"] != "S-104":
                    raise ValueError
                amount = cents(finance[0])
                finance = [
                    {
                        "reference": "S-104",
                        "deposit": f"${amount // 100:,}.{amount % 100:02d}",
                    }
                ]
        except (KeyError, TypeError, ValueError, AttributeError):
            raise HTTPException(502, "Invalid or incomplete demo delta") from None
    return {
        "rows": rows,
        "registrations": sis if after else [],
        "payments": finance if after else [],
        "cursor": min(3, after + 1),
        "stats": stats,
        "metrics": metrics,
    }
