import { useEffect, useState } from "react";
import {
  request,
  put,
  remove,
  newTemplate,
  defaultSet,
  type Template,
  type Exercise,
  type PlannedSet,
} from "../api";
import { usePreferences } from "../preferences";
import { ExercisePicker } from "../components/ExercisePicker";
export function Workouts({
  draft,
  setDraft,
  onStart,
}: {
  draft: Template | null;
  setDraft: (t: Template | null) => void;
  onStart?: (t: Template) => void;
}) {
  const prefs = usePreferences();
  const [templates, setTemplates] = useState<Template[]>([]),
    [catalog, setCatalog] = useState<Exercise[]>([]),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [confirmDelete, setConfirmDelete] = useState(false);
  const load = () => {
    setError("");
    setLoading(true);
    Promise.all([
      request<Template[]>("/templates"),
      request<Exercise[]>("/exercises"),
    ])
      .then(([t, c]) => {
        setTemplates(t);
        setCatalog(c);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  const edit = (t: Template | null) => {
    if (
      t &&
      draft &&
      t.id !== draft.id &&
      JSON.stringify(draft) !==
        JSON.stringify(templates.find((x) => x.id === draft.id)) &&
      !window.confirm(
        "Discard unsaved template changes and open another workout?",
      )
    )
      return;
    setDraft(t);
    setMessage("");
    setConfirmDelete(false);
  };
  const save = async (copy = false) => {
    if (!draft) return;
    setBusy(true);
    setError("");
    const value = copy
      ? {
          ...draft,
          id: crypto.randomUUID(),
          name: `${draft.name.slice(0, 90)} (copy)`,
        }
      : draft;
    const { id, ...body } = value;
    try {
      const saved = await put<Template>("/templates/" + id, body);
      setTemplates((prev) => [saved, ...prev.filter((t) => t.id !== id)]);
      setDraft(saved);
      setMessage(copy ? "Workout duplicated." : "Workout saved.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const del = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      await remove("/templates/" + draft.id);
      setTemplates(templates.filter((t) => t.id !== draft.id));
      edit(null);
      setMessage("Template deleted. Recorded sessions are unchanged.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const changeSet = (
    ei: number,
    si: number,
    key: keyof PlannedSet,
    value: number,
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      exercises: draft.exercises.map((e, i) =>
        i === ei
          ? {
              ...e,
              sets: e.sets.map((s, j) =>
                j === si ? { ...s, [key]: value } : s,
              ),
            }
          : e,
      ),
    });
    setMessage("");
  };
  const add = (e: Exercise) => {
    const base = draft || newTemplate();
    if (base.exercises.some((x) => x.exercise_id === e.id)) {
      setMessage("Already in this workout. Add more sets below.");
      return;
    }
    edit({
      ...base,
      exercises: [
        ...base.exercises,
        {
          exercise_id: e.id,
          sets: [
            defaultSet(prefs.default_rest_seconds),
            defaultSet(prefs.default_rest_seconds),
            defaultSet(prefs.default_rest_seconds),
          ],
        },
      ],
    });
  };
  return (
    <>
      <div className="section-heading">
        <p>Plan your movements, then make every set count.</p>
        <button className="accent" onClick={() => edit(newTemplate())}>
          New workout
        </button>
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
          <button onClick={load}>Retry loading</button>
        </div>
      )}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <div className="split-layout">
        <aside className="content-panel" aria-label="Your templates">
          <h2 className="small-heading">Your templates</h2>
          {loading ? (
            <p>Loading workouts…</p>
          ) : templates.length ? (
            <div className="list-stack">
              {templates.map((t) => (
                <button
                  key={t.id}
                  aria-pressed={draft?.id === t.id}
                  onClick={() => edit(structuredClone(t))}
                >
                  {t.name}
                  <small className="block">
                    {t.exercises.length} exercises ·{" "}
                    {t.exercises.reduce((n, e) => n + e.sets.length, 0)} sets
                  </small>
                </button>
              ))}
            </div>
          ) : (
            <p className="note">
              No templates yet. Create one here or add a movement from the
              explorer.
            </p>
          )}
        </aside>
        <section>
          {draft ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <div className="content-panel">
                <label>
                  Workout name
                  <input
                    required
                    maxLength={100}
                    value={draft.name}
                    onChange={(e) => edit({ ...draft, name: e.target.value })}
                  />
                </label>
                <p className="note">
                  External load is the total added weight in kilograms,
                  including both dumbbells when used. Bodyweight alone is 0 kg.
                </p>
                <ExercisePicker catalog={catalog} onAdd={add} />
              </div>
              {draft.exercises.map((exercise, ei) => (
                <article className="content-panel" key={exercise.exercise_id}>
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">
                        MOVEMENT {String(ei + 1).padStart(2, "0")}
                      </p>
                      <h3>
                        {catalog.find((e) => e.id === exercise.exercise_id)
                          ?.name || exercise.exercise_id}
                      </h3>
                    </div>
                    <div className="actions">
                      <button
                        type="button"
                        aria-label={`Move exercise ${ei + 1} up`}
                        disabled={ei === 0}
                        onClick={() => {
                          const ex = [...draft.exercises];
                          [ex[ei - 1], ex[ei]] = [ex[ei], ex[ei - 1]];
                          edit({ ...draft, exercises: ex });
                        }}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Move exercise ${ei + 1} down`}
                        disabled={ei === draft.exercises.length - 1}
                        onClick={() => {
                          const ex = [...draft.exercises];
                          [ex[ei + 1], ex[ei]] = [ex[ei], ex[ei + 1]];
                          edit({ ...draft, exercises: ex });
                        }}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          edit({
                            ...draft,
                            exercises: draft.exercises.filter(
                              (_, i) => i !== ei,
                            ),
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <div
                    className="table-wrap"
                    tabIndex={0}
                    role="region"
                    aria-label={`Planned sets for exercise ${ei + 1}`}
                  >
                    <table>
                      <thead>
                        <tr>
                          <th>Set</th>
                          <th>Reps</th>
                          <th>Load (kg)</th>
                          <th>Rest (sec)</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {exercise.sets.map((s, si) => (
                          <tr key={si}>
                            <td>{si + 1}</td>
                            {(
                              [
                                "reps",
                                "total_external_load_kg",
                                "rest_seconds",
                              ] as const
                            ).map((key) => (
                              <td key={key}>
                                <input
                                  aria-label={`${key === "reps" ? "Reps" : key === "rest_seconds" ? "Rest seconds" : "Load kg"} exercise ${ei + 1} set ${si + 1}`}
                                  required
                                  type="number"
                                  min={key === "reps" ? 1 : 0}
                                  max={
                                    key === "reps"
                                      ? 1000
                                      : key === "rest_seconds"
                                        ? 3600
                                        : 2000
                                  }
                                  step={
                                    key === "total_external_load_kg"
                                      ? "0.1"
                                      : "1"
                                  }
                                  value={s[key]}
                                  onChange={(e) =>
                                    changeSet(
                                      ei,
                                      si,
                                      key,
                                      e.target.valueAsNumber,
                                    )
                                  }
                                />
                              </td>
                            ))}
                            <td>
                              <button
                                type="button"
                                disabled={exercise.sets.length === 1}
                                aria-label={`Remove exercise ${ei + 1} set ${si + 1}`}
                                onClick={() =>
                                  edit({
                                    ...draft,
                                    exercises: draft.exercises.map((e, i) =>
                                      i === ei
                                        ? {
                                            ...e,
                                            sets: e.sets.filter(
                                              (_, j) => j !== si,
                                            ),
                                          }
                                        : e,
                                    ),
                                  })
                                }
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="note mobile-only">
                    Scroll sideways for all set controls.
                  </p>
                  <button
                    type="button"
                    className="text-button"
                    disabled={exercise.sets.length >= 50}
                    onClick={() =>
                      edit({
                        ...draft,
                        exercises: draft.exercises.map((e, i) =>
                          i === ei
                            ? {
                                ...e,
                                sets: [
                                  ...e.sets,
                                  defaultSet(prefs.default_rest_seconds),
                                ],
                              }
                            : e,
                        ),
                      })
                    }
                  >
                    ＋ Add set
                  </button>
                </article>
              ))}
              <div className="actions">
                <button
                  className="accent"
                  disabled={busy || !draft.exercises.length}
                >
                  Save workout
                </button>
                <button
                  type="button"
                  disabled={busy || !draft.exercises.length}
                  onClick={() => void save(true)}
                >
                  Duplicate
                </button>
                {onStart && (
                  <button
                    type="button"
                    disabled={!draft.exercises.length}
                    onClick={() => onStart(draft)}
                  >
                    Start workout
                  </button>
                )}
                {templates.some((t) => t.id === draft.id) && (
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => setConfirmDelete(true)}
                  >
                    Delete template
                  </button>
                )}
              </div>
              {confirmDelete && (
                <div className="content-panel">
                  <p>Delete “{draft.name}”? Recorded workouts will remain.</p>
                  <div className="actions">
                    <button
                      type="button"
                      className="danger"
                      disabled={busy}
                      onClick={() => void del()}
                    >
                      Confirm delete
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
              <h2>Make room for a routine.</h2>
              <p>Create a workout or choose a saved template to edit.</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
