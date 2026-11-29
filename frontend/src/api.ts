export type Exercise = {
  id: string;
  name: string;
  primary: string;
  secondary: string[];
  equipment: string | null;
  level: string | null;
  category: string | null;
  force: string | null;
  mechanic: string | null;
};
export async function request<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api" + url, {
      ...options,
      headers: { "Content-Type": "application/json", ...options?.headers },
    });
  } catch {
    throw new Error(
      "Cannot reach your local data. Check that the API is running, then retry.",
    );
  }
  if (!response.ok) {
    let detail;
    try {
      detail = (await response.json()).detail;
    } catch {
      detail = null;
    }
    throw new Error(
      typeof detail === "string"
        ? detail
        : response.status === 422
          ? "Check the values and try again."
          : `Request failed (${response.status}). Please retry.`,
    );
  }
  return response.json();
}
export const put = <T>(path: string, data: unknown) =>
  request<T>(path, { method: "PUT", body: JSON.stringify(data) });
export const remove = (path: string) => request(path, { method: "DELETE" });
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export type PlannedSet = {
  reps: number;
  total_external_load_kg: number;
  rest_seconds: number;
};
export type PlannedExercise = { exercise_id: string; sets: PlannedSet[] };
export type Template = {
  id: string;
  name: string;
  exercises: PlannedExercise[];
};
export const defaultSet = (rest = 90): PlannedSet => ({
  reps: 10,
  total_external_load_kg: 0,
  rest_seconds: rest,
});
export const newTemplate = (): Template => ({
  id: crypto.randomUUID(),
  name: "Untitled workout",
  exercises: [],
});
export type LoggedSet = {
  exercise_id: string;
  reps: number;
  total_external_load_kg: number;
  completed: boolean;
  skipped: boolean;
  rest_seconds: number;
  planned_reps: number | null;
  planned_load_kg: number | null;
};
export type Session = {
  id: string;
  name: string;
  day: string;
  status: "draft" | "completed";
  template_id: string | null;
  planned_sets: number;
  sets: LoggedSet[];
};
export type SessionSummary = Omit<Session, "sets"> & {
  set_count: number;
  completed_sets: number;
};
export function sessionFromTemplate(t?: Template): Session {
  return {
    id: crypto.randomUUID(),
    name: t?.name || "Open workout",
    day: today(),
    status: "draft",
    template_id: t?.id || null,
    planned_sets: t?.exercises.reduce((n, e) => n + e.sets.length, 0) || 0,
    sets:
      t?.exercises.flatMap((e) =>
        e.sets.map((s) => ({
          ...s,
          exercise_id: e.exercise_id,
          completed: false,
          skipped: false,
          planned_reps: s.reps,
          planned_load_kg: s.total_external_load_kg,
        })),
      ) || [],
  };
}
export type MuscleMetrics = {
  direct_sets: number;
  indirect_sets: number;
  sessions: number;
  training_days: number;
  last_trained: string | null;
  heatmap_score: number;
};
export type Progression = {
  day: string;
  sets: number;
  reps: number;
  external_load_volume_kg: number;
  max_load_kg: number;
};
export type ExerciseStats = {
  name: string;
  sets: number;
  reps: number;
  external_load_volume_kg: number;
  max_load_kg: number;
  max_reps: number;
  best_set_volume_kg: number;
  progression: Progression[];
};
export type Period = {
  period: string;
  completed_sets: number;
  sessions: number;
  external_load_volume_kg: number;
  muscles: Record<string, { direct_sets: number; indirect_sets: number }>;
};
export type Analytics = {
  muscles: Record<string, MuscleMetrics>;
  exercises: Record<string, ExerciseStats>;
  completed_sets: number;
  external_load_volume_kg: number;
  weekly: Period[];
  monthly: Period[];
  consistency: {
    training_sessions: number;
    active_days: number;
    active_weeks: number;
    longest_day_streak: number;
    current_day_streak: number;
  };
  adherence: {
    planned_sets: number;
    completed_planned_sets: number;
    percent: number | null;
    basis: string;
  };
};
export const number = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 1 });
export type Preferences = {
  display_name: string;
  default_rest_seconds: number;
  weekly_session_goal: number;
  anatomy_model: "MALE" | "FEMALE";
  reduced_motion: boolean;
};
export const defaultPreferences: Preferences = {
  display_name: "",
  default_rest_seconds: 90,
  weekly_session_goal: 3,
  anatomy_model: "MALE",
  reduced_motion: false,
};
export type Measurement = {
  id: string;
  day: string;
  weight_kg: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  hips_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
};
export const measurementFields = {
  weight_kg: "Weight (kg)",
  waist_cm: "Waist (cm)",
  chest_cm: "Chest (cm)",
  hips_cm: "Hips (cm)",
  arm_cm: "Arm (cm)",
  thigh_cm: "Thigh (cm)",
};
