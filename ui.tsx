import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  X,
  ArrowUpRight,
  ChevronRight,
  ChevronDown,
  Check,
  Info,
} from "lucide-react";
import type { Row, Snapshot } from "./provider";
/** Set by the portfolio build: where the back arrow returns to. Empty in the standalone app. */
export const backUrl: string = import.meta.env.VITE_BACK_URL ?? "";
/**
 * The Rollcall mark: an open book whose top page turns, with the gold marker
 * bobbing above it. Purely decorative; the CSS pauses it for reduced motion.
 */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      className="mark"
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" className="mark-bg" />
      <path className="page left" d="M7 11Q14 11 19 15V31Q13 27 7 27Z" />
      <path className="page right" d="M33 11Q26 11 21 15V31Q27 27 33 27Z" />
      <path className="page turn" d="M33 11Q26 11 21 15V31Q27 27 33 27Z" />
      <path className="spark" d="m17 8 3-4 3 4-3 4Z" />
    </svg>
  );
}
/** Northfield School's crest: a north star over a ploughed field. Drawn for this demo. */
export function SchoolCrest({ size = 40 }: { size?: number }) {
  return (
    <svg
      className="crest-mark"
      viewBox="0 0 40 44"
      width={size}
      height={size * 1.1}
      aria-hidden="true"
    >
      <path
        className="shield"
        d="M4 4h32v16c0 11-8 18-16 21C12 38 4 31 4 20Z"
      />
      <path
        className="rim"
        d="M7.5 7.5h25V20c0 8.6-6 14.4-12.5 17.2C13.5 34.4 7.5 28.6 7.5 20Z"
      />
      <path
        className="star"
        d="M20 8.5l1.5 3.6 3.6 1.4-3.6 1.4-1.5 3.6-1.5-3.6-3.6-1.4 3.6-1.4Z"
      />
      <path
        className="field"
        d="M11.5 24.5Q20 20.5 28.5 24.5M12.5 28.5Q20 25 27.5 28.5M15 32.3Q20 29.6 25 32.3"
      />
    </svg>
  );
}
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
export const family = (r: Pick<Row, "household">) => r.household + " family";
export const date = (iso?: string | null) =>
  iso
    ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
export function Person({ r, sub }: { r: Row; sub?: ReactNode }) {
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
        <small>{sub ?? "Grade " + r.contractGrade + " · " + family(r)}</small>
      </span>
    </span>
  );
}
export function Badge({ r }: { r: Row }) {
  return <span className={"badge " + status(r)}>{status(r)}</span>;
}
/** A styled single-select dropdown (WAI-ARIA select-only combobox). */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const selected = Math.max(
    0,
    options.findIndex(([v]) => v === value),
  );
  useEffect(() => {
    if (!open) return;
    function away(e: PointerEvent) {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => {
    if (open)
      list.current
        ?.querySelector<HTMLElement>(`[data-i="${active}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);
  function show(i = selected) {
    setActive(i);
    setOpen(true);
  }
  function pick(i: number) {
    setOpen(false);
    if (options[i][0] !== value) onChange(options[i][0]);
  }
  function keys(e: KeyboardEvent) {
    const last = options.length - 1;
    const move = (i: number) => {
      e.preventDefault();
      if (open) setActive(Math.min(last, Math.max(0, i)));
      else show(Math.min(last, Math.max(0, i)));
    };
    if (e.key === "ArrowDown") move(open ? active + 1 : selected);
    else if (e.key === "ArrowUp") move(open ? active - 1 : selected);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(last);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open) pick(active);
      else show();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Tab" && open) pick(active);
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Type-ahead: jump to the next option starting with the typed letter.
      const from = open ? active : selected;
      const order = [...options.keys()].map(
        (n) => (from + 1 + n) % options.length,
      );
      const hit = order.find((n) =>
        options[n][1].toLowerCase().startsWith(e.key.toLowerCase()),
      );
      if (hit !== undefined) move(hit);
    }
  }
  return (
    <div className={"select " + (className ?? "")} ref={wrap}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? id + "-" + active : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={keys}
      >
        <span>{options[selected]?.[1]}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <ul role="listbox" id={id} aria-label={label} ref={list}>
          {options.map(([v, text], i) => (
            <li
              key={v}
              id={id + "-" + i}
              data-i={i}
              role="option"
              aria-selected={v === value}
              className={i === active ? "active" : undefined}
              onPointerDown={(e) => e.preventDefault()}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              <span>{text}</span>
              {v === value && <Check aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
/** An info icon that explains a term on hover or keyboard focus. Escape dismisses it. */
export function Tip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  const [hidden, hide] = useState(false);
  return (
    <span
      className={"tip" + (hidden ? " hidden" : "")}
      onPointerLeave={() => hide(false)}
      onBlur={() => hide(false)}
    >
      <button
        type="button"
        aria-label={"What is " + label + "?"}
        aria-describedby={id}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            hide(true);
          }
        }}
      >
        <Info aria-hidden="true" />
      </button>
      <span role="tooltip" id={id}>
        {children}
      </span>
    </span>
  );
}
export const sourceInfo = {
  contract:
    "Admissions system. The enrollment contract a guardian signed. It sets the grade the school agreed to.",
  registration:
    "Registrar (SIS). The student information system record that places the student in a grade and homeroom.",
  payment:
    "Finance system. The enrollment deposit. One family payment covers every child in a household.",
  household:
    "A family groups siblings who share a guardian. Their deposits are paid together.",
};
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
  const siblings = s.rows.filter(
    (x) => x !== r && x.householdId === r.householdId,
  );
  const familyPaid = s.rows
    .filter((x) => x.householdId === r.householdId)
    .reduce((n, x) => n + (x.depositCents ?? 0), 0);
  const gradeOff = r.sisGrade !== null && r.sisGrade !== r.contractGrade;
  const rows = [
    {
      name: "Contract",
      info: sourceInfo.contract,
      id: r.contractId,
      value: "Grade " + r.contractGrade,
      note: "Signed " + date(r.signedOn),
      href: "#records/contracts/" + r.studentId,
      warn: false,
    },
    {
      name: "Registration",
      info: sourceInfo.registration,
      id: r.registrationId ?? "Not found",
      value: r.sisGrade ? "Grade " + r.sisGrade : "Missing",
      note: r.sisGrade
        ? (r.homeroom ? "Homeroom " + r.homeroom + " · " : "") +
          "Registered " +
          date(r.registeredOn)
        : "No record in the SIS export",
      href: "#records/registrations/" + r.studentId,
      warn: r.sisGrade === null || gradeOff,
    },
    {
      name: "Deposit",
      info: sourceInfo.payment,
      id: r.paymentId,
      value: money(r.depositCents),
      note:
        r.depositCents === null
          ? "Amount could not be read"
          : r.depositCents === 0
            ? "Not received"
            : [r.method, date(r.paidOn)].filter(Boolean).join(" · "),
      href: "#records/payments/" + r.studentId,
      warn: !r.depositCents,
    },
  ];
  return (
    <div className="profile">
      <div className="between">
        <Person r={r} sub={"Student ID " + r.studentId} />
        <Badge r={r} />
      </div>
      <dl className="facts">
        <div>
          <dt>Grade</dt>
          <dd>{r.contractGrade}</dd>
        </div>
        <div>
          <dt>Family</dt>
          <dd>{family(r)}</dd>
        </div>
        <div>
          <dt>Guardian</dt>
          <dd>{r.guardian ?? "—"}</dd>
        </div>
      </dl>
      <h3>Source records</h3>
      {rows.map((x) => (
        <div className={"evidence" + (x.warn ? " warn" : "")} key={x.name}>
          <a href={x.href}>
            <span>
              <b>{x.name}</b>
              <small>
                {x.id} · {x.note}
              </small>
            </span>
            <strong>{x.value}</strong>
            <ChevronRight aria-hidden="true" />
          </a>
          <Tip label={x.name.toLowerCase()}>{x.info}</Tip>
        </div>
      ))}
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
      <h3>
        {family(r)} · {siblings.length + 1}{" "}
        {siblings.length ? "students" : "student"}
      </h3>
      {siblings.map((x) => (
        <a className="line" key={x.studentId} href={"#students/" + x.studentId}>
          <Person r={x} sub={"Grade " + x.contractGrade} />
          <ArrowUpRight aria-hidden="true" />
        </a>
      ))}
      <a className="line" href={"#relationships/" + r.householdId}>
        <span>
          See how the family’s records connect
          <small>
            {r.paymentId} covers {money(familyPaid)} in deposits
          </small>
        </span>
        <ChevronRight aria-hidden="true" />
      </a>
      <small>
        Reviews stay in this browser. Source records remain unchanged.
      </small>
    </div>
  );
}
