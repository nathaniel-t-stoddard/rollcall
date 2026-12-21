import { useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Search,
  Users,
  ClipboardCheck,
  TriangleAlert,
  Wallet,
  House,
  School,
  FileText,
  Database,
  Download,
} from "lucide-react";
import type { Snapshot, Row } from "./provider";
import { Person, Badge, status, money, Profile } from "./ui";
export function Overview({ s }: { s: Snapshot }) {
  const [by, set] = useState("grade");
  const open = s.rows.filter((r) => status(r) === "Open"),
    clear = s.rows.filter((r) => status(r) === "Clear"),
    reviewed = s.rows.length - open.length - clear.length;
  const total = s.rows.reduce((n, r) => n + (r.depositCents ?? 0), 0);
  const grades = [...new Set(s.rows.map((r) => r.contractGrade))].sort(
    (a, b) => a - b,
  );
  const bands =
    by === "grade"
      ? grades.map((g) => ({
          label: "Gr " + g,
          rows: s.rows.filter((r) => r.contractGrade === g),
          url: "#students/grade-" + g,
        }))
      : [
          "Missing registration",
          "Grade mismatch",
          "Deposit pending",
          "Verify deposit",
        ].map((name, i) => ({
          label: ["Missing SIS", "Grade", "Pending", "Unknown"][i],
          rows: s.rows.filter((r) => r.issues.includes(name)),
          url: "#students/" + encodeURIComponent(name),
        }));
  const max = Math.max(1, ...bands.map((b) => b.rows.length));
  return (
    <>
      <div className="kpis">
        {(
          [
            ["Signed contracts", s.rows.length, Users, "students"],
            ["Needs review", open.length, TriangleAlert, "review"],
            ["Clear records", clear.length, ClipboardCheck, "students/Clear"],
            ["Known deposits", money(total), Wallet, "students/deposits"],
          ] as const
        ).map(([name, n, Icon, to]) => (
          <a className="panel" key={name} href={"#" + to}>
            <span>
              <Icon />
              {name}
            </span>
            <strong>{n}</strong>
          </a>
        ))}
      </div>
      <div className="grid">
        <article>
          <div className="between">
            <h2>Enrollment mix</h2>
            <select
              aria-label="Group enrollment"
              value={by}
              onChange={(e) => set(e.target.value)}
            >
              <option value="grade">By grade</option>
              <option value="issue">By issue</option>
            </select>
          </div>
          <div className="plot">
            {bands.map((b) => (
              <a
                key={b.label}
                href={b.url}
                aria-label={
                  b.label +
                  " · " +
                  quantity(b.rows.length, "record") +
                  " · " +
                  b.rows.filter((x) => status(x) === "Open").length +
                  " open"
                }
                title={b.label + " · " + quantity(b.rows.length, "student")}
              >
                <b>{b.rows.length}</b>
                <div style={{ height: (125 * b.rows.length) / max }}>
                  {["Clear", "Reviewed", "Open"].map((st) => (
                    <div
                      key={st}
                      className={st}
                      style={{
                        height:
                          (125 *
                            b.rows.filter((r) => status(r) === st).length) /
                          max,
                      }}
                    />
                  ))}
                </div>
                <small>{b.label}</small>
              </a>
            ))}
          </div>
          <div className="legend">
            {["Open", "Reviewed", "Clear"].map((t) => (
              <span key={t}>
                <i className={t} />
                {t}
              </span>
            ))}
          </div>
        </article>
        <article>
          <h2>Review status</h2>
          <div
            className="ring"
            style={{
              background:
                "conic-gradient(var(--green) " +
                (clear.length / s.rows.length) * 100 +
                "%, var(--blue) 0 " +
                ((clear.length + reviewed) / s.rows.length) * 100 +
                "%, var(--amber) 0)",
            }}
          >
            <div>
              <strong>
                {Math.round((clear.length / s.rows.length) * 100)}%
              </strong>
              clear
            </div>
          </div>
          {["Open", "Reviewed", "Clear"].map((t) => (
            <a key={t} className="between key" href={"#students/" + t}>
              <span>
                <i className={t} />
                {t}
              </span>
              {s.rows.filter((r) => status(r) === t).length}
            </a>
          ))}
        </article>
      </div>
      <article>
        <div className="between">
          <h2>Needs review</h2>
          <a className="textlink" href="#review">
            Open queue <ArrowRight />
          </a>
        </div>
        {open.slice(0, 4).map((r) => (
          <a className="line" key={r.studentId} href={"#review/" + r.studentId}>
            <Person r={r} />
            <span>{r.issues.join(", ")}</span>
            <ChevronRight />
          </a>
        ))}
        {!open.length && <p>All cases reviewed.</p>}
      </article>
    </>
  );
}
export function Directory({
  s,
  queue,
  target,
  busy,
  review,
}: {
  s: Snapshot;
  queue: boolean;
  target: string;
  busy: boolean;
  review: (r: Row) => void;
}) {
  const [q, set] = useState(""),
    [sort, order] = useState(target === "deposits" ? "Deposit" : "ID");
  const [state, select] = useState(
    ["Open", "Reviewed", "Clear"].includes(target)
      ? target
      : queue && !target
        ? "Open"
        : "All",
  );
  const [grade, setGrade] = useState(
    target.startsWith("grade-") ? target.slice(6) : "All",
  );
  const types = [
    "Missing registration",
    "Grade mismatch",
    "Deposit pending",
    "Verify deposit",
    "Verify registration",
  ];
  const [issue, change] = useState(types.includes(target) ? target : "All");
  const list = s.rows
    .filter(
      (r) =>
        (!queue || r.issues.length) &&
        (state === "All" || state === status(r)) &&
        (grade === "All" || grade === String(r.contractGrade)) &&
        (issue === "All" || r.issues.includes(issue)) &&
        [
          r.studentName,
          r.studentId,
          r.household,
          r.householdId,
          r.paymentId,
          r.contractId,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.studentName.localeCompare(b.studentName)
        : sort === "Grade"
          ? a.contractGrade - b.contractGrade
          : sort === "Deposit"
            ? (a.depositCents ?? -1) - (b.depositCents ?? -1)
            : a.studentId.localeCompare(b.studentId),
    );
  const [picked, pick] = useState(target);
  const r = list.find((x) => x.studentId === picked) ?? list[0];
  function csv() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          [
            "Student ID,Name,Grade,SIS grade,Deposit cents,Status,Issue",
            ...list.map((x) =>
              [
                x.studentId,
                x.studentName,
                x.contractGrade,
                x.sisGrade,
                x.depositCents,
                status(x),
                x.issues.join(" / "),
              ]
                .map((v) => {
                  const value = String(v ?? "");
                  return /[",\r\n]/.test(value)
                    ? '"' + value.replaceAll('"', '""') + '"'
                    : value;
                })
                .join(","),
            ),
          ].join("\n"),
        ],
        { type: "text/csv" },
      ),
    );
    a.download = "rollcall.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <div className="filters">
        <label>
          <Search />
          <input
            aria-label="Search records"
            placeholder="Name, household or ID…"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <select
          aria-label="Status"
          value={state}
          onChange={(e) => select(e.target.value)}
        >
          {["All", "Open", "Reviewed", ...(queue ? [] : ["Clear"])].map((t) => (
            <option key={t} value={t}>
              {t === "All" ? "All statuses" : t}
            </option>
          ))}
        </select>
        <select
          aria-label="Grade"
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
        >
          <option value="All">All grades</option>
          {[6, 7, 8, 9, 10, 11].map((g) => (
            <option key={g} value={g}>
              Grade {g}
            </option>
          ))}
        </select>
        <select
          aria-label="Issue"
          value={issue}
          onChange={(e) => change(e.target.value)}
        >
          <option value="All">All issues</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Sort by"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          {["ID", "Grade", "Deposit", "Name"].map((t) => (
            <option key={t} value={t}>
              Sort · {t}
            </option>
          ))}
        </select>
        <button className="btn" disabled={!list.length} onClick={csv}>
          <Download />
          CSV
        </button>
      </div>
      <div className="grid records">
        <article>
          <div className="between">
            <h2>
              {list.length} {list.length === 1 ? "record" : "records"}
            </h2>
            <small>2026–27</small>
          </div>
          <div className="scroll">
            {list.map((x) => (
              <button
                key={x.studentId}
                aria-pressed={x === r}
                className="record"
                onClick={() => {
                  pick(x.studentId);
                  if (matchMedia("(max-width: 900px)").matches)
                    document.querySelector(".detail")?.scrollIntoView();
                }}
              >
                <Person r={x} />
                <span>
                  {sort === "Deposit"
                    ? money(x.depositCents)
                    : x.issues.join(", ") || "No issues"}
                </span>
                <Badge r={x} />
              </button>
            ))}
          </div>
          {!r && (
            <p>
              No matching records.{" "}
              <button
                className="textlink"
                onClick={() => {
                  set("");
                  select("All");
                  setGrade("All");
                  change("All");
                }}
              >
                Clear filters
              </button>
            </p>
          )}
        </article>
        {r && (
          <article className="detail">
            <Profile s={s} r={r} busy={busy} review={() => review(r)} />
          </article>
        )}
      </div>
    </>
  );
}
export function Relationships({ s, target }: { s: Snapshot; target: string }) {
  const r = s.rows.find((x) => x.studentId === target) ?? s.rows[0];
  const [node, set] = useState(0);
  const objects = [
    {
      name: "Household",
      id: r.householdId,
      value: r.household + " household",
      icon: House,
      origin: "Demo household mapping",
    },
    {
      name: "Student",
      id: r.studentId,
      value: r.studentName,
      icon: Users,
      origin: "Admissions · studentId",
    },
    {
      name: "Contract",
      id: r.contractId,
      value: "Signed · Grade " + r.contractGrade,
      icon: FileText,
      origin: "Admissions · GET /contracts",
    },
    {
      name: "Registration",
      id: r.sisGrade ? r.studentId : "No match",
      value: r.sisGrade ? "Grade " + r.sisGrade : "Missing registration",
      icon: School,
      origin: "Registrar · GET /students",
    },
    {
      name: "Payment",
      id: r.paymentId,
      value: money(r.depositCents),
      icon: Wallet,
      origin: "Finance · GET /payments",
    },
  ];
  function card(i: number) {
    const x = objects[i];
    return (
      <button key={i} aria-pressed={node === i} onClick={() => set(i)}>
        <x.icon />
        {x.name}
        <small>{x.id}</small>
      </button>
    );
  }
  return (
    <>
      <div className="filters">
        <select
          aria-label="Student"
          value={r.studentId}
          onChange={(e) => (location.hash = "relationships/" + e.target.value)}
        >
          {s.rows.map((x) => (
            <option key={x.studentId} value={x.studentId}>
              {x.studentName}
            </option>
          ))}
        </select>
        <a className="textlink" href={"#students/" + r.studentId}>
          View profile <ArrowRight />
        </a>
      </div>
      <article className="map">
        {card(0)}
        <i />
        {card(1)}
        <i />
        <div>{[2, 3, 4].map(card)}</div>
      </article>
      <article>
        <div className="eyebrow">Data lineage · {objects[node].name}</div>
        <h2>{objects[node].value}</h2>
        <p>
          {objects[node].origin} → Normalize school ID → Enrollment record ·{" "}
          {r.studentId}
        </p>
        <h3>Students in this household</h3>
        {s.rows
          .filter((x) => x.householdId === r.householdId)
          .map((x) => (
            <a
              className="line"
              href={"#relationships/" + x.studentId}
              key={x.studentId}
            >
              <Person r={x} />
              <ChevronRight />
            </a>
          ))}
      </article>
    </>
  );
}
function quantity(n: number, noun: string, plural = noun + "s") {
  return n + " " + (n === 1 ? noun : plural);
}
export function Pipeline({
  s,
  fail,
  busy,
}: {
  s: Snapshot;
  fail: () => void;
  busy: boolean;
}) {
  return (
    <>
      <div className="notice">
        Checkpoint {s.cursor} of 3 ·{" "}
        {
          [
            "",
            "Next sync adds Maya Chen’s registration.",
            "Next sync adds Leo Patel’s payment.",
            "All changes received. Reset the demo to replay.",
          ][s.cursor]
        }
      </div>
      <div className="sources">
        {(s.failedRun ?? s.metrics).map((m, i) => (
          <article key={i}>
            <div className="between">
              <Database />
              <small>{["API key", "Bearer token", "Basic auth"][i]}</small>
            </div>
            <h2>{["Admissions", "Registrar", "Finance"][i]}</h2>
            <code>GET /{["contracts", "students", "payments"][i]}</code>
            <p>
              <strong>
                {m.failed
                  ? "Latest request failed"
                  : s.failedRun
                    ? "Latest request succeeded · batch withheld"
                    : "Latest sync succeeded"}
              </strong>
              <br />
              {quantity(m.rows, "row")} · {quantity(m.pages, "page")} ·{" "}
              {quantity(m.retries, "retry", "retries")}
            </p>
            <small>
              {m.codes.length
                ? "HTTP " + m.codes.join(" → ")
                : "No HTTP response"}{" "}
              · {m.ms} ms
            </small>
            {s.failedRun && (
              <div className="previous">
                Last successful sync · checkpoint {s.cursor}
                <small>
                  HTTP {s.metrics[i].codes.join(" → ")} ·{" "}
                  {quantity(s.metrics[i].rows, "row")}
                  {s.lastSuccess
                    ? " · " + new Date(s.lastSuccess).toLocaleTimeString()
                    : ""}
                </small>
              </div>
            )}
          </article>
        ))}
      </div>
      <div className="grid">
        <article>
          <h2>Execution history</h2>
          {s.history.map((t, i) => (
            <div className="line" key={i}>
              {t}
            </div>
          ))}
        </article>
        <article>
          <h2>Initial import quality</h2>
          <p>{quantity(s.stats.duplicates, "duplicate")} merged</p>
          {s.stats.rejected.map((x) => (
            <p key={x}>{x}</p>
          ))}
          <button className="btn" disabled={busy} onClick={fail}>
            Simulate finance outage
          </button>
        </article>
      </div>
    </>
  );
}
export function Architecture() {
  return (
    <>
      <article>
        <div className="eyebrow">Running today</div>
        <h2>Three sources, one review queue</h2>
        <p>
          FastAPI connects simulated admissions, registrar and finance services.
          On Vercel they share one function using in-process HTTP. Local
          development runs separate Uvicorn servers.
        </p>
        {[
          "Vendor APIs · authentication, pagination and retries",
          "Python · normalize IDs, validate amounts and isolate conflicts",
          "TypeScript provider · apply incremental changes by checkpoint",
          "React · compare evidence and save decisions in this browser",
        ].map((t, i) => (
          <div className="line" key={t}>
            0{i + 1}　{t}
          </div>
        ))}
        <a className="textlink" href="#relationships">
          Explore the object model <ArrowRight />
        </a>
      </article>
      <article className="migration">
        <div className="eyebrow">
          Proposed migration · no live Foundry connection
        </div>
        <h2>Palantir Foundry and OSDK</h2>
        <p>
          The running workspace uses synthetic records and local reviews. The
          directory reads real public data. The design below requires a
          configured Foundry tenant.
        </p>
        <h3>Ingest and publish</h3>
        <p>
          Land each vendor response with its cursor, school, term and extraction
          time. Python transforms validate IDs and amounts, quarantine conflicts
          and join evidence into versioned enrollment records. Publish the batch
          before advancing its cursors.
        </p>
        <h3>Ontology objects and links</h3>
        <p>
          Scope keys by school. Include the term in enrollment and evidence
          keys.
        </p>
        <dl>
          {[
            ["Household · householdId", "Family name → students"],
            [
              "Student · studentId",
              "Name → household, enrollments and contracts",
            ],
            ["Contract · contractId", "Signed status and grade → student"],
            ["Registration · registrationId", "Registered grade → student"],
            ["Payment · paymentId", "Deposit cents → contract"],
            [
              "EnrollmentRecord · recordId",
              "Issues and source version → student, evidence and sync run",
            ],
            [
              "SyncRun · runId",
              "Cursors, status and retry counts → published records",
            ],
            [
              "ReviewEvent · eventId",
              "Actor, timestamp and decision → enrollment",
            ],
          ].map(([name, fields]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{fields}</dd>
            </div>
          ))}
        </dl>
        <h3>Query with the TypeScript OSDK</h3>
        <p>
          Register an OAuth 2.0 public client with Authorization Code and PKCE.
          Generate the school SDK in Developer Console. Inject the authenticated
          provider into React. These examples use proposed object and link
          names.
        </p>
        <pre tabIndex={0} aria-label="Proposed OSDK example">
          <code>{`const records = client(EnrollmentRecord)
  .where({ schoolId: { $eq: schoolId } });
const page = await records.fetchPage({
  $pageSize: 50,
  $nextPageToken: token
});

const student: Osdk.Instance<Student> =
  await client(Student).fetchOne(studentKey);
const contracts = await student.$link
  .contracts.fetchPage({ $pageSize: 25 });`}</code>
        </pre>
        <h3>Govern the review decision</h3>
        <p>
          Allow school-scoped readers to inspect evidence. Only reviewers may
          run the Action. Check the current source version on the server, reject
          stale decisions and append an audit event with the authenticated
          actor. Keep vendor records read-only.
        </p>
        <pre tabIndex={0} aria-label="Proposed review Action">
          <code>{`await client(setReviewStatus).applyAction({
  recordId, reviewed, expectedVersion
});`}</code>
        </pre>
        <p>
          The provider boundary compiles against the installed SDK libraries.
          Generated types, sign-in, permissions and Actions still need tenant
          validation.
        </p>
        <div className="flex">
          <a href="/architecture.md" download className="btn">
            <Download />
            Download architecture notes
          </a>
          <a
            className="textlink"
            href="https://github.com/nathaniel-t-stoddard/rollcall"
          >
            GitHub repository ↗
          </a>
        </div>
      </article>
    </>
  );
}
