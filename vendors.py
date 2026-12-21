"""Synthetic credentials deliberately protect no real resources."""

import json
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request

AUTH = [
    {"X-School-Key": "demo"},
    {"Authorization": "Bearer registrar-demo"},
    {"Authorization": "Basic ZGVtbzpkZW1v"},
]
apps = [FastAPI(title=name) for name in ("Admissions", "Registrar", "Finance")]
paths = ["/contracts", "/students", "/payments"]


def read(request, i):
    if any(request.headers.get(k) != v for k, v in AUTH[i].items()):
        raise HTTPException(401)
    path = Path(__file__).parent / ["contracts.json", "sis.json", "billing.json"][i]
    return json.loads(path.read_text(encoding="utf-8-sig"))


@apps[0].get(paths[0])
def contracts(request: Request, after: int = 0, offset: int = 0):
    rows = read(request, 0) if not after else []
    if after:
        read(request, 0)
    return {
        "items": rows[offset : offset + 5],
        "next": offset + 5 if offset + 5 < len(rows) else None,
    }


@apps[1].get(paths[1])
def students(request: Request, after: int = 0):
    rows = read(request, 1)
    return {
        "data": rows
        if not after
        else [{"studentId": "S101", "grade": 6}]
        if after == 1
        else []
    }


@apps[2].get(paths[2])
def payments(request: Request, after: int = 0, attempt: int = 0, outage: bool = False):
    rows = read(request, 2)
    if outage:
        raise HTTPException(503, headers={"Retry-After": "0"})
    if not after and not attempt:
        raise HTTPException(429, headers={"Retry-After": "1"})
    return (
        rows
        if not after
        else [{"reference": "S-104", "deposit": "$1,000.00"}]
        if after == 2
        else []
    )
