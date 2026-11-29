import { test } from "node:test";
import assert from "node:assert/strict";
import { groups, demoSets, groupFor, mapValues } from "../src/model.mjs";
test("every surface group maps uniquely", () => {
  const ids = Object.values(groups).flat();
  assert.equal(new Set(ids).size, ids.length);
  for (const [g, keys] of Object.entries(groups))
    for (const id of keys) assert.equal(groupFor(id), g);
});
test("chest is one group; no regional split", () => {
  assert.deepEqual(groups.chest, ["CHEST"]);
  assert.equal(groupFor("CHEST"), "chest");
});
test("shoulder surfaces share a single selection", () => {
  const v = mapValues(demoSets, "discovery", "shoulders");
  for (const id of groups.shoulders) assert.equal(v[id].score, 100);
  assert.equal(v.CHEST.score, 0);
});
test("normalized workload follows recorded values", () => {
  const v = mapValues(demoSets, "analytics", "chest");
  assert.equal(v.CHEST.score, 100);
  assert.equal(v.BICEPS.score, 50);
  assert.equal(v.OBLIQUES.score, 0);
  const changed = mapValues({ ...demoSets, chest: 0 }, "analytics", "chest");
  assert.equal(changed.CHEST.score, 0);
  assert.equal(changed.LATS.score, 100);
});
test("zero data yields zero and not NaN", () => {
  assert.ok(
    Object.values(mapValues({}, "analytics", "chest")).every(
      (v) => v.score === 0,
    ),
  );
  assert.equal(groupFor("UNKNOWN"), null);
});
test("extended mapping includes visible lower-body groups and text-only neck", () => {
  assert.deepEqual(groups["middle back"], ["RHOMBOIDS"]);
  assert.deepEqual(groups.adductors, ["ADDUCTORS"]);
  assert.deepEqual(groups.abductors, ["ABDUCTORS"]);
  assert.deepEqual(groups.neck, []);
  assert.equal(Object.keys(groups).length, 18);
});
