import { useState, useLayoutEffect, useRef, useEffect } from "react";
import { usePreferences } from "../preferences";
import { MuscleMap } from "@musclemap/react";
import type { MuscleMapValues } from "@musclemap/core";
import { groups, groupFor, mapValues } from "../model.mjs";
export type Group = keyof typeof groups;
export const muscleNames = Object.keys(groups) as Group[];
export function Anatomy({
  selected,
  onSelect,
  counts,
}: {
  selected: Group;
  onSelect: (g: Group) => void;
  counts?: Record<string, number>;
}) {
  const prefs = usePreferences();
  const [sex, setSex] = useState<"MALE" | "FEMALE">(prefs.anatomy_model);
  useEffect(() => setSex(prefs.anatomy_model), [prefs.anatomy_model]);
  const [view, setView] = useState<"FRONT" | "BACK" | "BOTH">(() =>
    matchMedia("(max-width:740px)").matches ? "FRONT" : "BOTH",
  );
  const figureRef = useRef<HTMLDivElement>(null);
  // MuscleMap 1.1 marks interactive SVGs as images. A group exposes their keyboard controls.
  useLayoutEffect(() => {
    figureRef.current
      ?.querySelectorAll("svg")
      .forEach((svg) => svg.setAttribute("role", "group"));
  }, [sex, view]);
  const labels = Object.fromEntries(
    Object.entries(groups).flatMap(([name, ids]) =>
      ids.map((id) => [id, name]),
    ),
  );
  return (
    <section className="anatomy-panel" aria-label="Interactive anatomy">
      <div className="panel-top">
        <div className="segmented" aria-label="Anatomy model">
          {(["MALE", "FEMALE"] as const).map((s) => (
            <button key={s} aria-pressed={s === sex} onClick={() => setSex(s)}>
              {s === "MALE" ? "Male" : "Female"}
            </button>
          ))}
        </div>
        <label className="compact">
          View
          <select
            aria-label="View"
            value={view}
            onChange={(e) => setView(e.target.value as typeof view)}
          >
            <option value="BOTH">Front + rear</option>
            <option value="FRONT">Front</option>
            <option value="BACK">Rear</option>
          </select>
        </label>
      </div>
      <div className="anatomy-caption">
        <span className="eyebrow">
          {counts ? "RECORDED TRAINING" : "EXPLORE THE HUMAN BODY"}
        </span>
        <p>{counts ? "Your training, mapped." : "Find your next movement."}</p>
      </div>
      <div
        ref={figureRef}
        className={"bodies " + (view === "BOTH" ? "combined" : "single")}
      >
        <MuscleMap
          values={
            mapValues(
              counts || {},
              counts ? "analytics" : "discovery",
              selected,
            ) as MuscleMapValues
          }
          sex={sex}
          view={view}
          labels={labels}
          figureWidth={450}
          monochromeColor="#b9dc99"
          monochromeBaseColor="#707c78"
          tooltipFields={["group"]}
          glow={false}
          showLegend={false}
          onSelectMuscle={({ group }) => {
            const g = groupFor(group);
            if (g) onSelect(g as Group);
          }}
        />
      </div>
      <div className="anatomy-bottom">
        <span>
          <i className="swatch" />{" "}
          {counts ? "Relative direct set count" : "Selected muscle"}
        </span>
        <span>Click or tab to explore</span>
      </div>
      <p className="note">
        {counts
          ? "Shading compares direct completed sets within the selected dates. It does not measure activation, recovery or growth."
          : "Anatomy is a selection guide. Neck is available in the muscle selector."}
      </p>
    </section>
  );
}
