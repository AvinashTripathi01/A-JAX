import { useState } from "react";
import type { Exercise } from "../api";
export function ExercisePicker({
  catalog,
  onAdd,
}: {
  catalog: Exercise[];
  onAdd: (e: Exercise) => void;
}) {
  const [query, setQuery] = useState("");
  const found = catalog
    .filter((e) => e.name.toLowerCase().includes(query.toLowerCase().trim()))
    .slice(0, 20);
  return (
    <details className="exercise-picker">
      <summary>Add an exercise</summary>
      <div className="picker-body">
        <label>
          Find exercise
          <input
            type="search"
            placeholder="Search the catalog"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <p className="note">
          Showing up to 20 matches. Search to narrow the list.
        </p>
        <div className="picker-results">
          {found.map((e) => (
            <button type="button" key={e.id} onClick={() => onAdd(e)}>
              {e.name}
              <span>＋</span>
            </button>
          ))}
          {!found.length && <p>No matching exercises.</p>}
        </div>
      </div>
    </details>
  );
}
