import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Wire } from "../src/components/wire.js";
test("wire preserves vertex resolution and updates bounds when moved", () => {
  const scene = new T.Scene(),
    w = new Wire(
      scene,
      0,
      0xff0000,
      "wire",
      new T.Vector3(),
      new T.Vector3(4, 0, 0),
      7,
    );
  for (let i = 0; i < 80; i++) w.step([]);
  w.draw();
  const { count } = w.geo.attributes.position;
  assert.equal(count, 28 * 8);
  assert.equal(w.geo.attributes.position.usage, T.DynamicDrawUsage);
  assert.ok(w.geo.boundingSphere.radius > 0);
  w.end.set(6, 0, 1);
  for (let i = 0; i < 15; i++) w.step([]);
  w.draw();
  const pos = w.geo.attributes.position;
  for (let i = 0; i < count; i++)
    assert.ok(
      w.geo.boundingSphere.center.distanceTo(
        new T.Vector3().fromBufferAttribute(pos, i),
      ) <=
        w.geo.boundingSphere.radius + 1e-5,
    );
  assert.ok(w.plug.position.equals(w.end));
});
