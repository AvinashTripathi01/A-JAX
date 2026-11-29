// Fictional six-week history. Never loaded into the application by default.
import type { PlannedExercise, LoggedSet } from "../../src/api";
export const dates = [
  ["2026-10-20", "2026-10-23"],
  ["2026-10-27", "2026-10-30"],
  ["2026-11-03", "2026-11-06"],
  ["2026-11-10", "2026-11-13"],
  ["2026-11-17", "2026-11-20"],
  ["2026-11-24", "2026-11-27"],
];
export function plan(week: number, upper: boolean): PlannedExercise[] {
  const specs: [string, number, number, number][] = upper
    ? [
        ["Barbell_Bench_Press_-_Medium_Grip", 3, 8, 40 + 2.5 * week],
        ["Bent_Over_Barbell_Row", 3, 10, 30 + 2.5 * week],
        ["Barbell_Curl", 2, 12, 15 + week],
        ["Seated_Dumbbell_Press", 2, 10, 20 + 2 * week],
      ]
    : [
        ["Barbell_Full_Squat", 3, 8, 50 + 5 * week],
        ["Romanian_Deadlift", 3, 10, 40 + 5 * week],
        ["Standing_Calf_Raises", 2, 15, 20 + 2.5 * week],
        ["Crunches", 2, 15, 0],
      ];
  return specs.map(([exercise_id, count, reps, load]) => ({
    exercise_id,
    sets: Array.from({ length: count }, () => ({
      reps,
      total_external_load_kg: load,
      rest_seconds: 90,
    })),
  }));
}
export function logged(week: number, upper: boolean): LoggedSet[] {
  const sets = plan(week, upper).flatMap((e) =>
    e.sets.map((s) => ({
      ...s,
      exercise_id: e.exercise_id,
      completed: true,
      skipped: false,
      planned_reps: s.reps,
      planned_load_kg: s.total_external_load_kg,
    })),
  );
  // Last week's final press and third squat were skipped, with their plan retained.
  if (week === 5) {
    const index = upper ? 9 : 2;
    sets[index] = { ...sets[index], completed: false, skipped: true, reps: 0 };
  }
  return sets;
}
