import { useState, useEffect, lazy, Suspense } from "react";
const Dashboard = lazy(() =>
  import("./pages/Dashboard").then((m) => ({ default: m.Dashboard })),
);
const Body = lazy(() =>
  import("./pages/Body").then((m) => ({ default: m.Body })),
);
const Settings = lazy(() =>
  import("./pages/Settings").then((m) => ({ default: m.Settings })),
);
import { useDraft } from "./drafts";
import { PreferencesContext } from "./preferences";
import { request, defaultPreferences, type Preferences } from "./api";
const Intelligence = lazy(() =>
  import("./pages/Intelligence").then((m) => ({ default: m.Intelligence })),
);
const Training = lazy(() =>
  import("./pages/Training").then((m) => ({ default: m.Training })),
);
import { sessionFromTemplate, type Session } from "./api";
const Workouts = lazy(() =>
  import("./pages/Workouts").then((m) => ({ default: m.Workouts })),
);
import { newTemplate, defaultSet, type Template, type Exercise } from "./api";
const Explorer = lazy(() =>
  import("./pages/Explorer").then((m) => ({ default: m.Explorer })),
);
const paths = [
  "explorer",
  "workouts",
  "training",
  "intelligence",
  "overview",
  "body",
  "preferences",
];
const initialPage = () => Math.max(0, paths.indexOf(location.hash.slice(1)));
const pages = [
  "Muscle explorer",
  "Workouts",
  "Training log",
  "Muscle intelligence",
  "Overview",
  "Body tracking",
  "Preferences",
];
export function App() {
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width:980px)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(max-width:980px)");
    const change = () => setMobile(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const [page, setPageState] = useState(initialPage);
  const setPage = (i: number) => {
    location.hash = paths[i];
    setPageState(i);
  };
  useEffect(() => {
    const changed = () => {
      if (location.hash !== "#main") setPageState(initialPage());
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  const [draft, setDraft, draftError] = useDraft<Template>(
    "ajax.templateDraft",
    (v): v is Template =>
      !!v &&
      typeof v === "object" &&
      "id" in v &&
      "exercises" in v &&
      Array.isArray(v.exercises),
  );
  const [prefs, setPrefs] = useState<Preferences>(defaultPreferences);
  const [prefsReady, setPrefsReady] = useState(false);
  const [prefsError, setPrefsError] = useState("");
  const loadPreferences = () => {
    setPrefsError("");
    request<Preferences>("/preferences")
      .then((p) => {
        setPrefs(p);
        setPrefsReady(true);
      })
      .catch((e) => setPrefsError(e.message));
  };
  useEffect(loadPreferences, []);
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(
      prefs.reduced_motion,
    );
  }, [prefs.reduced_motion]);
  const [session, setSession, sessionError] = useDraft<Session>(
    "ajax.sessionDraft",
    (v): v is Session =>
      !!v &&
      typeof v === "object" &&
      "id" in v &&
      "sets" in v &&
      Array.isArray(v.sets),
  );
  const start = (t: Template) => {
    if (
      session?.status === "draft" &&
      session.sets.length &&
      !window.confirm(
        "Replace the active session draft? Save progress first if you want to resume it later.",
      )
    )
      return;
    setSession(sessionFromTemplate(t));
    setPage(2);
  };
  const add = (exercise: Exercise) => {
    const t = draft || newTemplate();
    setDraft(
      t.exercises.some((e) => e.exercise_id === exercise.id)
        ? t
        : {
            ...t,
            exercises: [
              ...t.exercises,
              {
                exercise_id: exercise.id,
                sets: [
                  defaultSet(prefs.default_rest_seconds),
                  defaultSet(prefs.default_rest_seconds),
                  defaultSet(prefs.default_rest_seconds),
                ],
              },
            ],
          },
    );
    setPage(1);
  };
  return (
    <PreferencesContext.Provider value={prefs}>
      <div className="app-shell">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <aside
          className={"sidebar " + (menu ? "open" : "")}
          aria-label="Workspace navigation"
          inert={mobile && !menu}
        >
          <button className="brand" onClick={() => setPage(4)}>
            <span className="brand-mark">A</span>A–JAX
            <span className="version">01</span>
          </button>
          <p className="nav-label">YOUR TRAINING SPACE</p>
          <nav aria-label="Main navigation">
            {pages.map((name, i) => (
              <button
                key={name}
                aria-current={i === page ? "page" : undefined}
                onClick={() => {
                  setMenu(false);
                  setPage(i);
                }}
              >
                <span className="nav-index">0{i + 1}</span>
                {name}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <span className="status-dot" />
            Local workspace<p>Your training. Your data.</p>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <button
              className="menu-toggle"
              aria-expanded={menu}
              aria-label="Menu: toggle navigation"
              onClick={() => setMenu(!menu)}
            >
              Menu
            </button>
            <span>
              TRAINING / <b>{pages[page].toUpperCase()}</b>
            </span>
            <span className="local-label">
              LOCAL FIRST <i className="status-dot" />
            </span>
          </header>
          <main id="main" tabIndex={-1}>
            <div className="page-heading">
              <div>
                <p className="eyebrow">KNOW YOUR MOVEMENT</p>
                <h1>
                  {pages[page]}
                  <span>.</span>
                </h1>
                <p>
                  {
                    [
                      "Explore the anatomy. Find the exercise. Make it yours.",
                      "Your routines, thoughtfully planned.",
                      "Show up. Record the work.",
                      "A clear view of your recorded training.",
                      "Your training, in perspective.",
                      "Keep a personal record of change.",
                      "A workspace that works for you.",
                    ][page]
                  }
                </p>
              </div>
              <div className="edition">
                A–JAX / V1
                <br />
                <span>Movement, considered.</span>
              </div>
            </div>
            {prefsError && (
              <div className="error" role="alert">
                {prefsError}
                <button onClick={loadPreferences}>Retry preferences</button>
              </div>
            )}
            {(draftError || sessionError) && (
              <p role="alert" className="error">
                {draftError || sessionError}
              </p>
            )}
            <Suspense
              fallback={<div className="skeleton">Loading workspace…</div>}
            >
              {page === 0 ? (
                <Explorer onAdd={add} />
              ) : page === 1 ? (
                <Workouts draft={draft} setDraft={setDraft} onStart={start} />
              ) : page === 2 ? (
                <Training session={session} setSession={setSession} />
              ) : page === 3 ? (
                <Intelligence />
              ) : page === 4 ? (
                <Dashboard navigate={setPage} />
              ) : page === 5 ? (
                <Body />
              ) : prefsReady ? (
                <Settings
                  onSaved={setPrefs}
                  onDeleted={() => {
                    setDraft(null);
                    setSession(null);
                    setPrefs(defaultPreferences);
                  }}
                />
              ) : (
                <p className="skeleton">Loading saved preferences…</p>
              )}
            </Suspense>
          </main>
          <footer>
            A–JAX · A personal training workspace{" "}
            <span>Catalog metadata only · MuscleMap anatomy</span>
          </footer>
        </div>
      </div>
    </PreferencesContext.Provider>
  );
}
