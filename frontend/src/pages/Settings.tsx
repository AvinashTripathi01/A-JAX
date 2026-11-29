import { useState } from "react";
import { request, put, type Preferences } from "../api";
import { usePreferences } from "../preferences";
export function Settings({
  onSaved,
  onDeleted,
}: {
  onSaved: (p: Preferences) => void;
  onDeleted: () => void;
}) {
  const saved = usePreferences();
  const [draft, setDraft] = useState(saved),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [confirmation, setConfirmation] = useState("");
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      onSaved(await put<Preferences>("/preferences", draft));
      setMessage("Preferences saved.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    setError("");
    setBusy(true);
    try {
      const data = await request("/export");
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download =
        "ajax-export-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Export downloaded. Keep it somewhere private.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const del = async () => {
    setBusy(true);
    setError("");
    try {
      await request("/data", {
        method: "DELETE",
        body: JSON.stringify({ confirmation }),
      });
      for (const key of [
        "ajax.restDeadline",
        "ajax.templateDraft",
        "ajax.sessionDraft",
        "ajax.measurementDraft",
      ]) {
        try {
          localStorage.removeItem(key);
        } catch {
          /* Saved database deletion already succeeded. */
        }
      }
      setDraft({
        ...saved,
        display_name: "",
        default_rest_seconds: 90,
        weekly_session_goal: 3,
        anatomy_model: "MALE",
        reduced_motion: false,
      });
      onDeleted();
      setConfirmation("");
      setMessage(
        "Current A-JAX data deleted. Legacy files and downloaded exports were not changed.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <section className="content-panel">
        <h2>Make this space yours.</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="form-grid">
            <label>
              Display name
              <input
                maxLength={60}
                value={draft.display_name}
                onChange={(e) =>
                  setDraft({ ...draft, display_name: e.target.value })
                }
              />
            </label>
            <label>
              Default rest (seconds)
              <input
                type="number"
                min={0}
                max={3600}
                step={1}
                required
                value={draft.default_rest_seconds}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    default_rest_seconds: e.target.valueAsNumber,
                  })
                }
              />
            </label>
            <label>
              Weekly session goal
              <input
                type="number"
                min={1}
                max={14}
                step={1}
                required
                value={draft.weekly_session_goal}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    weekly_session_goal: e.target.valueAsNumber,
                  })
                }
              />
            </label>
            <label>
              Default anatomy model
              <select
                value={draft.anatomy_model}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    anatomy_model: e.target.value as "MALE" | "FEMALE",
                  })
                }
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
              </select>
            </label>
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={draft.reduced_motion}
              onChange={(e) =>
                setDraft({ ...draft, reduced_motion: e.target.checked })
              }
            />
            Reduce interface motion
          </label>
          <button className="accent" disabled={busy}>
            Save preferences
          </button>
        </form>
      </section>
      <section className="content-panel">
        <p className="eyebrow">DATA OWNERSHIP</p>
        <h2>Yours to keep.</h2>
        <p>
          Download your templates, sessions, individual sets, body measurements
          and preferences as a versioned JSON file. Exports contain personal
          fitness information.
        </p>
        <button disabled={busy} onClick={() => void download()}>
          Export local data
        </button>
        <p className="note">
          Export is supported. Import and cross-device sync are not included in
          V1. Back up the SQLite database for a restorable backup.
        </p>
      </section>
      <section className="content-panel">
        <h2>Delete current app data</h2>
        <p>
          Deletes all records from this A-JAX database. This cannot be undone.
          Legacy fitness files, Git history and downloaded exports remain
          untouched.
        </p>
        <label>
          Type DELETE MY A-JAX DATA to confirm
          <input
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off"
          />
        </label>
        <button
          className="danger delete-data"
          disabled={busy || confirmation !== "DELETE MY A-JAX DATA"}
          onClick={() => void del()}
        >
          Delete my current app data
        </button>
      </section>
    </>
  );
}
