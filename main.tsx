/// <reference types="vite/client" />
import { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  Database,
  FileCheck2,
  FileSignature,
  FolderOpen,
  GitMerge,
  Layers,
  Network,
  RefreshCw,
  School,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import { BrandMark, backUrl } from "./ui";
const Workspace = lazy(() => import("./Workspace"));
const features = [
  [
    "review",
    "Review exceptions",
    "Compare the signed grade with the registrar’s record and decide what needs a second look.",
    FileCheck2,
  ],
  [
    "relationships/H01",
    "Trace a family",
    "Follow the Chens’ three children to their contracts, registrations and one shared payment.",
    Network,
  ],
  [
    "pipeline",
    "Test the pipeline",
    "Simulate a finance outage, retry from the checkpoint and watch new records arrive.",
    RefreshCw,
  ],
  [
    "records",
    "Open the source records",
    "Every contract, registration and payment, with the fields each system sent.",
    FolderOpen,
  ],
  [
    "sources",
    "Compare data sources",
    "Run one school search against NYC Open Data, Supabase and Neon and time each.",
    Database,
  ],
  [
    "architecture",
    "Read the architecture",
    "How the vendor APIs, reconciliation and a Palantir Foundry version fit together.",
    Layers,
  ],
] as const;
const steps = [
  [
    "Import",
    "Contracts from admissions, registrations from the student information system and deposits from finance arrive through three separate APIs.",
    FileSignature,
  ],
  [
    "Reconcile",
    "Rollcall matches records by student ID, validates every field and flags missing registrations, grade mismatches and unpaid deposits.",
    GitMerge,
  ],
  [
    "Review",
    "The registrar works through one queue, traces each case to its source and records a decision that survives the next sync.",
    CircleCheck,
  ],
] as const;
function Landing() {
  useEffect(() => {
    document.title = "Rollcall — Enrollment operations";
  }, []);
  return (
    <div className="landing">
      <header>
        <div className="flex">
          {backUrl && (
            <a
              className="back-link"
              href={backUrl}
              aria-label="Back to portfolio"
            >
              <ArrowLeft />
            </a>
          )}
          <a href="#" className="brand" aria-label="Rollcall home">
            <BrandMark size={36} />
            Rollcall
          </a>
        </div>
        <nav>
          <a href="#workflow">How it works</a>
          <a href="#sources">Data sources</a>
          <a href="#architecture">Architecture</a>
        </nav>
        <a className="btn demo-btn" href="#overview">
          Open demo <ArrowUpRight />
        </a>
      </header>
      <main id="main">
        <div className="hero">
          <div>
            <div className="eyebrow">
              <i /> Enrollment operations
            </div>
            <h1>
              Every student.
              <br />
              <em>Accounted for.</em>
            </h1>
            <p>
              Compare contracts, registrations and deposits from three school
              systems. See which students need follow-up before the first day.
            </p>
            <div className="flex">
              <a className="btn primary big" href="#overview">
                Explore live demo <ArrowRight />
              </a>
              <a className="textlink" href="#tour">
                Take a tour <ChevronRight />
              </a>
            </div>
            <dl className="facts-strip">
              <div>
                <dt>Students</dt>
                <dd>32</dd>
              </div>
              <div>
                <dt>Families</dt>
                <dd>18</dd>
              </div>
              <div>
                <dt>Source systems</dt>
                <dd>3</dd>
              </div>
            </dl>
          </div>
          <figure>
            <img
              src="/campus.webp"
              width="1536"
              height="1024"
              fetchPriority="high"
              alt="Illustration of students walking to Northfield School on a sunny morning"
            />
            <div className="float one" aria-hidden="true">
              <TriangleAlert />
              <span>
                <b>Grade mismatch</b>Theo Brooks · contract 7, SIS 6
              </span>
            </div>
            <div className="float two" aria-hidden="true">
              <Wallet />
              <span>
                <b>Family payment</b>Chen family · 3 students
              </span>
            </div>
            <div className="float three" aria-hidden="true">
              <RefreshCw />
              <span>
                <b>Sync complete</b>3 sources · checkpoint saved
              </span>
            </div>
          </figure>
        </div>
        <section id="workflow" className="reveal">
          <div className="eyebrow">How it works</div>
          <h2>From signed contract to first day.</h2>
          <ol className="steps">
            {steps.map(([title, text, Icon], i) => (
              <li key={title}>
                <span className="num">
                  <Icon />
                </span>
                <small>Step {i + 1}</small>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="reveal">
          <div className="eyebrow">Inside the workspace</div>
          <h2>Six places to start.</h2>
          <div className="features">
            {features.map(([url, title, text, Icon]) => (
              <a key={url} href={"#" + url}>
                <span className="icon">
                  <Icon />
                </span>
                <h3>
                  {title} <ArrowUpRight />
                </h3>
                <p>{text}</p>
              </a>
            ))}
          </div>
        </section>
        <section className="reveal stack">
          <div>
            <div className="eyebrow">Built with</div>
            <h2>A real stack behind the demo.</h2>
            <p>
              A React and TypeScript workspace on a FastAPI gateway. The gateway
              calls three vendor APIs with retries and checkpoints, and the
              school directory reads from a public API and two PostgreSQL
              databases.
            </p>
          </div>
          <ul>
            {[
              "React 19",
              "TypeScript",
              "Vite",
              "FastAPI",
              "PostgreSQL",
              "Neon",
              "Supabase",
              "Zod",
              "Playwright",
              "axe-core",
              "Vercel",
              "Palantir Foundry",
            ].map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        <section className="cta reveal">
          <School aria-hidden="true" />
          <h2>Find the gaps before the first bell.</h2>
          <p>
            Synthetic records, no sign-in. Your decisions stay in this browser.
          </p>
          <div className="flex">
            <a className="btn primary big" href="#overview">
              Explore live demo <ArrowRight />
            </a>
            <a className="btn big" href="#tour">
              Take the tour
            </a>
          </div>
        </section>
        <footer>
          <span>Rollcall · Built by Nathaniel Stoddard</span>
          <a href="https://github.com/nathaniel-t-stoddard/rollcall">
            GitHub ↗
          </a>
          <a href="#architecture">Technical overview ↗</a>
        </footer>
      </main>
    </div>
  );
}
function App() {
  const [route, set] = useState(location.hash.slice(1));
  useEffect(() => {
    function change() {
      const r = location.hash.slice(1);
      set(r);
      requestAnimationFrame(() => {
        if (r === "workflow") document.getElementById(r)?.scrollIntoView();
        else window.scrollTo(0, 0);
      });
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("main")?.setAttribute("tabindex", "-1");
          document.querySelector("main")?.focus();
        }}
      >
        Skip to content
      </a>
      {!route || route === "workflow" ? (
        <Landing />
      ) : (
        <Suspense
          fallback={
            <div role="status" className="loading">
              Opening Rollcall…
            </div>
          }
        >
          <Workspace route={route} />
        </Suspense>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
