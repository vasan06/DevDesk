import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const holes = JSON.parse(
  fs.readFileSync(new URL("../src/contact-map.json", import.meta.url)),
);
test("all 830 supplied breadboard contacts have unique IDs and usable positions", () => {
  assert.equal(holes.length, 830);
  assert.equal(new Set(holes.map((h) => h.id)).size, 830);
  for (const h of holes)
    assert.ok(
      Number.isFinite(h.x) && Number.isFinite(h.y) && Number.isFinite(h.z),
    );
});
test("section strips have five shared contacts and rails remain separate groups", () => {
  const groups = new Map();
  for (const h of holes) {
    if (!groups.has(h.group)) groups.set(h.group, []);
    groups.get(h.group).push(h);
  }
  for (const [key, list] of groups)
    if (key.startsWith("column:")) assert.equal(list.length, 5);
  assert.equal(
    [...groups.keys()].filter((k) => k.startsWith("rail:")).length,
    8,
  );
});
