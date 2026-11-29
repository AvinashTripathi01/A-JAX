/** Pure discovery filtering; missing classifications stay unknown. */
export function filterExercises(
  catalog,
  {
    muscle = "",
    q = "",
    involvement = "all",
    equipment = "",
    level = "",
    category = "",
  } = {},
) {
  return catalog
    .filter(
      (e) =>
        (!muscle ||
          (involvement !== "secondary" && e.primary === muscle) ||
          (involvement !== "primary" &&
            e.primary !== muscle &&
            e.secondary.includes(muscle))) &&
        e.name.toLowerCase().includes(q.trim().toLowerCase()) &&
        (!equipment || e.equipment === equipment) &&
        (!level || e.level === level) &&
        (!category || e.category === category),
    )
    .sort(
      (a, b) =>
        Number(b.primary === muscle) - Number(a.primary === muscle) ||
        a.name.localeCompare(b.name),
    );
}
