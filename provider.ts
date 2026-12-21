import { z } from "zod";
const count = z.number().int().nonnegative();
const text = z.string().trim().min(1);
const grade = z.number().int().min(1).max(12);
const id = z.string().regex(/^S[0-9]+$/);
const row = z.object({
  studentId: id,
  studentName: text,
  householdId: text,
  household: text,
  contractId: text,
  paymentId: text,
  contractGrade: grade,
  sisGrade: grade.nullable(),
  depositCents: count.nullable(),
  issues: z.array(text),
  reviewed: z.boolean().optional(),
  // Source-record details. Optional so a record without them still loads.
  registrationId: text.nullish(),
  guardian: text.nullish(),
  signedOn: text.nullish(),
  homeroom: text.nullish(),
  registeredOn: text.nullish(),
  method: text.nullish(),
  paidOn: text.nullish(),
});
const metric = z.object({
  pages: count,
  rows: count,
  codes: z.array(z.number().int().min(100).max(599)),
  ms: count,
  retries: count,
  failed: z.boolean().default(false),
});
const metrics = z.array(metric).length(3);
const fields = {
  cursor: count.min(1).max(3),
  metrics: metrics.refine((ms) =>
    ms.every((m) => !m.failed && m.codes.at(-1) === 200),
  ),
  stats: z.object({ duplicates: count, rejected: z.array(text) }),
};
const snapshot = z.object({
  ...fields,
  rows: z
    .array(row)
    .nonempty()
    .refine((rs) => new Set(rs.map((r) => r.studentId)).size === rs.length),
  history: z.array(text),
  failedRun: metrics.optional(),
  lastSuccess: text.optional(),
});
const delta = z.object({
  ...fields,
  registrations: z.array(z.object({ studentId: id, grade })),
  payments: z.array(
    z.object({
      reference: z.string().regex(/^S-?[0-9]+$/),
      deposit: z.string().regex(/^\$?(?:\d+|\d{1,3}(?:,\d{3})+)\.\d{2}$/),
    }),
  ),
});
export type Snapshot = z.infer<typeof snapshot>;
export type Row = z.infer<typeof row>;
export interface Provider {
  load(): Promise<Snapshot>;
  sync(s: Snapshot, outage?: boolean): Promise<Snapshot>;
  review(s: Snapshot, r: Row): Promise<Snapshot>;
  reset(): Promise<Snapshot>;
}
const key = "rollcall-demo-v4";
// A tab that read an older snapshot must not overwrite a later review or sync.
// This is a best-effort stale-write guard, not a multi-user transaction.
const originals = new WeakMap<Snapshot, string>();
function rejectStale(s: Snapshot) {
  const original = originals.get(s);
  if (original !== undefined && localStorage.getItem(key) !== original)
    throw Error("The demo changed in another tab. Refresh before continuing.");
}
function save(data: Snapshot, event: string) {
  const next = {
    ...data,
    history: [
      new Date().toLocaleTimeString() + "   " + event,
      ...data.history,
    ].slice(0, 20),
  };
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(key, raw);
    originals.set(next, raw);
  } catch {
    throw Error("Could not save the demo. Allow browser storage and retry.");
  }
  return next;
}
function applyDelta(s: Snapshot, raw: unknown): Snapshot {
  const d = delta.parse(raw);
  if (
    d.cursor !== Math.min(3, s.cursor + 1) ||
    d.registrations.length !== Number(s.cursor === 1) ||
    d.payments.length !== Number(s.cursor === 2)
  )
    throw Error("Incomplete change set");
  const registration = d.registrations[0],
    payment = d.payments[0];
  const target = registration?.studentId ?? payment?.reference.replace("-", "");
  if ((registration && target !== "S101") || (payment && target !== "S104"))
    throw Error("Unexpected delta for this checkpoint");
  if (target && !s.rows.some((r) => r.studentId === target))
    throw Error("Unknown student");
  const rows = s.rows.map((r) => {
    if (r.studentId !== target) return r;
    const sisGrade = registration?.grade ?? r.sisGrade;
    const depositCents = payment
      ? Number(payment.deposit.replace(/[$,.]/g, ""))
      : r.depositCents;
    if (sisGrade === r.sisGrade && depositCents === r.depositCents) return r;
    const issues = [];
    if (sisGrade === null)
      issues.push(
        r.issues.includes("Verify registration")
          ? "Verify registration"
          : "Missing registration",
      );
    else if (sisGrade !== r.contractGrade) issues.push("Grade mismatch");
    if (depositCents === null) issues.push("Verify deposit");
    else if (!depositCents) issues.push("Deposit pending");
    const today = new Date().toISOString().slice(0, 10);
    return {
      ...r,
      sisGrade,
      depositCents,
      issues,
      reviewed: false,
      ...(registration && {
        registrationId: "R-" + r.studentId.slice(1),
        registeredOn: today,
      }),
      ...(payment && { paidOn: today }),
    };
  });
  return snapshot.parse({
    ...s,
    rows,
    cursor: d.cursor,
    metrics: d.metrics,
    failedRun: undefined,
  });
}
async function sync(s?: Snapshot, outage = false) {
  let raw: unknown;
  try {
    const response = await fetch(
      "/api?after=" +
        (s?.cursor ?? 0) +
        "&outage=" +
        Number(outage) +
        "&report=1",
      { cache: "no-store", signal: AbortSignal.timeout(18000) },
    );
    if (response.status === 429) throw Error("rate");
    if (!response.ok) throw Error();
    raw = await response.json();
  } catch (err) {
    throw Error(
      err instanceof Error && err.message === "rate"
        ? "Request limit reached. Wait a minute before retrying."
        : "Could not reach all sources. No changes were saved.",
    );
  }
  if (s) rejectStale(s);
  if (s && outage) {
    const report = z
      .object({ failed: z.literal(true), metrics, cursor: z.literal(s.cursor) })
      .safeParse(raw);
    if (!report.success || !report.data.metrics.some((m) => m.failed))
      throw Error("Invalid run report. Checkpoint preserved.");
    const failedRun = report.data.metrics;
    return save(
      { ...s, failedRun },
      "Failed · " +
        failedRun
          .map((m, i) =>
            m.failed
              ? ["Admissions", "Registrar", "Finance"][i] +
                " " +
                m.codes.join(" → ")
              : "",
          )
          .filter(Boolean)
          .join(", ") +
        " · checkpoint preserved",
    );
  }
  let next: Snapshot;
  try {
    next = s
      ? applyDelta(s, raw)
      : snapshot.parse({ ...(raw as object), history: [] });
    if (!s && next.cursor !== 1) throw Error();
  } catch {
    throw Error("Invalid source data. No changes were saved.");
  }
  const event = !s
    ? `Initial import · ${next.rows.length} signed contracts`
    : s.cursor === 3
      ? "Sync complete · no changes"
      : s.cursor === 1
        ? "S101 · registration received"
        : "S104 · deposit received";
  return save({ ...next, lastSuccess: new Date().toISOString() }, event);
}
export const api: Provider = {
  async load() {
    let raw: string | null;
    try {
      raw = localStorage.getItem(key);
      if (raw) {
        const data = snapshot.parse(JSON.parse(raw));
        originals.set(data, raw);
        return data;
      }
    } catch {
      throw Error("Saved demo unavailable. Use Reset demo to start again.");
    }
    return sync();
  },
  sync,
  async review(s, r) {
    rejectStale(s);
    const current = s.rows.find((x) => x.studentId === r.studentId);
    if (!current?.issues.length || current !== r)
      throw Error("Refresh the record before reviewing.");
    return save(
      {
        ...s,
        rows: s.rows.map((x) =>
          x === r ? { ...x, reviewed: !x.reviewed } : x,
        ),
      },
      r.studentId + (r.reviewed ? " · reopened" : " · marked reviewed"),
    );
  },
  reset: () => sync(),
};
