import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { filterExercises } from "../src/filter.mjs";
const rows = JSON.parse(
  fs.readFileSync(new URL("../../data/catalog.metadata.json", import.meta.url)),
).map((r) => ({
  ...r,
  primary: r.primaryMuscles[0],
  secondary: r.secondaryMuscles,
}));
test("real catalog muscle roles and name filtering", () => {
  assert.equal(
    filterExercises(rows, { muscle: "chest", involvement: "primary" }).length,
    84,
  );
  assert.equal(
    filterExercises(rows, { muscle: "chest", involvement: "secondary" }).length,
    63,
  );
  const matches = filterExercises(rows, {
    q: " BENCH ",
    equipment: "barbell",
    level: "beginner",
    category: "strength",
  });
  assert.ok(matches.length > 0);
  assert.ok(
    matches.every(
      (e) =>
        e.name.toLowerCase().includes("bench") &&
        e.equipment === "barbell" &&
        e.level === "beginner" &&
        e.category === "strength",
    ),
  );
  assert.equal(filterExercises(rows, { q: "not-a-real-exercise" }).length, 0);
  assert.ok(filterExercises(rows, { muscle: "neck" }).length > 0);
});

const overlapIds = [
  "All_Fours_Quad_Stretch",
  "Barbell_Step_Ups",
  "Bent-Arm_Barbell_Pullover",
  "Clean_and_Press",
  "Hurdle_Hops",
  "Kneeling_Hip_Flexor",
  "Snatch_Deadlift",
  "Split_Snatch",
  "Upper_Back_Stretch",
];
test("overlap regression covers exactly the nine source records", () => {
  assert.deepEqual(
    rows
      .filter((r) => r.secondary.includes(r.primary))
      .map((r) => r.id)
      .sort(),
    [...overlapIds].sort(),
  );
});
for (const id of overlapIds)
  test(`primary precedence: ${id}`, () => {
    const record = rows.find((r) => r.id === id);
    assert.ok(record.secondary.includes(record.primary));
    const before = JSON.stringify(record);
    for (const [involvement, expected] of [
      ["primary", true],
      ["secondary", false],
      ["all", true],
    ]) {
      assert.equal(
        filterExercises(rows, { muscle: record.primary, involvement }).some(
          (r) => r.id === id,
        ),
        expected,
      );
    }
    for (const muscle of record.secondary.filter((g) => g !== record.primary))
      assert.ok(
        filterExercises(rows, { muscle, involvement: "secondary" }).some(
          (r) => r.id === id,
        ),
      );
    assert.equal(JSON.stringify(record), before);
  });
