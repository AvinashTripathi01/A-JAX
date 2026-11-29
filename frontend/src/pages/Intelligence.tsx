import { useEffect, useState } from "react";
import { request, number, type Analytics } from "../api";
import { Anatomy, muscleNames, type Group } from "../components/Anatomy";
export function Intelligence() {
  const [data, setData] = useState<Analytics | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [selected, choose] = useState<Group>("chest"),
    [period, setPeriod] = useState<"weekly" | "monthly">("weekly"),
    [exercise, setExercise] = useState("");
  const load = () => {
    setLoading(true);
    setError("");
    const p = new URLSearchParams();
    if (start) p.set("start", start);
    if (end) p.set("end", end);
    request<Analytics>("/analytics?" + p)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  const current =
    data?.exercises[exercise] || Object.values(data?.exercises || {})[0];
  const m = data?.muscles[selected];
  return (
    <>
      <form
        className="range-bar"
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <label>
          From date
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          Through date
          <input
            type="date"
            min={start}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <button className="accent" disabled={loading}>
          Apply dates
        </button>
        <span className="note">Inclusive dates · completed workouts only</span>
      </form>
      {error && (
        <div className="error" role="alert">
          {error}
          <button onClick={load}>Retry</button>
        </div>
      )}
      {loading ? (
        <div className="skeleton">Reading your training history…</div>
      ) : (
        data && (
          <>
            <div className="metric-grid">
              <div className="metric">
                <strong>{data.completed_sets}</strong>
                <span>Completed sets</span>
              </div>
              <div className="metric">
                <strong>{data.consistency.active_days}</strong>
                <span>Training days</span>
              </div>
              <div className="metric">
                <strong>{number(data.external_load_volume_kg)}</strong>
                <span>External-load volume (kg)</span>
              </div>
              <div className="metric">
                <strong>
                  {data.adherence.percent === null
                    ? "—"
                    : data.adherence.percent + "%"}
                </strong>
                <span>Planned sets completed</span>
              </div>
            </div>
            {!data.completed_sets && (
              <div className="empty">
                <h2 className="small-heading">
                  Your training will tell the story.
                </h2>
                <p>
                  Complete a workout to begin your muscle history. No demo
                  statistics are included.
                </p>
              </div>
            )}
            <div className="intelligence-layout">
              <Anatomy
                selected={selected}
                onSelect={choose}
                counts={Object.fromEntries(
                  Object.entries(data.muscles).map(([g, v]) => [
                    g,
                    v.direct_sets,
                  ]),
                )}
              />
              <section className="content-panel">
                <p className="eyebrow">MUSCLE BREAKDOWN</p>
                <h2 className="capitalize">{selected}</h2>
                <label>
                  Muscle group
                  <select
                    value={selected}
                    onChange={(e) => choose(e.target.value as Group)}
                  >
                    {muscleNames.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </label>
                <dl className="metadata">
                  <div>
                    <dt>Direct sets</dt>
                    <dd>{m?.direct_sets}</dd>
                  </div>
                  <div>
                    <dt>Indirect sets</dt>
                    <dd>{m?.indirect_sets}</dd>
                  </div>
                  <div>
                    <dt>Training days</dt>
                    <dd>{m?.training_days}</dd>
                  </div>
                  <div>
                    <dt>Sessions</dt>
                    <dd>{m?.sessions}</dd>
                  </div>
                  <div>
                    <dt>Last trained</dt>
                    <dd>{m?.last_trained || "No record"}</dd>
                  </div>
                </dl>
                <p className="note">
                  Direct = catalog primary muscle. Indirect = catalog secondary
                  muscle. Both are set counts, not measured activation.
                  Frequency is distinct days and sessions.
                </p>
                <div className="muscle-bars">
                  {muscleNames.map((g) => (
                    <button
                      key={g}
                      aria-pressed={g === selected}
                      onClick={() => choose(g)}
                    >
                      <span>{g}</span>
                      <meter
                        min={0}
                        max={Math.max(
                          1,
                          ...Object.values(data.muscles).map(
                            (m) => m.direct_sets,
                          ),
                        )}
                        value={data.muscles[g].direct_sets}
                        aria-label={`${g} direct sets`}
                      />
                      <b>
                        {data.muscles[g].direct_sets}
                        <small> / {data.muscles[g].indirect_sets}</small>
                      </b>
                    </button>
                  ))}
                </div>
                <p className="note">Direct / indirect sets</p>
              </section>
            </div>
            <section className="content-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">TRAINING DISTRIBUTION</p>
                  <h2>See the pattern.</h2>
                </div>
                <div className="segmented">
                  <button
                    aria-pressed={period === "weekly"}
                    onClick={() => setPeriod("weekly")}
                  >
                    Weekly
                  </button>
                  <button
                    aria-pressed={period === "monthly"}
                    onClick={() => setPeriod("monthly")}
                  >
                    Monthly
                  </button>
                </div>
              </div>
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Training distribution"
              >
                <table>
                  <thead>
                    <tr>
                      <th>Period</th>
                      <th>Sessions</th>
                      <th>All sets</th>
                      <th>{selected} direct</th>
                      <th>{selected} indirect</th>
                      <th>Volume (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data[period].map((p) => (
                      <tr key={p.period}>
                        <td>{p.period}</td>
                        <td>{p.sessions}</td>
                        <td>{p.completed_sets}</td>
                        <td>{p.muscles[selected].direct_sets}</td>
                        <td>{p.muscles[selected].indirect_sets}</td>
                        <td>{number(p.external_load_volume_kg)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note">
                Weeks follow ISO Monday–Sunday dates. Periods without completed
                sets are omitted.
              </p>
            </section>
            <section className="content-panel">
              <div className="section-heading">
                <h2>Exercise progression</h2>
                <label>
                  Recorded exercise
                  <select
                    value={exercise || Object.keys(data.exercises)[0] || ""}
                    onChange={(e) => setExercise(e.target.value)}
                  >
                    {Object.entries(data.exercises).map(([id, e]) => (
                      <option key={id} value={id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {current ? (
                <>
                  <div className="metric-grid">
                    <div className="metric">
                      <strong>{number(current.max_load_kg)} kg</strong>
                      <span>Heaviest completed set</span>
                    </div>
                    <div className="metric">
                      <strong>{current.max_reps}</strong>
                      <span>Most reps in a set</span>
                    </div>
                    <div className="metric">
                      <strong>{number(current.best_set_volume_kg)} kg</strong>
                      <span>Best set load × reps</span>
                    </div>
                  </div>
                  <div
                    className="table-wrap"
                    tabIndex={0}
                    role="region"
                    aria-label="Exercise progression history"
                  >
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Sets</th>
                          <th>Reps</th>
                          <th>Max load (kg)</th>
                          <th>Volume (kg)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {current.progression.map((p) => (
                          <tr key={p.day}>
                            <td>{p.day}</td>
                            <td>{p.sets}</td>
                            <td>{p.reps}</td>
                            <td>{number(p.max_load_kg)}</td>
                            <td>{number(p.external_load_volume_kg)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p>No completed exercise records in this period.</p>
              )}
              <p className="note">
                Records are best observed values in the selected dates, not
                estimated one-rep maxes. Volume = completed reps × total
                external load; it excludes bodyweight and movement distance.
              </p>
            </section>
            <section className="content-panel">
              <h2>Consistency & plan completion</h2>
              <p>
                {data.consistency.training_sessions} training sessions across{" "}
                {data.consistency.active_weeks} active weeks. Longest
                consecutive training-day streak:{" "}
                {data.consistency.longest_day_streak}. Current streak at the
                range end (or today): {data.consistency.current_day_streak}.
              </p>
              <p>
                {data.adherence.completed_planned_sets} of{" "}
                {data.adherence.planned_sets} planned sets completed.
              </p>
              <p className="note">
                {data.adherence.basis}. Rest days are not failures; a
                training-day streak is descriptive, not a recommendation.
              </p>
            </section>
          </>
        )
      )}
    </>
  );
}
