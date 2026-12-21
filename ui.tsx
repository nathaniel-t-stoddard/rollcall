import { useEffect, useRef, type ReactNode } from "react";
import { X, ArrowUpRight, ChevronRight } from "lucide-react";
import type { Row, Snapshot } from "./provider";
export const money = (c: number | null) =>
  c === null
    ? "Unverified"
    : (c / 100).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: c % 100 ? 2 : 0,
      });
export const status = (r: Row) =>
  !r.issues.length ? "Clear" : r.reviewed ? "Reviewed" : "Open";
export function Person({ r }: { r: Row }) {
  return (
    <span className="person">
      <b className={"avatar c" + (Number(r.studentId.slice(1)) % 4)}>
        {r.studentName
          .split(" ")
          .map((t) => t[0])
          .join("")}
      </b>
      <span>
        {r.studentName}
        <small>
          {r.studentId} · Grade {r.contractGrade}
        </small>
      </span>
    </span>
  );
}
export function Badge({ r }: { r: Row }) {
  return <span className={"badge " + status(r)}>{status(r)}</span>;
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector("input")?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="Close dialog" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
const advice: Record<string, string> = {
  "Verify registration":
    "Check the registrar export for invalid or conflicting records.",
  "Missing registration":
    "Ask the registrar to check alternate IDs before creating a registration.",
  "Grade mismatch":
    "Confirm the intended grade with admissions before changing the SIS.",
  "Deposit pending": "Ask finance about a waiver or a payment in transit.",
  "Verify deposit":
    "Verify the source amount. A malformed entry does not establish a debt.",
};
export function Profile({
  s,
  r,
  review,
  busy,
}: {
  s: Snapshot;
  r: Row;
  review: () => void;
  busy: boolean;
}) {
  return (
    <div className="profile">
      <div className="between">
        <Person r={r} />
        <Badge r={r} />
      </div>
      <h3>
        {r.household} household · {r.householdId}
      </h3>
      {s.rows
        .filter((x) => x !== r && x.householdId === r.householdId)
        .map((x) => (
          <a
            className="textlink"
            key={x.studentId}
            href={"#students/" + x.studentId}
          >
            Also enrolled · {x.studentName}
            <ArrowUpRight />
          </a>
        ))}
      <div className="line">
        <span>Contract · {r.contractId}</span>
        <b>Grade {r.contractGrade}</b>
      </div>
      <div className="line">
        <span>Registrar · SIS</span>
        <b>{r.sisGrade ? "Grade " + r.sisGrade : "Unverified"}</b>
      </div>
      <div className="line">
        <span>Deposit · {r.paymentId}</span>
        <b>{money(r.depositCents)}</b>
      </div>
      {r.issues.map((issue) => (
        <div className="notice" key={issue}>
          <b>{issue}</b>
          <p>{advice[issue]}</p>
        </div>
      ))}
      {r.issues.length > 0 && (
        <button disabled={busy} className="btn primary wide" onClick={review}>
          {r.reviewed ? "Reopen case" : "Mark reviewed"}
        </button>
      )}
      <a className="line" href={"#relationships/" + r.studentId}>
        Explore relationships <ChevronRight />
      </a>
      <small>
        Reviews stay in this browser. Source records remain unchanged.
      </small>
    </div>
  );
}
