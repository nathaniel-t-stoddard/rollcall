import SchoolExplorer from "./SchoolExplorer";
import { Database } from "lucide-react";
import { useEffect, useState } from "react";
import {
  ChartNoAxesCombined,
  PanelLeft,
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
import { Dialog, Person, status } from "./ui";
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
      <aside>
        <a className="brand" href="#">
          <img src="/brand.svg" width="32" height="32" alt="" />
          <span>Rollcall</span>
        </a>
        <button
          className="lookup"
          aria-label="Search workspace"
          onClick={() => show("search")}
        >
          <Search />
          <span>Search</span>
          <kbd>Ctrl K</kbd>
        </button>
        <nav>
          {pages.map(([k, n, Icon]) => (
            <a
              key={k}
              href={"#" + k}
              onClick={close}
              aria-label={n}
              title={n}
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
            onClick={() => {
              advance(0);
              show("tour");
            }}
          >
            <CircleHelp />
            <span>Guided tour</span>
          </button>
          <button aria-label="Reset demo" onClick={() => show("reset")}>
            <RotateCcw />
            <span>Reset demo</span>
          </button>
          <button
            aria-label={mini ? "Expand navigation" : "Collapse navigation"}
            className="collapse"
            onClick={() => {
              collapse(!mini);
              toggle("mini", !mini);
            }}
          >
            <PanelLeft />
            <span>Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => menu(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <strong>
            {page === "sources" ? "School directory" : "Northfield School"}
          </strong>
          {page !== "sources" && <small>2026–27</small>}
          <span className="demo">
            {page === "sources" ? "Public directory" : "Synthetic demo"}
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
