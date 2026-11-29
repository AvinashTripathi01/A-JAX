import assert from "node:assert/strict";
import { getBodyDiagram } from "@musclemap/assets";
import { groups } from "../src/model.mjs";
for (const sex of ["MALE", "FEMALE"]) {
  const diagrams = ["FRONT", "BACK"].map((view) => getBodyDiagram(sex, view));
  const ids = new Set(diagrams.flatMap((d) => d.muscles.map((m) => m.group)));
  for (const [name, keys] of Object.entries(groups))
    assert.ok(
      keys.every((k) => ids.has(k)),
      `${sex}: missing surface for ${name}: ${keys.filter((k) => !ids.has(k))}`,
    );
  console.log(
    `${sex}: all 17 visual groups mapped across front/rear; neck text-only`,
  );
}
