import { test } from "node:test";
import assert from "node:assert/strict";
import { FaultMachine } from "../src/machine.js";
test("wrong connection gives exactly five seconds before explosion and five seconds before recovery", () => {
  const m = new FaultMachine();
  m.wrong(1000);
  assert.equal(m.remaining(1000), 5);
  assert.equal(m.tick(5999), null);
  assert.equal(m.mode, "countdown");
  assert.equal(m.tick(6000), "explode");
  assert.equal(m.mode, "exploded");
  assert.equal(m.tick(10999), null);
  assert.equal(m.tick(11000), "reset");
  assert.equal(m.mode, "idle");
});
test("correcting or disconnecting cancels a fault before the deadline", () => {
  const m = new FaultMachine();
  m.wrong(0);
  m.correct();
  assert.equal(m.tick(6000), null);
  m.cancel();
  m.wrong(7000);
  m.cancel();
  assert.equal(m.tick(13000), null);
});
test("repeated wrong contact does not extend the countdown; explosion cannot be cancelled", () => {
  const m = new FaultMachine();
  m.wrong(0);
  assert.equal(m.wrong(3000), false);
  assert.equal(m.tick(5000), "explode");
  m.correct();
  m.cancel();
  assert.equal(m.mode, "exploded");
});
