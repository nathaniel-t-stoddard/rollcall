# Rollcall architecture and proposed Foundry migration

## Runtime
The React view uses a typed Provider (load, sync, review and reset). The FastAPI gateway at GET /api?after=0 calls three vendor apps concurrently with HTTPX. Local development uses four Uvicorn processes and loopback HTTP. On Vercel the gateway and vendor apps share a single function using ASGI transport. No external school system is contacted.

| Vendor | Demo authentication | Evidence | Handling |
| --- | --- | --- | --- |
| Admissions | API key | Contract and intended grade | Offset pagination, trim IDs, signed filter |
| Registrar | Bearer | Student ID and grade | Merge exact duplicates, reject blank IDs, isolate conflicts |
| Finance | Basic | Deposit per student | USD to integer cents, bounded retry and Retry-After |

Credentials in vendors.py are synthetic demonstration constants. The public gateway requires no login. The separate Data sources view uses historical NYC public records. Never use this deployment with real student data.

## Model and checkpoints
A household has multiple students. Each student has one signed contract for the demo term, at most one registrar entry and one deposit summary. Row identifiers link records in a denormalized projection. This demo assumes a common school ID. Names are never used for identity matching.

At checkpoint zero Python reconciles full exports. Later requests return only the scripted source changes. Checkpoint 1 provides a registration, 2 provides a payment and 3 is caught up. The TypeScript provider applies these two supported update shapes, clears reviews on changed evidence and saves the snapshot, checkpoint and latest 20 events in a single localStorage entry. A failed pull does not advance the checkpoint. Browser state is editable, single-user and isolated by browser profile. Reset clears the current demo state. This is not a durable audit log or a general change-data-capture system.

## Proposed Foundry implementation
1. Connect each vendor through managed credentials. Land immutable raw responses with source, school, term, extraction time and vendor cursor. Persist per-source checkpoints only after validation and successful publication. Handle deletions, late updates and replay with versioned upserts.
2. Move full and incremental reconciliation into shared Python transforms. Publish validated tables, a reject queue and per-run quality metrics. Require a crosswalk when school IDs differ. Set thresholds for stale data and incomplete exports.
3. Define Household, Student, Contract, Registration, Payment, EnrollmentRecord, SyncRun and ReviewEvent object types. Scope primary keys by school and term where applicable. Link students to households and operational evidence. Restrict access by role and school.
4. Configure a public OAuth app and generate a TypeScript OSDK for permitted objects and Actions. Replace the provider implementation. Query EnrollmentRecord with server-side filters and pagination, follow household links and fetch SyncRun metrics. Refresh reads after pipeline completion. Remove demo-only reset and failure injection.
5. Implement setReviewStatus as a governed Action with expected evidence version, actor, timestamp and append-only ReviewEvent. Reject stale writes. Confirm that users can read only their own schools and cannot modify vendor data.
6. Test the generated SDK against the real tenant, validate permissions, paginate through representative volumes and compare reconciliation outputs with synthetic fixtures. No live Foundry integration has been performed. The sketch is excluded from compilation and is not a working connector.

## Public school directory

[Compare the three sources](https://rollcall-nts.vercel.app/#sources). Search for DBN **02M260**, then switch providers. The same React view keeps the search and shows a new query time for each source. Each adapter returns school ID, name, borough and reported enrollment. Failures surface directly without substituting another provider.

| Selection | Query path |
| --- | --- |
| NYC Open Data | FastAPI fetches the [2017 DOE High School Directory](https://data.cityofnewyork.us/d/s3k6-pzi2) with a five-minute in-process cache |
| Supabase | The browser uses the official JavaScript SDK with a publishable key and read-only row-level policy |
| Neon | FastAPI queries PostgreSQL through SQLAlchemy and psycopg with a dedicated read-only role |

The hosted tables are snapshots of 440 historical public records. One borough was unreported. Search and pagination run in the browser for this bounded dataset. The synthetic enrollment demo stays separate. No student information is imported into either database.
