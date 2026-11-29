export const groups = {
  chest: ["CHEST"],
  shoulders: ["SHOULDERS_FRONT", "SHOULDERS_SIDE", "SHOULDERS_REAR"],
  biceps: ["BICEPS"],
  triceps: ["TRICEPS"],
  forearms: ["FOREARMS"],
  abdominals: ["CORE"],
  obliques: ["OBLIQUES"],
  lats: ["LATS"],
  traps: ["TRAPEZIUS"],
  "lower back": ["BACK_LOWER"],
  glutes: ["GLUTES"],
  quadriceps: ["QUADS"],
  hamstrings: ["HAMSTRINGS"],
  calves: ["CALVES"],
  "middle back": ["RHOMBOIDS"],
  adductors: ["ADDUCTORS"],
  abductors: ["ABDUCTORS"],
  neck: [],
};
export const demoSets = {
  chest: 12,
  shoulders: 8,
  biceps: 6,
  triceps: 7,
  forearms: 2,
  abdominals: 4,
  obliques: 0,
  lats: 10,
  traps: 3,
  "lower back": 2,
  glutes: 5,
  quadriceps: 9,
  hamstrings: 6,
  calves: 4,
};
export function groupFor(id) {
  return Object.keys(groups).find((g) => groups[g].includes(id)) ?? null;
}
export function mapValues(sets, mode, selected) {
  const max = Math.max(1, ...Object.keys(groups).map((g) => sets[g] ?? 0));
  return Object.fromEntries(
    Object.entries(groups).flatMap(([group, ids]) =>
      ids.map((id) => [
        id,
        {
          score:
            mode === "discovery"
              ? group === selected
                ? 100
                : 0
              : Math.round((100 * (sets[group] ?? 0)) / max),
        },
      ]),
    ),
  );
}
