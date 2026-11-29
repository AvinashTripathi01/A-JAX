import { useEffect, useState } from "react";
import {
  request,
  put,
  remove,
  today,
  measurementFields,
  type Measurement,
} from "../api";
import { useDraft } from "../drafts";
import { Trend } from "../components/Trend";
const blank = (): Measurement => ({
  id: crypto.randomUUID(),
  day: today(),
  weight_kg: null,
  waist_cm: null,
  chest_cm: null,
  hips_cm: null,
  arm_cm: null,
  thigh_cm: null,
});
export function Body() {
  const [recovery, setRecovery, recoveryError] = useDraft<Measurement>(
    "ajax.measurementDraft",
    (v): v is Measurement =>
      !!v && typeof v === "object" && "id" in v && "day" in v,
  );
  const [draft, setDraft] = useState<Measurement>(recovery || blank());
  useEffect(() => setRecovery(draft), [draft, setRecovery]);
  const [rows, setRows] = useState<Measurement[]>([]),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [deleting, setDeleting] = useState<string | null>(null);
  const [metric, setMetric] =
      useState<keyof typeof measurementFields>("weight_kg"),
    [start, setStart] = useState(""),
    [end, setEnd] = useState("");
  const load = () => {
    setLoading(true);
    request<Measurement[]>("/measurements")
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  const visible = rows.filter(
    (r) => (!start || r.day >= start) && (!end || r.day <= end),
  );
  const points = visible
    .filter((r) => r[metric] !== null)
    .map((r) => ({ day: r.day, value: r[metric]! }))
    .sort((a, b) => a.day.localeCompare(b.day));
  const save = async () => {
    setBusy(true);
    setError("");
    const { id, ...body } = draft;
    try {
      const row = await put<Measurement>("/measurements/" + id, body);
      setRows(
        [...rows.filter((r) => r.id !== id), row].sort((a, b) =>
          b.day.localeCompare(a.day),
        ),
      );
      setDraft(blank());
      setMessage("Measurement saved.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const del = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await remove("/measurements/" + deleting);
      setRows(rows.filter((r) => r.id !== deleting));
      setDeleting(null);
      if (draft.id === deleting) setDraft(blank());
      setMessage("Measurement deleted.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {recoveryError && (
        <p role="alert" className="error">
          {recoveryError}
        </p>
      )}
      {error && (
        <div role="alert" className="error">
          {error}
          <button onClick={load}>Retry loading</button>
        </div>
      )}
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      <section className="content-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PERSONAL MEASUREMENTS</p>
            <h2>A record of change.</h2>
          </div>
          <button
            onClick={() => {
              setDraft(blank());
              setMessage("");
            }}
          >
            New entry
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="form-grid">
            <label>
              Measurement date
              <input
                required
                type="date"
                value={draft.day}
                onChange={(e) => setDraft({ ...draft, day: e.target.value })}
              />
            </label>
            {Object.entries(measurementFields).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  type="number"
                  min="0.1"
                  max={
                    key === "weight_kg"
                      ? 500
                      : key === "arm_cm"
                        ? 150
                        : key === "thigh_cm"
                          ? 200
                          : 300
                  }
                  step="0.1"
                  value={draft[key as keyof typeof measurementFields] ?? ""}
                  placeholder="Optional"
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      [key]:
                        e.target.value === "" ? null : e.target.valueAsNumber,
                    })
                  }
                />
              </label>
            ))}
          </div>
          <p className="note">
            Enter only what you want to track. Measurements are stored locally
            and are not health assessments.
          </p>
          <button className="accent" disabled={busy}>
            Save measurement
          </button>
        </form>
      </section>
      <section className="content-panel">
        <div className="range-bar">
          <label>
            Trend metric
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as typeof metric)}
            >
              {Object.entries(measurementFields).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Measurements from
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            Measurements through
            <input
              type="date"
              min={start}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        </div>
        {loading ? (
          <p>Loading measurements…</p>
        ) : (
          <>
            <Trend points={points} label={measurementFields[metric]} />
            {points.length > 1 && (
              <p>
                Change over selected entries:{" "}
                {(points.at(-1)!.value - points[0].value).toFixed(1)}{" "}
                {metric === "weight_kg" ? "kg" : "cm"}.
              </p>
            )}
          </>
        )}
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Measurement history"
        >
          <table>
            <thead>
              <tr>
                <th>Date</th>
                {Object.values(measurementFields).map((v) => (
                  <th key={v}>{v}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td>{r.day}</td>
                  {Object.keys(measurementFields).map((k) => (
                    <td key={k}>
                      {r[k as keyof typeof measurementFields] ?? "—"}
                    </td>
                  ))}
                  <td>
                    <div className="actions">
                      <button
                        onClick={() => {
                          setDraft(r);
                          setMessage("Editing existing entry.");
                        }}
                      >
                        Edit
                      </button>
                      <button onClick={() => setDeleting(r.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && !loading && (
          <p>No measurements in this period. Add your first entry above.</p>
        )}
        {deleting && (
          <div className="error">
            <p>Delete this measurement permanently?</p>
            <div className="actions">
              <button disabled={busy} onClick={() => void del()}>
                Confirm measurement deletion
              </button>
              <button onClick={() => setDeleting(null)}>Cancel</button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
