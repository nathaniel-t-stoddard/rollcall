# Rollcall

**An enrollment review workspace for independent schools.** Rollcall compares signed contracts, student registrations and deposits so a registrar can investigate discrepancies before the first day of school.

[Live demo](https://nathaniel-stoddard.com/rollcall) · [Guided tour](https://nathaniel-stoddard.com/rollcall#tour) · [Architecture and Foundry migration](ARCHITECTURE.md) · [Automated checks](../../actions/workflows/ci.yml)

![Rollcall dashboard showing 32 signed contracts, 13 cases for review and 19 clear records](docs/images/overview.png)

## Try a three-minute investigation

1. Open the [review queue](https://nathaniel-stoddard.com/rollcall#review). Compare Leo Patel’s zero-dollar deposit with Luca Diaz’s invalid amount. Only the former is a known zero.
2. Search for **S102** with Ctrl/⌘ + K. The contract and registrar disagree on grade. Mark the case reviewed and reload. The decision persists while the source evidence stays intact.
3. Visit [Pipeline](https://nathaniel-stoddard.com/rollcall#pipeline). Simulate a finance outage. The failed batch leaves the checkpoint unchanged. Retry to receive Maya Chen’s registration, then sync again for Leo’s deposit.
4. Open [Relationships](https://nathaniel-stoddard.com/rollcall#relationships/H01) to see the Chen family: three students, each with their own contract and registration, and one family payment covering all three deposits.
5. Open [Records](https://nathaniel-stoddard.com/rollcall#records/registrations) to browse contracts, registrations and family payments from each source system. A student’s Contract, Registration and Deposit rows link straight to their records. Use **Reset demo** to replay the original import.

The enrollment cases and simulated vendor credentials are synthetic. Reviews and checkpoints live in the visitor’s browser. No account or connection to a real school is needed.

## Public school directory

[Compare the three sources](https://nathaniel-stoddard.com/rollcall#sources). Search for DBN **02M260**, then switch providers. The same React view keeps the search and shows a new query time for each source. Each adapter returns school ID, name, borough and reported enrollment. Failures surface directly without substituting another provider.

| Selection | Query path |
| --- | --- |
| NYC Open Data | FastAPI fetches the [2017 DOE High School Directory](https://data.cityofnewyork.us/d/s3k6-pzi2) with a five-minute in-process cache |
| Supabase | The browser uses the official JavaScript SDK with a publishable key and read-only row-level policy |
| Neon | FastAPI queries PostgreSQL through SQLAlchemy and psycopg with a dedicated read-only role |

The hosted tables are snapshots of 440 historical public records. One borough was unreported. Search and pagination run in the browser for this bounded dataset. The synthetic enrollment demo stays separate. No student information is imported into either database.

### Reproducing the import

1. In a new dedicated database run [database.sql](database.sql). Supabase uses the included RLS policy. On Neon grant the dedicated reader SELECT and a SELECT policy if RLS is enabled. Keep schema changes and imports restricted to the owner.
2. Set ROLLCALL_IMPORT_URL privately to the owner connection for one target at a time. Run `python schools.py` to validate and upsert on DBN. Refreshes are manual and do not delete removed schools.
3. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and server-only NEON_DATABASE_URL in the deployment environment. Use the Neon reader URL with TLS. Never expose an owner or service-role credential to the frontend. Without these settings the live NYC API remains available.
4. For a live test, set DEMO_URL to the deployment root and CHECK_DIRECTORY to `NYC Open Data,Supabase,Neon` and run `python verify.py`. These online checks are separate from the offline CI suite.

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

The local stack runs three FastAPI vendor simulators and a gateway on separate ports. Vercel runs the same vendor apps through HTTPX’s in-process ASGI transport. The [Foundry design](ARCHITECTURE.md) maps this workflow to linked objects and a governed review Action. The provider bridge has mock tests. Generated SDK bindings require a Foundry tenant. The live enrollment demo uses REST.

<details>
<summary>Student evidence and pipeline screenshots</summary>

![Student review with a grade discrepancy](docs/images/students.png)
![Pipeline execution history and quality checks in dark mode](docs/images/dark.png)

</details>

## Developer notes

See [Run and verify](#run-and-verify) for setup. The local vendor docs are on ports [8101](http://127.0.0.1:8101/docs), [8102](http://127.0.0.1:8102/docs) and [8103](http://127.0.0.1:8103/docs). For hot reload run `npm run dev` with the Python services up. The campus illustration was generated for this project.

## Technical review

The [downloadable architecture notes](public/architecture.md) mirror ARCHITECTURE.md. Keep both in sync. The portfolio serves the same frontend under /rollcall. Use the standalone local server to review unpublished changes. The public repository and hosted app can lag this working copy.

## What runs

| Capability | Boundary |
| --- | --- |
| React, TypeScript, Vite and Zod | Browser UI, validated snapshots and local review history |
| FastAPI, HTTPX, Python | Real gateway logic against three simulated REST services and synthetic records |
| NYC Open Data | Live REST read of the historical 2017 high school directory, cached in process for five minutes |
| Supabase and Neon | Separate hosted snapshots of the public directory. SDK and PostgreSQL reads require configuration |
| Foundry | Proposed deployment. The provider bridge has mock tests. No live tenant, generated school SDK, signed-in user or deployed Action |

## Runtime data flow

```text
Admissions /contracts  (demo API key, pages of five) ─┐
Registrar  /students   (demo bearer token) ──────────┼─► HTTPX concurrent pulls
Finance    /payments   (demo Basic auth) ────────────┘            │
                                               FastAPI validation and joins
                                                                 │
                         React views ◄── typed provider ◄─ snapshot or delta
                                              │
                                     browser localStorage

Directory tab ─┬─ REST ── FastAPI ── NYC Open Data
               ├─ JS SDK ── Supabase public role and row security
               └─ REST ── FastAPI ── SQLAlchemy / psycopg ── Neon
```

The standalone API path is /api. On the portfolio it is /rollcall/api. The directory and enrollment workflows are independent. No demo student goes into either directory database. Local multi-process mode uses loopback HTTP. Tests and the serverless deployment can use in-process ASGI transport. Neither contacts real school vendors.

## Trace a record

1. Trim student IDs, uppercase them and normalize S-104 to S104. Never join on names. Only signed contracts enter the queue. The household crosswalk and contract/payment identifiers are demo mappings.
2. Validate grades from 1 through 12 and parse USD to integer cents. Merge equal duplicates. Quarantine malformed values and conflicting duplicates instead of choosing the last value. An invalid registrar value requires verification. A missing registration or grade mismatch is a separate issue. Unknown money never means zero.
3. Count each signed student once. A student can have two issues. A reviewed discrepancy stays visible under Reviewed. Known deposits exclude unverified amounts. Filter before exporting CSV.
4. The initial import produces 32 records in 18 households, 13 open and 19 clear, with $27,000 known deposits. Each household has one family payment that covers every child’s deposit. The scripted updates resolve S101’s registration and S104’s deposit. After both, a fresh demo has 11 open and $28,000 known deposits.

## REST, validation and recovery

```sh
curl -f 'http://127.0.0.1:8100/api?after=0'
curl -f 'http://127.0.0.1:8100/api?after=1&outage=1&report=1'
curl -f 'http://127.0.0.1:8100/api?after=1'
curl -f 'http://127.0.0.1:8100/api?source=nyc'
```

- The gateway is public, read-only and limited to fixed upstreams. It validates cursors 0–3 and directory source names. A process-local limit of 120 requests per rolling minute returns 429. This is a load backstop, not distributed identity-based rate limiting.
- Admissions offsets must increase. Stop after 20 pages. Each page gets up to three attempts for 429, 503 or transport errors. Vendor Retry-After seconds are bounded to two seconds. Transport backoff starts at 200 ms. Initial Finance returns 429 then 200.
- With outage and report enabled the gateway returns HTTP 200 for a completed simulation report, with failed=true, Finance codes [503,503,503], two retries and no replacement data. Without report mode an exhausted vendor request returns gateway 502. Successful peer requests do not commit a partial batch.
- The first snapshot commits checkpoint 1. Request after=1 for the registration, after=2 for the payment and after=3 for an empty replay. Validate expected IDs and shapes before advancing. Update existing rows by ID. A changed value clears the affected review. Other reviews survive. Repeating a caught-up sync changes only telemetry.
- A single browser write stores records, cursor, metrics and the latest 20 events. Failed simulations save separate attempt metrics. Invalid data, a timeout or failed write cannot advance the checkpoint. Retry from the same cursor. Reset starts a new import. Local history is editable, single-user and unsuitable as an audit log. Concurrent tabs have no transactional locking.

## Directory SDK

```ts
import {createClient} from "@supabase/supabase-js";
const db = createClient(url, publishableKey, {
  auth: {persistSession: false, autoRefreshToken: false}
});
const {data, error} = await db.from("rollcall_schools")
  .select("dbn,school_name,borough,total_students").order("dbn").limit(1000);
if (error) throw error;
```

Only the publishable Supabase key and URL may reach the SDK. Use SELECT-only row policies. Keep the Neon reader URL and import credentials server-side. The directory validates unique school IDs, repairs stray encoding markers before punctuation and normalizes Unicode before search. Browser sorting and ten-row pages suit this bounded dataset. Use server pagination and freshness monitoring for larger catalogs. Provider failures never substitute another source.

## Foundry migration proposal

```text
Managed connections → immutable raw datasets → typed Python transforms
                                             ├─ rejected rows and run metrics
                                             └─ versioned enrollment projection
                                                        ↓
            React ← generated TypeScript OSDK ← Ontology objects and links
               └─ review Action → validation → decision + immutable ReviewEvent
```

Capture school, term, extract time, source key, vendor cursor and batch ID on ingestion. Validate completeness and freshness before publishing. Deduplicate by source ID and version. Use a governed crosswalk when vendors disagree on identity. Track late corrections and tombstones. Commit per-source watermarks only after successful publication. Replay a failed batch with the same idempotency key.

### Proposed Ontology

Use a stable encoded primary key per object. A plus sign below means a composite of the listed fields. Scope reads by school and term. The browser must never be the permission boundary.

| Type | Key | Properties and links |
| --- | --- | --- |
| Household | school + householdId | name, linked students |
| Student | school + studentId | name, household, contracts, enrollments |
| Contract | school + term + contractId | status, grade, student |
| Registration | school + term + registrationId | grade, student |
| Payment | school + term + paymentId | depositCents, contract |
| EnrollmentRecord | school + term + studentId | recordId, sourceVersion, issues, reviewed, evidence links, run |
| SyncRun | school + runId | status, timestamps, cursors, attempts, published records |
| ReviewEvent | eventId | enrollment, actor, decision, expected version, timestamp, request ID |

### Identity and provider switch

Register a browser public client in Developer Console. Use OAuth 2.0 Authorization Code with PKCE and an exact registered callback URI. Configure the callback route, scopes, token refresh and logout in the tenant. Never embed a client secret. Keep any service-to-service client credentials in a managed server environment.

Generate the TypeScript SDK for approved objects, links and Actions. The following is a tenant-dependent sketch. Replace package names and field mappings with generated definitions. The compiled foundry.ts connects the SDK libraries and implements an injectable port. The separate foundry.example.ts requires generated types and is excluded from compilation.

```ts
import type {Osdk} from "@osdk/client";
import {EnrollmentRecord, Student, setReviewStatus} from "@school/sdk";
import {connect} from "./foundry";

const client = await connect(url, ontologyRid, clientId, redirectUrl);
const query = client(EnrollmentRecord).where({
  schoolId: {$eq: schoolId}, term: {$eq: term}
});
const page = await query.fetchPage({$pageSize: 50});
if (page.nextPageToken) {
  const next = await query.fetchPage({
    $pageSize: 50, $nextPageToken: page.nextPageToken
  });
}
const student: Osdk.Instance<Student> = await client(Student).fetchOne(studentKey);
const contracts = await student.$link.contracts.fetchPage({$pageSize: 25});
await client(setReviewStatus).applyAction({recordId, reviewed, expectedVersion});
```

Map generated instances to Evidence and load SyncRun metadata for the same version. Pass the resulting provider to Workspace through its provider prop. The default remains the demo API. The bridge rejects repeated page tokens and ambiguous enrollments. Its sync refreshes reads. Remove fixture controls and replace the three-step checkpoint UI and browser-only labels before enabling a tenant.

Readers may inspect records for authorized schools. Reviewers may run setReviewStatus. Restrict ingestion writes to a service role. Validate authorization and current sourceVersion in the Action transaction, reject stale evidence and record the authenticated actor, request ID and server timestamp alongside the decision. Deduplicate requests, preserve the vendor evidence and refetch after success. Test cross-school denial, expired sessions, stale writes, pagination and reconciliation parity before switching.

[Palantir TypeScript OSDK](https://www.palantir.com/docs/foundry/ontology-sdk/typescript-osdk) · [Client setup](https://www.palantir.com/docs/foundry/developer-console/how-to-add-to-existing-typescript) · [OAuth registration](https://www.palantir.com/docs/foundry/platform-security-third-party/register-3pa/)

## Run and verify

Use Node 22.18+ and Python 3.11 or 3.12 in the repository root. Activate a virtual environment first.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run lint
npm run build
python -m unittest -v
node --experimental-strip-types --test provider.test.mjs
npx playwright install chromium
CHANNEL=chromium python verify.py
python local.py
```

Open http://127.0.0.1:8100. For an existing configured instance set DEMO_URL to its exact URL and CHECK_DIRECTORY to NYC Open Data,Supabase,Neon before running verify.py. Use CHANNEL=chrome with installed Chrome. Tests use a fresh browser profile. The standalone demo works without database credentials. See README for optional directory configuration.

For extra coverage of malformed replies, narrow screens, direct routes and persistent directory searches, run `DEMO_URL=http://127.0.0.1:8100/ CHANNEL=chrome node interactions.mjs` against a configured instance with all three directory providers. Only the local browser intercepts invalid test responses.

## Release regressions

Run `DEMO_URL=http://127.0.0.1:3847/rollcall CHANNEL=chrome node release.test.mjs`
against the integrated local preview. This tests compatibility with older snapshots,
stale-tab writes and retry after a failed reset. The browser guard detects intervening
storage changes but does not replace transactional concurrency control.
