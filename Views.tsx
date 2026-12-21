import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronRight,
  Search,
  Users,
  ClipboardCheck,
  TriangleAlert,
  Wallet,
  House,
  School,
  FileText,
  Download,
  CircleCheck,
  CircleX,
  Clock,
  RotateCw,
  Rows3,
  Filter,
  X,
} from "lucide-react";
import type { Snapshot, Row } from "./provider";
import {
  Person,
  Badge,
  status,
  money,
  Profile,
  Select,
  Tip,
  family,
  date,
  sourceInfo,
} from "./ui";

// Every family is asked for the same enrollment deposit per student.
const DEPOSIT = 100000;
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
function quantity(n: number, noun: string, plural = noun + "s") {
  return n.toLocaleString("en-US") + " " + (n === 1 ? noun : plural);
}
/** A large figure with a label, context line and optional progress bar. */
function Kpi({
  icon: Icon,
  label,
  value,
  note,
  href,
  progress,
  tone,
  info,
}: {
  icon: typeof Users;
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
  progress?: number;
  tone?: "warn" | "good";
  info?: string;
}) {
  const body = (
    <>
      <span className="kpi-label">
        <Icon aria-hidden="true" />
        {label}
      </span>
      <strong>{value}</strong>
      {progress !== undefined && (
        <span className="meter" aria-hidden="true">
          <i style={{ width: Math.min(100, progress) + "%" }} />
        </span>
      )}
      {note && <small>{note}</small>}
    </>
  );
  const cls = "panel kpi" + (tone ? " " + tone : "");
  return href ? (
    <a className={cls} href={href}>
      {body}
    </a>
  ) : (
    <div className={cls}>
      {body}
      {info && <Tip label={label.toLowerCase()}>{info}</Tip>}
    </div>
  );
}
export function Overview({ s }: { s: Snapshot }) {
  const [by, set] = useState<"grade" | "issue">("grade");
  const open = s.rows.filter((r) => status(r) === "Open"),
    clear = s.rows.filter((r) => status(r) === "Clear"),
    reviewed = s.rows.length - open.length - clear.length;
  const total = s.rows.reduce((n, r) => n + (r.depositCents ?? 0), 0);
  const expected = s.rows.length * DEPOSIT;
  const families = new Set(s.rows.map((r) => r.householdId)).size;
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
        <Kpi
          icon={Users}
          label="Signed contracts"
          value={s.rows.length}
          note={"Students in " + quantity(families, "family", "families")}
          href="#students"
        />
        <Kpi
          icon={TriangleAlert}
          label="Needs review"
          value={open.length}
          note={pct(open.length, s.rows.length) + "% of students"}
          progress={pct(open.length, s.rows.length)}
          tone="warn"
          href="#review"
        />
        <Kpi
          icon={ClipboardCheck}
          label="Clear records"
          value={clear.length}
          note={
            pct(clear.length, s.rows.length) + "% match in all three systems"
          }
          progress={pct(clear.length, s.rows.length)}
          tone="good"
          href="#students/Clear"
        />
        <Kpi
          icon={Wallet}
          label="Known deposits"
          value={money(total)}
          note={
            "of " +
            money(expected) +
            " expected · " +
            pct(total, expected) +
            "%"
          }
          progress={pct(total, expected)}
          tone="good"
          href="#records/payments"
        />
      </div>
      <div className="grid">
        <article>
          <div className="between">
            <h2>Enrollment Mix</h2>
            <Select
              label="Group enrollment"
              value={by}
              onChange={set}
              options={[
                ["grade", "By grade"],
                ["issue", "By issue"],
              ]}
            />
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
          <h2>Review Status</h2>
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
              <strong>{pct(clear.length, s.rows.length)}%</strong>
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
          <h2>Needs Review</h2>
          <a className="pill-link" href="#review">
            Open queue <b>{open.length}</b> <ArrowRight />
          </a>
        </div>
        <div className="list">
          {open.slice(0, 5).map((r) => (
            <a
              className="line"
              key={r.studentId}
              href={"#review/" + r.studentId}
            >
              <Person r={r} />
              <span className="chips">
                {r.issues.map((i) => (
                  <span className="chip" key={i}>
                    {i}
                  </span>
                ))}
              </span>
              <ChevronRight />
            </a>
          ))}
        </div>
        {!open.length && <p>All cases reviewed.</p>}
      </article>
    </>
  );
}
const issueTypes = [
  "Missing registration",
  "Grade mismatch",
  "Deposit pending",
  "Verify deposit",
  "Verify registration",
];
const rank = { Open: 0, Reviewed: 1, Clear: 2 };
const columns = [
  [
    "name",
    "Student",
    (a: Row, b: Row) => a.studentName.localeCompare(b.studentName),
  ],
  [
    "id",
    "ID",
    (a: Row, b: Row) =>
      Number(a.studentId.slice(1)) - Number(b.studentId.slice(1)),
  ],
  ["grade", "Grade", (a: Row, b: Row) => a.contractGrade - b.contractGrade],
  [
    "deposit",
    "Deposit",
    (a: Row, b: Row) => (a.depositCents ?? -1) - (b.depositCents ?? -1),
  ],
  ["status", "Status", (a: Row, b: Row) => rank[status(a)] - rank[status(b)]],
] as const;
type Column = (typeof columns)[number][0];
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
  const [q, set] = useState("");
  const [sort, order] = useState<{ key: Column; desc: boolean }>(
    target === "deposits"
      ? { key: "deposit", desc: true }
      : { key: "id", desc: false },
  );
  const initial = ["Open", "Reviewed", "Clear"].includes(target)
    ? target
    : queue && !target
      ? "Open"
      : "All";
  const [state, select] = useState(initial);
  const [grade, setGrade] = useState(
    target.startsWith("grade-") ? target.slice(6) : "All",
  );
  const [issue, change] = useState(
    issueTypes.includes(target) ? target : "All",
  );
  const compare = columns.find((c) => c[0] === sort.key)![2];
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
          family(r),
          r.householdId,
          r.paymentId,
          r.contractId,
          r.guardian,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    // Sort by the chosen column, then by student ID so ties keep a stable order.
    .sort(
      (a, b) => (sort.desc ? -1 : 1) * compare(a, b) || columns[1][2](a, b),
    );
  const [picked, pick] = useState(target);
  const r = list.find((x) => x.studentId === picked) ?? list[0];
  function choose(x: Row) {
    pick(x.studentId);
    if (matchMedia("(max-width: 900px)").matches)
      document.querySelector(".detail")?.scrollIntoView();
  }
  function csv() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          [
            "Student ID,Name,Family,Grade,SIS grade,Deposit cents,Status,Issue",
            ...list.map((x) =>
              [
                x.studentId,
                x.studentName,
                family(x),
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
  const filtered = q || state !== initial || grade !== "All" || issue !== "All";
  return (
    <>
      <div className="filters">
        <label>
          <Search />
          <input
            aria-label="Search records"
            placeholder="Name, family, guardian or ID…"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <Select
          label="Status"
          value={state}
          onChange={select}
          options={["All", "Open", "Reviewed", ...(queue ? [] : ["Clear"])].map(
            (t) => [t, t === "All" ? "All statuses" : t] as const,
          )}
        />
        <Select
          label="Grade"
          value={grade}
          onChange={setGrade}
          options={[
            ["All", "All grades"],
            ...[6, 7, 8, 9, 10, 11].map(
              (g) => [String(g), "Grade " + g] as const,
            ),
          ]}
        />
        <Select
          label="Issue"
          value={issue}
          onChange={change}
          options={[
            ["All", "All issues"],
            ...issueTypes.map((t) => [t, t] as const),
          ]}
        />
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
            {filtered ? (
              <button
                className="textlink"
                onClick={() => {
                  set("");
                  select(initial);
                  setGrade("All");
                  change("All");
                }}
              >
                <Filter aria-hidden="true" />
                Clear filters
              </button>
            ) : (
              <small>2026–27 school year</small>
            )}
          </div>
          <div className="scroll">
            <table className="roster">
              <thead>
                <tr>
                  {columns.map(([key, label]) => (
                    <th
                      key={key}
                      scope="col"
                      className={"col-" + key}
                      aria-sort={
                        sort.key === key
                          ? sort.desc
                            ? "descending"
                            : "ascending"
                          : undefined
                      }
                    >
                      <button
                        onClick={() =>
                          order({
                            key,
                            desc:
                              sort.key === key ? !sort.desc : key === "deposit",
                          })
                        }
                      >
                        {label}
                        {sort.key !== key ? (
                          <ArrowUpDown aria-hidden="true" />
                        ) : sort.desc ? (
                          <ArrowDown aria-hidden="true" />
                        ) : (
                          <ArrowUp aria-hidden="true" />
                        )}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((x) => (
                  <tr
                    key={x.studentId}
                    className={x === r ? "picked" : undefined}
                    onClick={() => choose(x)}
                  >
                    <td className="col-name">
                      <button
                        className="record"
                        aria-pressed={x === r}
                        onClick={(e) => {
                          e.stopPropagation();
                          choose(x);
                        }}
                      >
                        <Person r={x} sub={family(x)} />
                      </button>
                    </td>
                    <td className="col-id">{x.studentId}</td>
                    <td className="col-grade">{x.contractGrade}</td>
                    <td
                      className={
                        "col-deposit" + (x.depositCents ? "" : " warn")
                      }
                    >
                      {money(x.depositCents)}
                    </td>
                    <td className="col-status">
                      <Badge r={x} />
                      <small>{x.issues.join(", ") || "No issues"}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!r && <p>No matching records.</p>}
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
const tabs = [
  [
    "contracts",
    "Contracts",
    FileText,
    "Admissions · GET /contracts",
    sourceInfo.contract,
  ],
  [
    "registrations",
    "Registrations",
    School,
    "Registrar · GET /students",
    sourceInfo.registration,
  ],
  [
    "payments",
    "Family payments",
    Wallet,
    "Finance · GET /payments",
    sourceInfo.payment,
  ],
] as const;
type Tab = (typeof tabs)[number][0];
/** Source records from each system, optionally narrowed to one student or family. */
export function Records({ s, target }: { s: Snapshot; target: string }) {
  const [rawTab = "contracts", focus = ""] = target.split("/");
  const tab: Tab = tabs.some((t) => t[0] === rawTab)
    ? (rawTab as Tab)
    : "contracts";
  const [q, set] = useState("");
  const student = s.rows.find((x) => x.studentId === focus);
  const householdId =
    student?.householdId ??
    (s.rows.some((x) => x.householdId === focus) ? focus : "");
  const scope = student
    ? tab === "payments"
      ? s.rows.filter((x) => x.householdId === student.householdId)
      : [student]
    : householdId
      ? s.rows.filter((x) => x.householdId === householdId)
      : s.rows;
  const match = (r: Row) =>
    [
      r.studentName,
      r.studentId,
      family(r),
      r.contractId,
      r.registrationId,
      r.paymentId,
      r.guardian,
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase());
  const rows = scope.filter(match);
  const label = student
    ? student.studentName
    : householdId
      ? family(scope[0])
      : "";
  const current = tabs.find((t) => t[0] === tab)!;
  const studentLink = (r: Row) => (
    <a href={"#students/" + r.studentId}>
      <Person r={r} sub={family(r)} />
    </a>
  );
  const payments = [...new Set(rows.map((r) => r.householdId))].map((h) => {
    const kids = s.rows.filter((x) => x.householdId === h);
    return {
      id: kids[0].paymentId,
      kids,
      paid: kids.reduce((n, x) => n + (x.depositCents ?? 0), 0),
      method: kids.find((x) => x.method)?.method,
      on: kids
        .map((x) => x.paidOn)
        .filter(Boolean)
        .sort()[0],
    };
  });
  return (
    <>
      <nav className="tabs" aria-label="Record type">
        {tabs.map(([key, name, Icon]) => (
          <a
            key={key}
            href={"#records/" + key + (focus ? "/" + focus : "")}
            aria-current={key === tab ? "page" : undefined}
          >
            <Icon aria-hidden="true" />
            {name}
          </a>
        ))}
      </nav>
      <div className="filters">
        <label>
          <Search />
          <input
            aria-label="Search source records"
            placeholder="Student, family, guardian or record ID…"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {label && (
          <a className="chip filter" href={"#records/" + tab}>
            Showing {label}
            <X aria-label="Show all records" />
          </a>
        )}
      </div>
      <article>
        <div className="between">
          <div>
            <h2 className="with-tip">
              {current[1]}{" "}
              <Tip label={current[1].toLowerCase()}>{current[4]}</Tip>
            </h2>
            <small>
              Source · <code>{current[3]}</code> ·{" "}
              {tab === "payments"
                ? quantity(payments.length, "payment") +
                  " covering " +
                  quantity(rows.length, "student")
                : quantity(rows.length, "record")}
            </small>
          </div>
        </div>
        {tab === "contracts" && (
          <div className="table-scroll">
            <table className="ledger">
              <thead>
                <tr>
                  <th scope="col">Contract</th>
                  <th scope="col">Student</th>
                  <th scope="col">Grade</th>
                  <th scope="col">Guardian</th>
                  <th scope="col">Signed</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.contractId}
                    className={r === student ? "picked" : undefined}
                  >
                    <td>
                      <code>{r.contractId}</code>
                    </td>
                    <td>{studentLink(r)}</td>
                    <td>Grade {r.contractGrade}</td>
                    <td>{r.guardian ?? "—"}</td>
                    <td>{date(r.signedOn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === "registrations" && (
          <div className="table-scroll">
            <table className="ledger">
              <thead>
                <tr>
                  <th scope="col">Registration</th>
                  <th scope="col">Student</th>
                  <th scope="col">SIS grade</th>
                  <th scope="col">Homeroom</th>
                  <th scope="col">Matches contract</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const ok = r.sisGrade === r.contractGrade;
                  return (
                    <tr
                      key={r.studentId}
                      className={r === student ? "picked" : undefined}
                    >
                      <td>
                        <code>{r.registrationId ?? "—"}</code>
                      </td>
                      <td>{studentLink(r)}</td>
                      <td>{r.sisGrade ? "Grade " + r.sisGrade : "Missing"}</td>
                      <td>{r.homeroom ?? "—"}</td>
                      <td>
                        <span className={"state " + (ok ? "good" : "warn")}>
                          {ok ? (
                            <CircleCheck aria-hidden="true" />
                          ) : (
                            <CircleX aria-hidden="true" />
                          )}
                          {ok
                            ? "Yes"
                            : r.sisGrade
                              ? "Contract says grade " + r.contractGrade
                              : "Not in SIS export"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {tab === "payments" &&
          payments.map((p) => (
            <section
              className="payment"
              key={p.id}
              aria-label={"Payment " + p.id}
            >
              <div className="between">
                <div>
                  <b>
                    <code>{p.id}</code> · {family(p.kids[0])}
                  </b>
                  <small>
                    {[
                      p.method,
                      p.on && "Paid " + date(p.on),
                      quantity(p.kids.length, "deposit"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </div>
                <strong>
                  {money(p.paid)}
                  <small>of {money(p.kids.length * DEPOSIT)}</small>
                </strong>
              </div>
              <span className="meter" aria-hidden="true">
                <i
                  style={{ width: pct(p.paid, p.kids.length * DEPOSIT) + "%" }}
                />
              </span>
              {p.kids.map((r) => (
                <div
                  className={"line" + (r === student ? " picked" : "")}
                  key={r.studentId}
                >
                  {studentLink(r)}
                  <span className={r.depositCents ? "" : "warn"}>
                    {r.depositCents === null
                      ? "Amount unreadable"
                      : r.depositCents === 0
                        ? "Not received"
                        : money(r.depositCents)}
                  </span>
                </div>
              ))}
            </section>
          ))}
        {!rows.length && <p>No matching records.</p>}
      </article>
    </>
  );
}
/** One family's records: every student, their own contract and registration, and the shared payment. */
export function Relationships({ s, target }: { s: Snapshot; target: string }) {
  const student = s.rows.find((x) => x.studentId === target);
  const householdId =
    student?.householdId ??
    (s.rows.some((x) => x.householdId === target)
      ? target
      : s.rows[0].householdId);
  const kids = s.rows.filter((x) => x.householdId === householdId);
  const households = [
    ...new Map(s.rows.map((x) => [x.householdId, x])).values(),
  ];
  const [node, set] = useState<string>(
    student ? "student:" + student.studentId : "household",
  );
  const paid = kids.reduce((n, x) => n + (x.depositCents ?? 0), 0);
  const head = kids[0];
  type Node = {
    key: string;
    kind: string;
    id: string;
    title: string;
    origin: string;
    facts: [string, ReactNode][];
    href: string;
    warn?: boolean;
  };
  const nodes: Node[] = [
    {
      key: "household",
      kind: "Family",
      id: householdId,
      title: family(head),
      origin: "Demo household mapping",
      facts: [
        ["Guardian", head.guardian ?? "—"],
        ["Students", kids.map((k) => k.studentName).join(", ")],
      ],
      href: "#records/contracts/" + householdId,
    },
    ...kids.flatMap((k): Node[] => [
      {
        key: "student:" + k.studentId,
        kind: "Student",
        id: k.studentId,
        title: k.studentName,
        origin: "Admissions · studentId",
        facts: [
          ["Grade", "Grade " + k.contractGrade],
          ["Status", status(k)],
          ["Issues", k.issues.join(", ") || "None"],
        ],
        href: "#students/" + k.studentId,
        warn: status(k) === "Open",
      },
      {
        key: "contract:" + k.studentId,
        kind: "Contract",
        id: k.contractId,
        title: "Signed · Grade " + k.contractGrade,
        origin: "Admissions · GET /contracts",
        facts: [
          ["Guardian", k.guardian ?? "—"],
          ["Signed", date(k.signedOn)],
        ],
        href: "#records/contracts/" + k.studentId,
      },
      {
        key: "registration:" + k.studentId,
        kind: "Registration",
        id: k.registrationId ?? "No match",
        title: k.sisGrade ? "Grade " + k.sisGrade : "Missing registration",
        origin: "Registrar · GET /students",
        facts: [
          ["Homeroom", k.homeroom ?? "—"],
          ["Registered", date(k.registeredOn)],
        ],
        href: "#records/registrations/" + k.studentId,
        warn: k.sisGrade !== k.contractGrade,
      },
    ]),
    {
      key: "payment",
      kind: "Family payment",
      id: head.paymentId,
      title: money(paid) + " of " + money(kids.length * DEPOSIT),
      origin: "Finance · GET /payments",
      facts: kids.map(
        (k) => [k.studentName, money(k.depositCents)] as [string, ReactNode],
      ),
      href: "#records/payments/" + householdId,
      warn: paid < kids.length * DEPOSIT,
    },
  ];
  const active = nodes.find((n) => n.key === node) ?? nodes[0];
  const card = (key: string, Icon: typeof Users, small?: boolean) => {
    const n = nodes.find((x) => x.key === key)!;
    return (
      <button
        key={key}
        className={(small ? "leaf" : "") + (n.warn ? " warn" : "")}
        aria-pressed={node === key}
        onClick={() => set(key)}
      >
        <Icon aria-hidden="true" />
        <span>
          <em>{n.kind}</em>
          {n.kind === "Student" || n.kind === "Family" ? n.title : n.id}
          <small>
            {n.kind === "Student"
              ? "Grade " + kids.find((k) => k.studentId === n.id)?.contractGrade
              : n.kind === "Family"
                ? quantity(kids.length, "student")
                : n.title}
          </small>
        </span>
      </button>
    );
  };
  return (
    <>
      <div className="filters">
        <Select
          label="Family"
          value={householdId}
          onChange={(v) => (location.hash = "relationships/" + v)}
          options={households.map(
            (x) =>
              [
                x.householdId,
                family(x) +
                  " · " +
                  quantity(
                    s.rows.filter((k) => k.householdId === x.householdId)
                      .length,
                    "student",
                  ),
              ] as const,
          )}
        />
        <p className="hint">
          Each student has their own contract and registration. One family
          payment covers every child’s deposit.
        </p>
      </div>
      <article
        className="tree"
        style={{ "--kids": kids.length } as React.CSSProperties}
      >
        <div className="tier">{card("household", House)}</div>
        <div className="kids">
          {kids.map((k) => (
            <div
              className={"kid" + (k === student ? " focus" : "")}
              key={k.studentId}
            >
              {card("student:" + k.studentId, Users)}
              {card("contract:" + k.studentId, FileText, true)}
              {card("registration:" + k.studentId, School, true)}
            </div>
          ))}
        </div>
        <div className="tier shared">{card("payment", Wallet)}</div>
      </article>
      <article>
        <div className="eyebrow">
          Data lineage · {active.kind} · {active.id}
        </div>
        <h2>{active.title}</h2>
        <p className="lineage">
          <span>{active.origin}</span>
          <ArrowRight aria-hidden="true" />
          <span>Normalize school ID</span>
          <ArrowRight aria-hidden="true" />
          <span>Enrollment record</span>
        </p>
        <dl className="facts">
          {active.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <a className="textlink" href={active.href}>
          Open{" "}
          {active.kind === "Student" ? "student profile" : "source records"}{" "}
          <ArrowRight />
        </a>
      </article>
    </>
  );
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
  const runs = s.failedRun ?? s.metrics;
  const read = s.metrics.reduce((n, m) => n + m.rows, 0);
  const slowest = Math.max(...s.metrics.map((m) => m.ms));
  const retries = s.metrics.reduce((n, m) => n + m.retries, 0);
  const steps = ["Initial import", "Registration update", "Payment update"];
  return (
    <>
      <div className="kpis">
        <Kpi
          icon={Users}
          label="Records reconciled"
          value={s.rows.length}
          note="Students in the review dataset"
          info="Contracts, registrations and payments joined into one record per signed student."
        />
        <Kpi
          icon={Rows3}
          label="Source rows read"
          value={read}
          note={
            "Across 3 systems · " +
            quantity(
              s.metrics.reduce((n, m) => n + m.pages, 0),
              "page",
            )
          }
          info="Rows returned by the last successful sync. Updates after the first import only return changes."
        />
        <Kpi
          icon={Clock}
          label="Sync time"
          value={
            slowest >= 1000
              ? (slowest / 1000).toFixed(1) + " s"
              : slowest + " ms"
          }
          note="The three sources are read in parallel"
          info="Time for the slowest source, including retries and back-off."
        />
        <Kpi
          icon={RotateCw}
          label="Retries"
          value={retries}
          note={
            quantity(s.stats.rejected.length, "row") +
            " rejected · " +
            quantity(s.stats.duplicates, "duplicate") +
            " merged"
          }
          tone={retries ? "warn" : undefined}
          info="Requests repeated after a 429 rate limit or 503 outage. Rejected rows never reach the review queue."
        />
      </div>
      <article className="stepper">
        <div className="between">
          <h2>Incremental Sync</h2>
          <small>
            {
              [
                "",
                "Next sync adds Maya Chen’s registration.",
                "Next sync adds Leo Patel’s payment.",
                "All changes received. Reset the demo to replay.",
              ][s.cursor]
            }
          </small>
        </div>
        <ol>
          {steps.map((t, i) => (
            <li
              key={t}
              className={
                i + 1 <= s.cursor ? "done" : i === s.cursor ? "now" : ""
              }
              aria-current={i === s.cursor ? "step" : undefined}
            >
              <b>{i + 1}</b>
              <span>
                {t}
                <small>
                  {i + 1 <= s.cursor
                    ? "Checkpoint " + (i + 1) + " · done"
                    : i === s.cursor
                      ? "Next sync"
                      : "Checkpoint " + (i + 1)}
                </small>
              </span>
            </li>
          ))}
        </ol>
        <div className="notice">
          Checkpoint {s.cursor} of 3 · A checkpoint only advances after every
          source succeeds, so a failed sync can be retried safely.
        </div>
      </article>
      <div className="sources">
        {runs.map((m, i) => (
          <article key={i} className={m.failed ? "failed" : undefined}>
            <div className="between">
              <span className={"state " + (m.failed ? "warn" : "good")}>
                {m.failed ? (
                  <CircleX aria-hidden="true" />
                ) : (
                  <CircleCheck aria-hidden="true" />
                )}
                {m.failed
                  ? "Latest request failed"
                  : s.failedRun
                    ? "Latest request succeeded · batch withheld"
                    : "Latest sync succeeded"}
              </span>
              <small>{["API key", "Bearer token", "Basic auth"][i]}</small>
            </div>
            <h2>{["Admissions", "Registrar", "Finance"][i]}</h2>
            <code>GET /{["contracts", "students", "payments"][i]}</code>
            <dl className="stats">
              <div>
                <dt>Rows</dt>
                <dd>{m.rows}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{m.ms} ms</dd>
              </div>
              <div>
                <dt>Pages</dt>
                <dd>{m.pages}</dd>
              </div>
              <div>
                <dt>Retries</dt>
                <dd>{m.retries}</dd>
              </div>
            </dl>
            <div className="codes">
              {m.codes.length ? (
                <>
                  HTTP{" "}
                  {m.codes
                    .reduce<[number, number][]>(
                      (runs, c) => (
                        runs.at(-1)?.[0] === c
                          ? runs.at(-1)![1]++
                          : runs.push([c, 1]),
                        runs
                      ),
                      [],
                    )
                    .map(([c, n], k) => (
                      <span
                        key={k}
                        className={"code c" + String(c)[0]}
                        aria-hidden="true"
                      >
                        {c}
                        {n > 1 && " ×" + n}
                      </span>
                    ))}
                  <span className="sr-only">
                    {"HTTP " + m.codes.join(" → ")}
                  </span>
                </>
              ) : (
                "No HTTP response"
              )}
            </div>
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
          <h2>Execution History</h2>
          {s.history.map((t, i) => (
            <div className="line" key={i}>
              {t}
            </div>
          ))}
        </article>
        <article>
          <h2>Initial Import Quality</h2>
          <div className="quality">
            <div>
              <strong>{s.stats.duplicates}</strong>
              <small>
                {s.stats.duplicates === 1
                  ? "duplicate merged"
                  : "duplicates merged"}
              </small>
            </div>
            <div className="warn">
              <strong>{s.stats.rejected.length}</strong>
              <small>rows rejected</small>
            </div>
          </div>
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
        <h2>Three Sources, One Review Queue</h2>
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
