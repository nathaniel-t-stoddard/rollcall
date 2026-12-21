import { useEffect, useState } from "react";
import { ArrowUpRight, Database, RefreshCw, Search } from "lucide-react";

type School = {
  dbn: string;
  school_name: string;
  borough: string;
  total_students: number;
};
type Config = { neon: boolean; supabase: { url: string; key: string } | null };
type Source = "nyc" | "supabase" | "neon";
const sources = {
  nyc: ["NYC Open Data", "REST API", "FastAPI → NYC Open Data · 5 min cache"],
  supabase: [
    "Supabase",
    "JavaScript SDK",
    "Supabase JS → PostgREST → PostgreSQL",
  ],
  neon: ["Neon", "Python API", "FastAPI → SQLAlchemy → Neon PostgreSQL"],
};
async function get(source: string) {
  const r = await fetch("/api?source=" + source, {
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw Error("HTTP " + r.status);
  return r.json();
}
async function read(source: Source, cfg: Config | null): Promise<School[]> {
  let rows: School[];
  if (source === "supabase") {
    if (!cfg?.supabase) throw Error("Missing configuration");
    const { createClient } = await import("@supabase/supabase-js");
    const client = createClient(cfg.supabase.url, cfg.supabase.key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const result = await client
      .from("rollcall_schools")
      .select("dbn,school_name,borough,total_students")
      .order("dbn")
      .limit(1000)
      .abortSignal(AbortSignal.timeout(20000));
    if (result.error) throw result.error;
    rows = result.data;
  } else rows = (await get(source)).rows;
  if (
    !rows?.length ||
    rows.some(
      (r) =>
        !r.dbn ||
        typeof r.school_name !== "string" ||
        !r.school_name.trim() ||
        r.total_students < 0 ||
        !r.borough ||
        !Number.isInteger(r.total_students),
    ) ||
    new Set(rows.map((r) => r.dbn)).size !== rows.length
  )
    throw Error("Invalid dataset");
  return rows.map((r) => ({
    ...r,
    school_name: r.school_name
      .normalize("NFC")
      .replace(/Â(?=[‘’“”–—…\u00a0])/gu, "")
      .trim(),
  }));
}
export default function SchoolExplorer() {
  const [source, choose] = useState<Source>("nyc"),
    [cfg, configure] = useState<Config | null>(null);
  const [data, set] = useState<{
      source: Source;
      rows: School[];
      ms: number;
    }>(),
    [error, fail] = useState(false),
    [refresh, reload] = useState(0);
  const [q, search] = useState(""),
    [borough, filter] = useState(""),
    [sort, order] = useState("Name"),
    [page, jump] = useState(0);
  useEffect(() => {
    let active = true;
    get("config")
      .then((c) => {
        if (active) configure(c);
      })
      .catch(() => {
        if (active) configure({ neon: false, supabase: null });
      });
    return () => {
      active = false;
    };
  }, [refresh]);
  const activeConfig = source === "nyc" ? null : cfg;
  useEffect(() => {
    let valid = true;
    const start = performance.now();
    set(undefined);
    fail(false);
    if (source !== "nyc" && !activeConfig) return;
    read(source, activeConfig)
      .then((rows) => {
        if (valid)
          set({ source, rows, ms: Math.round(performance.now() - start) });
      })
      .catch(() => {
        if (valid) fail(true);
      });
    return () => {
      valid = false;
    };
  }, [source, refresh, activeConfig]);
  const rows = data?.source === source ? data.rows : [];
  const visible = rows
    .filter(
      (r) =>
        (!borough || r.borough === borough) &&
        (r.school_name + " " + r.dbn)
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.school_name.localeCompare(b.school_name)
        : b.total_students - a.total_students,
    );
  const start = page * 10;
  return (
    <div className="directory">
      <div className="between">
        <div className="eyebrow">NYC · 2017 high school directory</div>
        <a
          className="textlink"
          href="https://data.cityofnewyork.us/d/s3k6-pzi2"
          target="_blank"
          rel="noreferrer"
        >
          Original dataset <ArrowUpRight />
        </a>
      </div>
      <p>
        Explore historical school records from NYC Open Data. These public
        figures are separate from the synthetic enrollment cases.
      </p>
      <div className="sources">
        {(Object.keys(sources) as Source[]).map((k) => {
          const available = k === "nyc" || !!cfg?.[k];
          return (
            <button
              className="panel"
              key={k}
              disabled={!available}
              aria-pressed={source === k}
              onClick={() => {
                choose(k);
                jump(0);
              }}
            >
              <span>
                <Database />
                {sources[k][1]}
              </span>
              <b>{sources[k][0]}</b>
              <small>
                {!available
                  ? cfg
                    ? "Not configured"
                    : "Checking configuration…"
                  : source === k
                    ? error
                      ? "Query failed"
                      : rows.length
                        ? "Query verified"
                        : "Connecting…"
                    : "Select source"}
              </small>
            </button>
          );
        })}
      </div>
      <article>
        <div className="between">
          <div>
            <b>{sources[source][2]}</b>
            <small role="status">
              {error
                ? "No data returned"
                : rows.length
                  ? rows.length +
                    (rows.length === 1 ? " record · " : " records · ") +
                    data?.ms +
                    " ms including transfer"
                  : "Requesting records…"}
            </small>
          </div>
          <button
            aria-label="Refresh directory"
            onClick={() => {
              reload(refresh + 1);
              jump(0);
            }}
          >
            <RefreshCw />
          </button>
        </div>
        {error ? (
          <p role="alert">
            This source could not return a valid directory. No other source was
            substituted.{" "}
            <button onClick={() => reload(refresh + 1)}>Try again</button>
          </p>
        ) : !rows.length ? (
          <div className="skeleton" />
        ) : (
          <>
            <div className="filters">
              <label>
                <Search />
                <input
                  aria-label="Search schools"
                  placeholder="School name or DBN…"
                  value={q}
                  onChange={(e) => {
                    search(e.target.value);
                    jump(0);
                  }}
                />
              </label>
              <select
                aria-label="Borough"
                value={borough}
                onChange={(e) => {
                  filter(e.target.value);
                  jump(0);
                }}
              >
                <option value="">All boroughs</option>
                {[...new Set(rows.map((r) => r.borough))].sort().map((x) => (
                  <option key={x} value={x}>
                    {x === "STATEN IS" ? "Staten Island" : x}
                  </option>
                ))}
              </select>
              <select
                aria-label="Order schools"
                value={sort}
                onChange={(e) => {
                  order(e.target.value);
                  jump(0);
                }}
              >
                <option>Name</option>
                <option>Largest first</option>
              </select>
            </div>
            <table>
              <thead>
                <tr>
                  <th>School</th>
                  <th>Borough</th>
                  <th>Students</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(start, start + 10).map((r) => (
                  <tr key={r.dbn}>
                    <td>
                      {r.school_name}
                      <small>{r.dbn}</small>
                    </td>
                    <td>
                      {r.borough === "STATEN IS"
                        ? "Staten Island"
                        : r.borough.toLowerCase()}
                    </td>
                    <td>{r.total_students.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="between">
              <small>
                {visible.length
                  ? start +
                    1 +
                    "–" +
                    Math.min(start + 10, visible.length) +
                    " of " +
                    visible.length
                  : "No matching schools"}
              </small>
              <div>
                <button disabled={!page} onClick={() => jump(page - 1)}>
                  Previous
                </button>
                <button
                  disabled={start + 10 >= visible.length}
                  onClick={() => jump(page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </article>
    </div>
  );
}
