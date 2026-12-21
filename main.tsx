import { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  FileCheck2,
  Network,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
const Workspace = lazy(() => import("./Workspace"));
function Landing() {
  useEffect(() => {
    document.title = "Rollcall — Enrollment operations";
  }, []);
  return (
    <div className="landing">
      <header>
        <a href="#" className="brand">
          <img src="/brand.svg" alt="" width="36" height="36" />
          Rollcall
        </a>
        <nav>
          <a href="#sources">Data sources</a>
          <a href="#architecture">Architecture</a>
        </nav>
        <a className="btn" href="#overview">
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
              Compare contracts, registrations and deposits. See which students
              need follow-up before the first day.
            </p>
            <div className="flex">
              <a className="btn primary big" href="#overview">
                Explore live demo <ArrowRight />
              </a>
              <a className="textlink" href="#tour">
                Take a tour <ChevronRight />
              </a>
            </div>
            <small>
              Interactive demo · Synthetic school records · No sign-in
            </small>
          </div>
          <figure>
            <img
              src="/campus.webp"
              width="1536"
              height="1024"
              fetchPriority="high"
              alt="Illustration of students walking to Northfield School on a sunny morning"
            />
          </figure>
        </div>
        <section id="workflow">
          <div className="eyebrow">Inside the workspace</div>
          <h2>From signed contract to first day.</h2>
          <div className="features">
            {(
              [
                [
                  "review",
                  "Review exceptions",
                  "Compare the signed grade with the registrar’s record and see what needs a second look.",
                  FileCheck2,
                ],
                [
                  "relationships",
                  "Trace a record",
                  "Follow a student’s household, contract and payment back to their source systems.",
                  Network,
                ],
                [
                  "pipeline",
                  "Test the pipeline",
                  "Simulate a finance outage, retry the sync and watch new records arrive.",
                  RefreshCw,
                ],
              ] as const
            ).map(([url, title, text, Icon]) => (
              <a key={url} href={"#" + url}>
                <Icon />
                <h3>
                  {title} <ArrowUpRight />
                </h3>
                <p>{text}</p>
              </a>
            ))}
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
