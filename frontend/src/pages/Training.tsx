import { useEffect, useState } from "react";
import {
  request,
  put,
  remove,
  defaultSet,
  sessionFromTemplate,
  type Session,
  type SessionSummary,
  type Exercise,
  type LoggedSet,
} from "../api";
import { usePreferences } from "../preferences";
import { ExercisePicker } from "../components/ExercisePicker";
export function Training({
  session,
  setSession,
}: {
  session: Session | null;
  setSession: (s: Session | null) => void;
}) {
  const prefs = usePreferences();
  const [history, setHistory] = useState<SessionSummary[]>([]),
    [catalog, setCatalog] = useState<Exercise[]>([]),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const [deadline, setDeadline] = useState<number>(() => {
      try {
        return Number(localStorage.getItem("ajax.restDeadline") || 0);
      } catch {
        return 0;
      }
    }),
    [now, setNow] = useState(Date.now());
  const [filter, setFilter] = useState("");
  const load = () => {
    setError("");
    Promise.all([
      request<SessionSummary[]>("/sessions"),
      request<Exercise[]>("/exercises"),
    ])
      .then(([h, c]) => {
        setHistory(h);
        setCatalog(c);
      })
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("ajax.restDeadline", String(deadline));
    } catch {
      /* Timer still works until navigation. */
    }
  }, [deadline]);
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const save = async (value: Session, notice = "Progress saved.") => {
    setBusy(true);
    setError("");
    const { id, ...body } = value;
    try {
      await put("/sessions/" + id, body);
      setSession(value);
      setMessage(notice);
      setHistory(await request<SessionSummary[]>("/sessions"));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const open = async (id: string) => {
    if (
      session &&
      session.id !== id &&
      !window.confirm("Open another session? Save any unsaved changes first.")
    )
      return;
    setBusy(true);
    try {
      setSession(await request<Session>("/sessions/" + id));
      setMessage("");
      setConfirmDelete(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const change = (i: number, patch: Partial<LoggedSet>) => {
    if (session) {
      setSession({
        ...session,
        sets: session.sets.map((s, j) => (i === j ? { ...s, ...patch } : s)),
      });
      setMessage("Unsaved changes. Save progress to keep them.");
    }
  };
  const mark = async (i: number, skipped: boolean) => {
    if (!session) return;
    const current = session.sets[i];
    const next = {
      ...session,
      sets: session.sets.map((s, j) =>
        j === i ? { ...s, completed: !skipped, skipped } : s,
      ),
    };
    if (await save(next, skipped ? "Set skipped." : "Set recorded.")) {
      if (!skipped) {
        setNow(Date.now());
        setDeadline(Date.now() + current.rest_seconds * 1000);
      }
    }
  };
  const add = (e: Exercise) => {
    const base = session || sessionFromTemplate();
    setSession({
      ...base,
      sets: [
        ...base.sets,
        {
          ...defaultSet(prefs.default_rest_seconds),
          exercise_id: e.id,
          completed: false,
          skipped: false,
          planned_reps: null,
          planned_load_kg: null,
        },
      ],
    });
    setMessage("Unsaved changes. Save progress to keep them.");
  };
  const del = async () => {
    if (!session) return;
    setBusy(true);
    try {
      await remove("/sessions/" + session.id);
      setSession(null);
      setConfirmDelete(false);
      setMessage("Session deleted.");
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="section-heading">
        <p>Record what happened. Keep the next session informed.</p>
        <button
          className="accent"
          disabled={busy}
          onClick={() => {
            if (
              session?.sets.length &&
              !window.confirm(
                "Replace this session draft? Saved progress remains in history.",
              )
            )
              return;
            setSession(sessionFromTemplate());
            setMessage("");
            setConfirmDelete(false);
          }}
        >
          Start from scratch
        </button>
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
          <button onClick={load}>Retry loading</button>
        </div>
      )}
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      <div className="split-layout">
        <aside className="content-panel" aria-label="Workout history">
          <h2 className="small-heading">Workout history</h2>
          <label>
            Filter history
            <input
              type="search"
              placeholder="Name or date"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <div className="list-stack history-list">
            {history
              .filter((s) =>
                (s.name + " " + s.day)
                  .toLowerCase()
                  .includes(filter.toLowerCase()),
              )
              .map((s) => (
                <button
                  key={s.id}
                  disabled={busy}
                  aria-pressed={session?.id === s.id}
                  onClick={() => void open(s.id)}
                >
                  {s.name}
                  <small className="block">
                    {s.day} · {s.completed_sets}/{s.set_count} sets ·{" "}
                    {s.status === "draft" ? "In progress" : "Completed"}
                  </small>
                </button>
              ))}
          </div>
          {!history.length && (
            <p className="note">Your sessions will appear here after saving.</p>
          )}
        </aside>
        <section>
          {session ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save(session);
              }}
            >
              <div className="content-panel">
                <div className="form-grid">
                  <label>
                    Session name
                    <input
                      required
                      maxLength={100}
                      value={session.name}
                      onChange={(e) =>
                        setSession({ ...session, name: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Workout date
                    <input
                      required
                      type="date"
                      value={session.day}
                      onChange={(e) =>
                        setSession({ ...session, day: e.target.value })
                      }
                    />
                  </label>
                </div>
                <p className="note">
                  {session.status === "draft"
                    ? "Workout in progress"
                    : "Editing a completed workout"}{" "}
                  · {session.sets.filter((s) => s.completed).length} completed
                  sets. Incomplete and skipped sets do not contribute to
                  training totals.
                </p>
                <ExercisePicker catalog={catalog} onAdd={add} />
              </div>
              {session.sets.map((s, i) => (
                <article
                  className={
                    "content-panel logged-set " +
                    (s.completed ? "recorded" : "")
                  }
                  key={i}
                >
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">
                        SET {String(i + 1).padStart(2, "0")} ·{" "}
                        {s.completed
                          ? "COMPLETED"
                          : s.skipped
                            ? "SKIPPED"
                            : "INCOMPLETE"}
                      </p>
                      <h3>
                        {catalog.find((e) => e.id === s.exercise_id)?.name ||
                          s.exercise_id}
                      </h3>
                      {s.planned_reps !== null && (
                        <p className="note">
                          Planned: {s.planned_reps} reps at {s.planned_load_kg}{" "}
                          kg
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="form-grid">
                    <label>
                      Reps
                      <input
                        aria-label={`Reps set ${i + 1}`}
                        required
                        type="number"
                        min={s.completed ? 1 : 0}
                        max={1000}
                        step={1}
                        value={s.reps}
                        onChange={(e) =>
                          change(i, { reps: e.target.valueAsNumber })
                        }
                      />
                    </label>
                    <label>
                      External load (kg)
                      <input
                        aria-label={`Load kg set ${i + 1}`}
                        required
                        type="number"
                        min={0}
                        max={2000}
                        step="0.1"
                        value={s.total_external_load_kg}
                        onChange={(e) =>
                          change(i, {
                            total_external_load_kg: e.target.valueAsNumber,
                          })
                        }
                      />
                    </label>
                    <label>
                      Rest (seconds)
                      <input
                        aria-label={`Rest seconds set ${i + 1}`}
                        required
                        type="number"
                        min={0}
                        max={3600}
                        step={1}
                        value={s.rest_seconds}
                        onChange={(e) =>
                          change(i, { rest_seconds: e.target.valueAsNumber })
                        }
                      />
                    </label>
                  </div>
                  <div className="actions set-actions">
                    <button
                      type="button"
                      className="accent"
                      disabled={
                        busy || !Number.isInteger(s.reps) || s.reps <= 0
                      }
                      onClick={() => void mark(i, false)}
                    >
                      {s.completed ? "Update set" : "Complete set"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void mark(i, true)}
                    >
                      Skip set
                    </button>
                    {(s.completed || s.skipped) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void save({
                            ...session,
                            sets: session.sets.map((r, j) =>
                              i === j
                                ? { ...r, completed: false, skipped: false }
                                : r,
                            ),
                          })
                        }
                      >
                        Mark incomplete
                      </button>
                    )}
                  </div>
                </article>
              ))}
              <div className="execution-bar">
                <div className="rest-timer">
                  <span>REST TIMER</span>
                  <strong
                    className="numeric"
                    role="timer"
                    aria-label="Rest remaining"
                  >
                    {Math.floor(remaining / 60)}:
                    {String(remaining % 60).padStart(2, "0")}
                  </strong>
                  <button type="button" onClick={() => setDeadline(0)}>
                    Reset
                  </button>
                </div>
                <div className="actions">
                  <button disabled={busy || !session.sets.length}>
                    Save progress
                  </button>
                  <button
                    type="button"
                    className="accent"
                    disabled={busy || !session.sets.length}
                    onClick={() =>
                      void save(
                        { ...session, status: "completed" },
                        "Workout completed. Saved to history.",
                      )
                    }
                  >
                    {session.status === "completed"
                      ? "Save completed workout"
                      : "Finish workout"}
                  </button>
                  {history.some((h) => h.id === session.id) && (
                    <button
                      type="button"
                      className="danger"
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                    >
                      Delete session
                    </button>
                  )}
                </div>
              </div>
              {confirmDelete && (
                <div className="content-panel">
                  <p>
                    Delete this session and its sets? This cannot be undone.
                  </p>
                  <div className="actions">
                    <button
                      type="button"
                      className="danger"
                      disabled={busy}
                      onClick={() => void del()}
                    >
                      Confirm session deletion
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <div className="empty">
              <h2>Your next session starts here.</h2>
              <p>
                Start from scratch, open a saved session, or start a workout
                from your templates.
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
