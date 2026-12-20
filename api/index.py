import asyncio
import os
from time import monotonic
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.concurrency import run_in_threadpool

from integrate import reconcile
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
            and url.startswith("https://")
            and urlparse(url).hostname.endswith(".supabase.co")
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
    except Exception:
        raise HTTPException(502, "Directory unavailable") from None


app = FastAPI()
households = [
    ("H01", "Chen", [101, 107]),
    ("H02", "Brooks", [102]),
    ("H03", "Bell", [103]),
    ("H04", "Patel", [104, 110]),
    ("H05", "Wells", [105]),
    ("H06", "Park", [106]),
    ("H07", "Diaz", [108]),
    ("H08", "Greene", [109]),
    ("H09", "Ross", [111]),
    ("H10", "Lane", [112]),
]


async def pull(i, after, outage):
    remote = os.getenv("VENDOR_HTTP") == "1"
    transport = None if remote else httpx.ASGITransport(app=apps[i])
    metrics = dict(pages=0, retries=0, rows=0, codes=[])
    start = monotonic()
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
                        params=dict(
                            offset=offset,
                            after=after,
                            attempt=attempt,
                            outage=int(outage),
                        ),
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
            rows.extend(body["items"] if i == 0 else body["data"] if i == 1 else body)
            metrics["pages"] += 1
            if i or body["next"] is None:
                break
            if body["next"] <= offset:
                raise ValueError("pagination stalled")
            offset = body["next"]
        else:
            raise ValueError("page limit")
    metrics.update(rows=len(rows), ms=round((monotonic() - start) * 1000))
    return rows, metrics


@app.get("/api")
@app.get("/api/index")
async def sync(
    after: int = Query(0, ge=0, le=3),
    outage: bool = False,
    source: Literal["nyc", "neon", "config"] | None = None,
):
    if source:
        return await school_data(source)
    try:
        results = await asyncio.gather(*(pull(i, after, outage) for i in range(3)))
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        raise HTTPException(
            502, "Source unavailable. Check the vendor services and retry."
        ) from exc
    contracts, sis, finance = [r[0] for r in results]
    stats = dict(duplicates=0, rejected=[])
    if not after:
        rows = reconcile(contracts, sis, finance, stats)
        for r in rows:
            n = int(r["studentId"][1:])
            hid, name, _ = next(h for h in households if n in h[2])
            r.update(
                householdId=hid, household=name, contractId=f"C-{n}", paymentId=f"P-{n}"
            )
    else:
        rows = []
    return dict(
        rows=rows,
        registrations=sis if after else [],
        payments=finance if after else [],
        cursor=min(3, after + 1),
        stats=stats,
        metrics=[r[1] for r in results],
    )
