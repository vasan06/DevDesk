import test from "node:test";
import assert from "node:assert/strict";
import { FaultMachine } from "../src/machine.js";

test("the countdown is clamped and preserves its deadline across wrong-port changes", () => {
  const fault = new FaultMachine();
  fault.wrong(200);
  assert.equal(fault.remaining(200), 5);
  assert.equal(fault.remaining(2200), 3);
  fault.wrong(4000);
  assert.equal(fault.remaining(5200), 0);
  assert.equal(fault.tick(5200), "explode");
});

test("removing power or the lead before expiry leaves no pending explosion", () => {
  const fault = new FaultMachine();
  fault.wrong(0);
  fault.cancel();
  assert.equal(fault.tick(6000), null);
  assert.equal(fault.mode, "idle");
});

test("a corrected active circuit can begin a fresh fault without inheriting old time", () => {
  const fault = new FaultMachine();
  fault.wrong(0);
  fault.correct();
  assert.equal(fault.mode, "active");
  fault.wrong(4000);
  assert.equal(fault.tick(8999), null);
  assert.equal(fault.tick(9000), "explode");
});

test("another complete cycle starts cleanly after automatic recovery", () => {
  const fault = new FaultMachine();
  fault.wrong(0);
  assert.equal(fault.tick(5000), "explode");
  assert.equal(fault.elapsed(6500), 1.5);
  assert.equal(fault.tick(10000), "reset");
  fault.wrong(12000);
  assert.equal(fault.remaining(12000), 5);
  assert.equal(fault.tick(17000), "explode");
  assert.equal(fault.tick(22000), "reset");
});
