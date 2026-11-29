import { useEffect, useRef, useState } from "react";
import { type Exercise, request } from "../api";
import { Anatomy, muscleNames, type Group } from "../components/Anatomy";
import { filterExercises } from "../filter.mjs";
export function Explorer({ onAdd }: { onAdd?: (exercise: Exercise) => void }) {
  const [catalog, setCatalog] = useState<Exercise[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [selected, choose] = useState<Group>("chest"),
    [q, setQ] = useState(""),
    [involvement, setInvolvement] = useState("all");
  const [equipment, setEquipment] = useState(""),
    [level, setLevel] = useState(""),
    [category, setCategory] = useState("");
  const [detail, setDetail] = useState<Exercise | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const load = () => {
    setLoading(true);
    setError("");
    request<Exercise[]>("/exercises")
      .then(setCatalog)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  useEffect(() => {
    if (detail) dialog.current?.showModal();
    else dialog.current?.close();
  }, [detail]);
  const results: Exercise[] = filterExercises(catalog, {
    muscle: selected,
    q,
    involvement,
    equipment,
    level,
    category,
  });
  const choices = (field: "equipment" | "level" | "category") =>
    [
      ...new Set(catalog.map((e) => e[field]).filter((v): v is string => !!v)),
    ].sort();
  return (
    <>
      <div className="explorer-layout">
        <Anatomy selected={selected} onSelect={choose} />
        <section className="discovery-panel" aria-label="Exercise discovery">
          <div className="discovery-heading">
            <span className="eyebrow">EXERCISE LIBRARY</span>
            <h2>{selected}</h2>
            <p>Build a practice around how you move.</p>
          </div>
          <label>
            Muscle group
            <select
              aria-label="Muscle group"
              value={selected}
              onChange={(e) => choose(e.target.value as Group)}
            >
              {muscleNames.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Search exercises
            <input
              type="search"
              placeholder="Find a movement…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <div className="filter-grid">
            <label>
              Equipment
              <select
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
              >
                <option value="">Any equipment</option>
                {choices("equipment").map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Difficulty
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="">Any difficulty</option>
                {choices("level").map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Any category</option>
                {choices("category").map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Muscle involvement
              <select
                value={involvement}
                onChange={(e) => setInvolvement(e.target.value)}
              >
                <option value="all">Primary + secondary</option>
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
              </select>
            </label>
          </div>
          <div className="results-heading">
            <span role="status">
              {loading ? "Loading catalog…" : `${results.length} exercises`}
            </span>
            <button
              className="text-button"
              onClick={() => {
                setQ("");
                setEquipment("");
                setLevel("");
                setCategory("");
                setInvolvement("all");
              }}
            >
              Reset filters
            </button>
          </div>
          {error ? (
            <div className="error" role="alert">
              {error}
              <button onClick={load}>Retry</button>
            </div>
          ) : (
            <div
              className="exercise-results"
              tabIndex={0}
              aria-label="Matching exercises"
            >
              {loading ? (
                <div className="skeleton">Loading your exercise library…</div>
              ) : results.length ? (
                results.map((e) => (
                  <button
                    className="exercise-row"
                    key={e.id}
                    onClick={() => setDetail(e)}
                  >
                    <span>
                      <strong>{e.name}</strong>
                      <small>
                        {e.equipment || "Equipment unspecified"} ·{" "}
                        {e.level || "Difficulty unspecified"}
                      </small>
                    </span>
                    <span
                      className={
                        e.primary === selected
                          ? "involvement primary"
                          : "involvement"
                      }
                    >
                      {e.primary === selected ? "Primary" : "Secondary"}
                    </span>
                  </button>
                ))
              ) : (
                <div className="empty">
                  <h3>No movements match.</h3>
                  <p>Try another name or reset your filters.</p>
                </div>
              )}
            </div>
          )}
          <p className="note">
            Primary and secondary roles come from catalog classifications. No
            exercise photos or instructions are included.
          </p>
        </section>
      </div>
      <dialog
        ref={dialog}
        onCancel={() => setDetail(null)}
        onClose={() => setDetail(null)}
        aria-labelledby="detail-title"
      >
        {detail && (
          <>
            <div className="dialog-top">
              <span className="eyebrow">MOVEMENT DETAILS</span>
              <button
                onClick={() => setDetail(null)}
                aria-label="Close exercise details"
              >
                Close
              </button>
            </div>
            <h2 id="detail-title">{detail.name}</h2>
            <dl className="metadata">
              {Object.entries({
                "Primary muscle": detail.primary,
                "Secondary muscles":
                  detail.secondary.join(", ") || "None listed",
                Equipment: detail.equipment,
                Difficulty: detail.level,
                Category: detail.category,
                Force: detail.force,
                Mechanic: detail.mechanic,
              }).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value || "Unspecified"}</dd>
                </div>
              ))}
            </dl>
            <p className="note">
              Instructions and media are withheld pending provenance review.
            </p>
            {onAdd && (
              <button
                className="accent"
                onClick={() => {
                  onAdd(detail);
                  setDetail(null);
                }}
              >
                Add to workout
              </button>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
