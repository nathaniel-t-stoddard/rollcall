import SchoolExplorer from "./SchoolExplorer";
import { Database } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChartNoAxesCombined,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowLeft,
  School,
  Users,
  Network,
  Search,
  Sun,
  Moon,
  RotateCcw,
  RefreshCw,
  Workflow,
  Layers,
  Inbox,
  Menu,
  X,
  CircleHelp,
  ArrowRight,
  FolderOpen,
} from "lucide-react";
import { api as demo, type Provider, type Snapshot } from "./provider";
import {
  Overview,
  Directory,
  Architecture,
  Pipeline,
  Relationships,
  Records,
} from "./Views";
import {
  BrandMark,
  Dialog,
  Person,
  SchoolCrest,
  Tip,
  backUrl,
  status,
} from "./ui";
const pages = [
  ["overview", "Overview", ChartNoAxesCombined],
  ["review", "Review queue", Inbox],
  ["students", "Students", Users],
  ["relationships", "Relationships", Network],
  ["records", "Records", FolderOpen],
  ["pipeline", "Pipeline", Workflow],
  ["sources", "Data sources", Database],
  ["architecture", "Architecture", Layers],
] as const;
// What each sidebar item does, shown in its hover card.
const hints: Record<string, string> = {
  overview: "Headline figures, enrollment mix and open cases",
  review: "Students whose three records disagree",
  students: "Sortable roster with status, grade and issue filters",
  relationships: "Families, siblings and the payments they share",
  records: "Contracts, registrations and payments by source",
  pipeline: "Sync checkpoints, retries and data quality",
  sources: "Run one school search against three backends",
  architecture: "How the systems, API and Foundry fit together",
  search: "Find a student, family, ID or page · Ctrl K",
  tour: "A three-step walkthrough of the demo",
  reset: "Clear reviews and reload the sample records",
  collapse: "Hide labels to give the page more room",
  expand: "Show the full navigation again",
  back: "Return to Nathaniel Stoddard’s portfolio",
};
type Hint = { title: string; text: string; top: number; left: number };
const tour = [
  [
    "Review a discrepancy",
    "Open the review queue and compare Theo Brooks’s signed grade with his registration. Marking a case reviewed saves your decision in this browser.",
    "review/S102",
  ],
  [
    "Follow a family",
    "Open the Chen family. Their three children share one family payment. Choose a payment or registration to inspect its source.",
    "relationships/H01",
  ],
  [
    "Recover from an outage",
    "In Pipeline, simulate a finance outage. Retry and watch the checkpoint advance. Reset demo to replay the sequence.",
    "pipeline",
  ],
];
function pref(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
export default function Workspace({
  route,
  provider: api = demo,
}: {
  route: string;
  provider?: Provider;
}) {
  const [path, ...rest] = route.split("/");
  const id = rest.join("/");
  let target = "";
  try {
    target = decodeURIComponent(id);
  } catch {}
  const [page, title] = pages.find((x) => x[0] === path) ?? pages[0];
  const [s, set] = useState<Snapshot>(),
    [busy, wait] = useState(true),
    [error, fail] = useState("");
  const [modal, show] = useState(route === "tour" ? "tour" : ""),
    [q, search] = useState(""),
    [step, advance] = useState(0);
  const [dark, theme] = useState(() => pref("dark")),
    [mini, collapse] = useState(() => pref("mini")),
    [open, menu] = useState(false);
  function toggle(k: string, v: boolean) {
    try {
      localStorage.setItem(k, v ? "1" : "0");
    } catch {}
  }
  function close() {
    show("");
    search("");
    menu(false);
  }
  const [hint, setHint] = useState<Hint | null>(null);
  const hintTimer = useRef(0);
  const nav = useRef<HTMLElement>(null);
  const [mark, setMark] = useState<{ top: number; height: number } | null>(
    null,
  );
  // Slide the highlight to the current page (and follow collapse/expand).
  useLayoutEffect(() => {
    const link = nav.current?.querySelector<HTMLElement>("[aria-current]");
    setMark(link ? { top: link.offsetTop, height: link.offsetHeight } : null);
  }, [page, mini, open]);
  // A hover card beside a sidebar item. Instant when collapsed, after a short pause otherwise.
  function reveal(e: { target: EventTarget }) {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-hint]");
    clearTimeout(hintTimer.current);
    if (!el || window.innerWidth <= 900) return setHint(null);
    const r = el.getBoundingClientRect();
    const next = {
      title: el.dataset.title ?? "",
      text: hints[el.dataset.hint!] ?? "",
      top: r.top + r.height / 2,
      left: r.right + 12,
    };
    if (mini || hint) setHint(next);
    else hintTimer.current = window.setTimeout(() => setHint(next), 450);
  }
  function conceal() {
    clearTimeout(hintTimer.current);
    setHint(null);
  }
  const [retry, setRetry] = useState<(() => Promise<Snapshot>) | null>(null);
  async function run(task: () => Promise<Snapshot>, retryTask = task) {
    setRetry(null);
    wait(true);
    fail("");
    try {
      set(await task());
    } catch (e) {
      setRetry(() => retryTask);
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    let active = true;
    wait(true);
    fail("");
    api
      .load()
      .then((data) => {
        if (active) set(data);
      })
      .catch(() => {
        if (active)
          fail(
            "Import unavailable. Retry, or reset the demo if saved records are damaged.",
          );
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, [api]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show("search");
      }
      if (e.key === "Escape") menu(false);
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  useEffect(() => {
    document.title = title + " · Rollcall";
    menu(false);
    if (route === "tour") show("tour");
  }, [route, title]);
  const hits = (v: string) => v.toLowerCase().includes(q.trim().toLowerCase());
  const count = s?.rows.filter((r) => status(r) === "Open").length;
  return (
    <div
      className={
        "app " +
        (dark ? "dark " : "") +
        (mini ? "mini " : "") +
        (open ? "opened" : "")
      }
    >
      {open && (
        <button
          className="shade"
          aria-label="Dismiss navigation"
          onClick={() => menu(false)}
        />
      )}
      <aside
        onPointerOver={reveal}
        onPointerLeave={conceal}
        onFocus={reveal}
        onBlur={conceal}
        onClick={conceal}
      >
        {backUrl && (
          <a
            className="back-mini"
            href={backUrl}
            aria-label="Back to portfolio"
            data-hint="back"
            data-title="Back to portfolio"
          >
            <ArrowLeft />
          </a>
        )}
        <div className="side-top">
          <a
            className="brand"
            href={backUrl || "#"}
            aria-label={backUrl ? "Back to portfolio" : "Rollcall home"}
            data-hint={backUrl ? "back" : undefined}
            data-title={backUrl ? "Back to portfolio" : undefined}
          >
            {backUrl && <ArrowLeft className="back-arrow" />}
            <BrandMark />
            <span>Rollcall</span>
          </a>
          <button
            aria-label={mini ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!mini}
            className="collapse"
            data-hint={mini ? "expand" : "collapse"}
            data-title={mini ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => {
              collapse(!mini);
              toggle("mini", !mini);
              conceal();
            }}
          >
            {mini ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
        </div>
        <button
          className="lookup"
          aria-label="Search workspace"
          data-hint="search"
          data-title="Search"
          onClick={() => show("search")}
        >
          <Search />
          <span>Search</span>
          <kbd>Ctrl K</kbd>
        </button>
        <nav ref={nav}>
          {mark && (
            <i
              className="indicator"
              aria-hidden="true"
              style={{
                transform: `translateY(${mark.top}px)`,
                height: mark.height,
              }}
            />
          )}
          {pages.map(([k, n, Icon]) => (
            <a
              key={k}
              href={"#" + k}
              onClick={close}
              aria-label={n}
              data-hint={k}
              data-title={n}
              className={"nav-" + k}
              aria-current={k === page ? "page" : undefined}
            >
              <Icon />
              <span>{n}</span>
              {k === "review" && <b>{count}</b>}
            </a>
          ))}
        </nav>
        <div className="bottom">
          <button
            aria-label="Guided tour"
            className="tour"
            data-hint="tour"
            data-title="Guided tour"
            onClick={() => {
              advance(0);
              show("tour");
            }}
          >
            <CircleHelp />
            <span>Guided tour</span>
          </button>
          <button
            aria-label="Reset demo"
            className="reset"
            data-hint="reset"
            data-title="Reset demo"
            onClick={() => show("reset")}
          >
            <RotateCcw />
            <span>Reset demo</span>
          </button>
        </div>
      </aside>
      {hint && (
        <div
          className="side-hint"
          aria-hidden="true"
          style={{ top: hint.top, left: hint.left }}
        >
          <strong>{hint.title}</strong>
          <span>{hint.text}</span>
        </div>
      )}
      <div className="workspace">
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => menu(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <div className="school">
            {page === "sources" ? (
              <span className="crest public" aria-hidden="true">
                <School />
              </span>
            ) : (
              <SchoolCrest />
            )}
            <span className="school-name">
              <strong>
                {page === "sources"
                  ? "NYC school directory"
                  : "Northfield School"}
              </strong>
              <small>
                {page === "sources"
                  ? "Public data · NYC Open Data"
                  : "Enrollment office · Grades 6–11"}
              </small>
            </span>
            {page !== "sources" && (
              <span className="term">
                <small>School year</small>
                <b>2026–27</b>
              </span>
            )}
          </div>
          <span className="demo">
            {page === "sources" ? "Public data" : "Sample data"}
            <Tip label={page === "sources" ? "public data" : "sample data"}>
              {page === "sources"
                ? "Live results from NYC Open Data, with timed copies of the same directory in Supabase and Neon."
                : "Every student, family and payment here is made up. Reset demo restores the starting records."}
            </Tip>
          </span>
          <button
            className="mobile"
            aria-label="Search"
            onClick={() => show("search")}
          >
            <Search />
          </button>
          <button
            aria-label="Toggle color theme"
            onClick={() => {
              theme(!dark);
              toggle("dark", !dark);
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </header>
        <main id="main">
          <div className="between heading">
            <div>
              <h1>{title}</h1>
              {page !== "sources" && (
                <small role="status">
                  {s?.history[0] ??
                    (busy
                      ? "Connecting to school systems…"
                      : "Import unavailable")}
                </small>
              )}
            </div>
            {page !== "sources" && (
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => run(() => (s ? api.sync(s) : api.load()))}
              >
                <RefreshCw className={busy ? "spin" : ""} />
                {busy ? "Syncing…" : "Sync changes"}
              </button>
            )}
          </div>
          {page !== "sources" && (error || s?.failedRun) && (
            <div role="alert">
              {error ||
                "Vendor request failed. The checkpoint and previous records are unchanged."}{" "}
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  run(retry ?? (() => (s ? api.sync(s) : api.load())))
                }
              >
                Retry
              </button>
            </div>
          )}
          {page === "sources" ? (
            <SchoolExplorer />
          ) : page === "architecture" ? (
            <Architecture />
          ) : !s ? (
            busy && <div className="skeleton" />
          ) : page === "overview" ? (
            <Overview s={s} />
          ) : page === "pipeline" ? (
            <Pipeline
              s={s}
              busy={busy}
              fail={() =>
                run(
                  () => api.sync(s, true),
                  () => api.sync(s),
                )
              }
            />
          ) : page === "relationships" ? (
            <Relationships key={target} s={s} target={target} />
          ) : page === "records" ? (
            <Records key={target} s={s} target={target} />
          ) : (
            <Directory
              key={route}
              s={s}
              target={target}
              queue={page === "review"}
              busy={busy}
              review={(r) => run(() => api.review(s, r))}
            />
          )}
        </main>
      </div>
      {modal === "search" && (
        <Dialog title="Search workspace" close={close}>
          <input
            type="search"
            aria-label="Find student or page"
            placeholder="Student, household, ID or page…"
            value={q}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter")
                document.querySelector<HTMLAnchorElement>("dialog a")?.click();
            }}
          />
          {pages
            .filter(([, n]) => hits(n))
            .map(([k, n, Icon]) => (
              <a className="line" onClick={close} key={k} href={"#" + k}>
                <Icon />
                {n}
              </a>
            ))}
          {s?.rows
            .filter((r) =>
              hits(
                [
                  r.studentName,
                  r.studentId,
                  r.household,
                  r.householdId,
                  r.contractId,
                  r.paymentId,
                ].join(" "),
              ),
            )
            .map((r) => (
              <a
                className="line"
                onClick={close}
                href={"#students/" + r.studentId}
                key={r.studentId}
              >
                <Person r={r} />
              </a>
            ))}
          <p className="none">No results found.</p>
        </Dialog>
      )}
      {modal === "reset" && (
        <Dialog title="Restart the demo?" close={close}>
          <p>
            This clears reviews and sync history in this browser and reloads the
            original sample records.
          </p>
          <button
            disabled={busy}
            className="btn primary"
            onClick={() => {
              close();
              run(api.reset);
            }}
          >
            Restart demo
          </button>
        </Dialog>
      )}
      {modal === "tour" && (
        <Dialog title={"Quick tour · " + (step + 1) + " of 3"} close={close}>
          <h3>{tour[step][0]}</h3>
          <p>{tour[step][1]}</p>
          <div className="between">
            <a href={"#" + tour[step][2]} onClick={close} className="textlink">
              Try this step <ArrowRight />
            </a>
            <button
              className="btn primary"
              onClick={() => (step < 2 ? advance(step + 1) : close())}
            >
              {step < 2 ? "Next" : "Finish"}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
