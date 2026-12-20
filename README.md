# Rollcall

**An enrollment review workspace for independent schools.** Rollcall compares signed contracts, student registrations and deposits so a registrar can investigate discrepancies before the first day of school.

[Live demo](https://rollcall-campus-ns26.vercel.app/) · [Guided tour](https://rollcall-campus-ns26.vercel.app/#tour) · [Architecture and Foundry migration](ARCHITECTURE.md) · [Automated checks](../../actions/workflows/ci.yml)

![Rollcall dashboard showing 12 signed contracts, 7 cases for review and 5 clear records](docs/images/overview.png)

## Try a two-minute investigation

1. Open the [review queue](https://rollcall-campus-ns26.vercel.app/#review). Compare Leo Patel’s zero-dollar deposit with Luca Diaz’s invalid amount. Only the former is a known zero.
2. Search for **S102** with Ctrl/⌘ + K. The contract and registrar disagree on grade. Mark the case reviewed and reload. The decision persists while the source evidence stays intact.
3. Visit [Pipeline](https://rollcall-campus-ns26.vercel.app/#pipeline). Simulate a finance outage. The failed batch leaves the checkpoint unchanged. Retry to receive Maya Chen’s registration, then sync again for Leo’s deposit.
4. Open [Relationships](https://rollcall-campus-ns26.vercel.app/#relationships/S101) to trace a household across students and source records. Use **Reset demo** to replay the original import.

All school records and vendor credentials are synthetic. Reviews and checkpoints live in the visitor’s browser. No account or connection to a real school is needed.

## How the integration works

```mermaid
flowchart LR
    A["Admissions · paged contracts"] --> G
    B["Registrar · student records"] --> G
    C["Finance · deposit summaries"] --> G
    G["FastAPI gateway"] --> P["Python reconciliation"]
    P --> D["Typed data provider"]
    D --> R["React workspace"]
    D <--> L["Browser checkpoint and review history"]
```

| Integration challenge | Behavior |
| --- | --- |
| Mixed identifiers and repeated rows | Normalize IDs, merge exact duplicates and quarantine conflicting values. |
| Partial or malformed responses | Reject invalid amounts and IDs, expose data quality issues and keep unknown amounts separate from zero. |
| Rate limits and outages | Retry transient errors with bounded delays. Retain the previous snapshot on failed sync. |
| Changing evidence | Apply two scripted incremental batches and reopen affected reviews. |

The local stack runs three FastAPI vendor simulators and a gateway on separate ports. Vercel runs the same vendor apps through HTTPX’s in-process ASGI transport. The [Foundry design](ARCHITECTURE.md) maps this workflow to linked objects and a governed review Action. The OSDK adapter is an untested design example. The live demo uses REST.

<details>
<summary>Student evidence and pipeline screenshots</summary>

![Student review with a grade discrepancy](docs/images/students.png)
![Pipeline execution history and quality checks in dark mode](docs/images/dark.png)

</details>

## Run locally

Use Node.js 22 and Python 3.12. From the repository root, create a virtual environment with `python -m venv .venv`. Activate it with `.venv\Scripts\Activate.ps1` on Windows or `source .venv/bin/activate` on macOS and Linux.

```sh
python -m pip install -r requirements.txt
npm ci
npm run build
python local.py
```

Open [localhost:8100](http://127.0.0.1:8100). The vendor APIs expose interactive docs on ports [8101](http://127.0.0.1:8101/docs), [8102](http://127.0.0.1:8102/docs) and [8103](http://127.0.0.1:8103/docs). For frontend hot reload, run `npm run dev` in a second terminal while the Python services stay up.

## Verification

- `python -m unittest -v` checks vendor authentication, pagination, duplicate handling, retries and checkpoints.
- `python verify.py` starts a temporary server for Playwright and axe. It uses Edge by default. For Chromium, run `npx playwright install chromium` and set the environment variable `CHANNEL=chromium`.
- GitHub Actions runs the production build, API tests and browser checks on pull requests and pushes to main. The accessibility checks cover selected WCAG A and AA rules.
- Vercel builds from source using [vercel.json](vercel.json). The demo needs no real credentials.

## Scope

The fixtures cover one school and one intake. Public access and browser-local state suit a portfolio demo only. A school deployment would require identity management, scoped access, durable audit events and source-specific change tracking. See the [deployment considerations](ARCHITECTURE.md).

Built with React, TypeScript, Vite, Python, FastAPI and HTTPX. The campus illustration was generated for this project.
