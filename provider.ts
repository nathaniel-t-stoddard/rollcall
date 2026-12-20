export type Row = {
  studentId: string;
  studentName: string;
  householdId: string;
  household: string;
  contractId: string;
  paymentId: string;
  contractGrade: number;
  sisGrade: number | null;
  depositCents: number | null;
  issues: string[];
  reviewed?: boolean;
};
type Metric = {
  pages: number;
  rows: number;
  codes: number[];
  ms: number;
  retries: number;
};
export type Snapshot = {
  rows: Row[];
  cursor: number;
  metrics: Metric[];
  stats: { duplicates: number; rejected: string[] };
  history: string[];
};
export interface Provider {
  load(): Promise<Snapshot>;
  sync(s: Snapshot, outage?: boolean): Promise<Snapshot>;
  review(s: Snapshot, r: Row): Promise<Snapshot>;
  reset(): Promise<Snapshot>;
}
const key = "rollcall-demo-v3";
function save(data: Snapshot, event: string) {
  const next = {
    ...data,
    history: [
      new Date().toLocaleTimeString() + "   " + event,
      ...data.history,
    ].slice(0, 20),
  };
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}
async function sync(s?: Snapshot, outage = false) {
  const response = await fetch(
    "/api?after=" + (s?.cursor ?? 0) + "&outage=" + Number(outage),
    { cache: "no-store", signal: AbortSignal.timeout(18000) },
  );
  if (!response.ok)
    throw Error(
      outage
        ? "Finance returned 503 on all three attempts. The checkpoint is unchanged."
        : "Sync failed. The previous checkpoint is unchanged.",
    );
  const d = await response.json();
  if (!s)
    return save({ ...d, history: [] }, "Initial import · 12 signed contracts");
  const rows = s.rows.map((row) => {
    const registration = d.registrations.find(
      (x: { studentId: string }) => x.studentId === row.studentId,
    );
    const payment = d.payments.find(
      (x: { reference: string }) =>
        x.reference.replace("-", "") === row.studentId,
    );
    if (!registration && !payment) return row;
    const sisGrade = registration?.grade ?? row.sisGrade;
    const depositCents = payment
      ? Math.round(Number(payment.deposit.replace(/[$,]/g, "")) * 100)
      : row.depositCents;
    if (payment && !Number.isFinite(depositCents))
      throw Error("Invalid payment delta");
    const issues = [];
    if (sisGrade == null) issues.push("Missing registration");
    else if (sisGrade !== row.contractGrade) issues.push("Grade mismatch");
    if (depositCents == null) issues.push("Verify deposit");
    else if (!depositCents) issues.push("Deposit pending");
    return { ...row, sisGrade, depositCents, issues, reviewed: false };
  });
  return save(
    { ...s, rows, cursor: d.cursor, metrics: d.metrics },
    s.cursor === 1
      ? "S101 · registration received"
      : s.cursor === 2
        ? "S104 · deposit received"
        : "Sync complete · no changes",
  );
}
export const api: Provider & { failed: (s: Snapshot) => Snapshot } = {
  failed(s) {
    try {
      return save(s, "Failed · checkpoint preserved");
    } catch {
      return s;
    }
  },
  async load() {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : sync();
  },
  sync,
  async review(s, r) {
    return save(
      {
        ...s,
        rows: s.rows.map((x) =>
          x.studentId === r.studentId ? { ...x, reviewed: !x.reviewed } : x,
        ),
      },
      r.studentId + (r.reviewed ? " · reopened" : " · marked reviewed"),
    );
  },
  reset: () => sync(),
};
