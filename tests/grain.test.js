import test from "node:test";
import assert from "node:assert/strict";
import { speckle } from "../src/engine/grain.js";
test("full-size grain mutates only covered pixels and preserves alpha", () => {
  const pixels = new Uint8ClampedArray(3 * 3 * 4).fill(255);
  speckle(pixels, 3, 3, 1, () => 0.99);
  assert.equal(pixels[0], 255);
  assert.ok(pixels[32] < 255);
  assert.equal(pixels[35], 255);
});
