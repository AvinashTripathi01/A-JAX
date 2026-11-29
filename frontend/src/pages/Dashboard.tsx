import { useEffect, useState } from "react";
import {
  request,
  number,
  type Analytics,
  type SessionSummary,
  type Measurement,
  type Template,
  today,
} from "../api";
import { usePreferences } from "../preferences";
export function Dashboard({ navigate }: { navigate: (page: number) => void }) {
  const prefs = usePreferences();
  const [data, setData] = useState<{
      stats: Analytics;
      sessions: SessionSummary[];
      measurements: Measurement[];
      templates: Template[];
    } | null>(null),
    [error, setError] = useState("");
  const load = () => {
    setError("");
    Promise.all([
      request<Analytics>("/analytics"),
      request<SessionSummary[]>("/sessions"),
      request<Measurement[]>("/measurements"),
      request<Template[]>("/templates"),
    ])
      .then(([stats, sessions, measurements, templates]) =>
        setData({ stats, sessions, measurements, templates }),
      )
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);
  const now = today(),
    monday = new Date(now + "T12:00:00");
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekStart = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
  const weekSessions =
    data?.sessions.filter(
      (s) =>
        s.status === "completed" &&
        s.completed_sets > 0 &&
        s.day >= weekStart &&
        s.day <= now,
    ).length || 0;
  const weight = data?.measurements.find((m) => m.weight_kg !== null);
  return (
    <>
      {error ? (
        <div className="error" role="alert">
          {error}
          <button onClick={load}>Retry</button>
        </div>
      ) : !data ? (
        <div className="skeleton">Reading your local workspace…</div>
      ) : (
        <>
          <section className="overview-lead">
            <div>
              <p className="eyebrow">{now}</p>
              <h2>
                {prefs.display_name
                  ? `${prefs.display_name}, make it your own.`
                  : "A little practice. A lasting record."}
              </h2>
              <p>
                {data.stats.completed_sets
                  ? "Your stored training, in perspective. Every number here comes from your completed workouts."
                  : "Your workspace is ready. Explore a movement, build a workout, and record your first session."}
              </p>
              <div className="actions">
                <button className="accent" onClick={() => navigate(1)}>
                  Plan a workout
                </button>
                <button onClick={() => navigate(2)}>Open training log</button>
              </div>
            </div>
            <div className="weekly-goal">
              <span>THIS WEEK</span>
              <strong>
                {weekSessions}
                <small> / {prefs.weekly_session_goal}</small>
              </strong>
              <p>Completed training sessions</p>
              <progress
                value={Math.min(weekSessions, prefs.weekly_session_goal)}
                max={prefs.weekly_session_goal}
                aria-label="Weekly session goal"
              />
            </div>
          </section>
          <div className="metric-grid">
            <div className="metric">
              <strong>{data.stats.consistency.training_sessions}</strong>
              <span>Recorded training sessions</span>
            </div>
            <div className="metric">
              <strong>{data.stats.completed_sets}</strong>
              <span>Completed sets</span>
            </div>
            <div className="metric">
              <strong>{number(data.stats.external_load_volume_kg)}</strong>
              <span>Total external-load volume (kg)</span>
            </div>
            <div className="metric">
              <strong>{weight?.weight_kg ?? "—"}</strong>
              <span>
                {weight
                  ? `Latest weight (kg) · ${weight.day}`
                  : "No weight entries yet"}
              </span>
            </div>
          </div>
          <div className="dashboard-grid">
            <section className="content-panel">
              <div className="section-heading">
                <h3>Recent sessions</h3>
                <button className="text-button" onClick={() => navigate(2)}>
                  View history →
                </button>
              </div>
              {data.sessions.slice(0, 5).map((s) => (
                <div className="summary-row" key={s.id}>
                  <div>
                    <strong>{s.name}</strong>
                    <small>
                      {s.day} ·{" "}
                      {s.status === "draft" ? "In progress" : "Completed"}
                    </small>
                  </div>
                  <span>{s.completed_sets} sets</span>
                </div>
              ))}
              {!data.sessions.length && (
                <p>No sessions yet. Your first workout starts the record.</p>
              )}
            </section>
            <section className="content-panel">
              <div className="section-heading">
                <h3>Your routines</h3>
                <button className="text-button" onClick={() => navigate(1)}>
                  Open workouts →
                </button>
              </div>
              {data.templates.slice(0, 5).map((t) => (
                <div className="summary-row" key={t.id}>
                  <strong>{t.name}</strong>
                  <span>{t.exercises.length} exercises</span>
                </div>
              ))}
              {!data.templates.length && (
                <p>
                  Build a reusable template to give your next session a starting
                  point.
                </p>
              )}
            </section>
          </div>
          <section className="content-panel">
            <h3>Keep the record useful.</h3>
            <p>
              Workload reflects logged sets and external load. It does not
              measure muscle growth, physiological recovery or activation.
            </p>
            <div className="actions">
              <button onClick={() => navigate(3)}>
                Explore muscle intelligence
              </button>
              <button onClick={() => navigate(5)}>
                Track body measurements
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}
