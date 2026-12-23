import { test } from "node:test";
import assert from "node:assert/strict";
import { Panel, level } from "../network.js";
import { categories } from "../data.js";
import { readFileSync } from "node:fs";
test("cold start and disconnected state", () => {
  const p = new Panel();
  assert.equal(p.power, false);
  p.toggle(0);
  assert.deepEqual(p.channels, []);
});
test("each of the sixteen signal sockets routes exactly one category", () => {
  for (let port = 0; port < 16; port++) {
    const p = new Panel();
    p.toggle(0);
    p.plug(port >> 1, port, 0);
    assert.deepEqual(p.channels, [port >> 1]);
    assert.equal(p.fault, "");
  }
});
test("cross connection reports mismatch without blowing fuse", () => {
  const p = new Panel();
  p.toggle(0);
  p.plug(2, 7, 0);
  p.update(9000);
  assert.equal(p.fault, "CHANNEL MISMATCH");
  assert.equal(p.deadline, null);
  assert.deepEqual(p.channels, []);
});
test("occupied sockets reject a second pin atomically", () => {
  const p = new Panel();
  p.plug(0, 1, 0);
  p.plug(1, 3, 0);
  assert.equal(p.plug(1, 1, 0), false);
  assert.deepEqual(p.channels, [0, 1]);
});
test("disconnect restores earlier data source", () => {
  const p = new Panel();
  p.plug(5, 10, 0);
  p.plug(3, 6, 0);
  p.remove(3, 0);
  assert.deepEqual(p.channels, [5]);
});
test("recover before deadline", () => {
  const p = new Panel();
  p.toggle(0);
  p.plug(4, 16, 100);
  p.remove(4, 4099);
  p.update(5000);
  assert.equal(p.power, true);
  assert.equal(p.fault, "");
});
test("overload powers down and latches until reset", () => {
  const p = new Panel();
  p.toggle(0);
  p.plug(4, 16, 100);
  p.update(4100);
  p.toggle(5200);
  assert.equal(p.power, false);
  assert.equal(p.tripped, true);
  p.reset();
  p.toggle(5500);
  assert.equal(p.power, true);
  assert.equal(p.plugs.size, 0);
});
test("reject malformed channel and port identifiers", () => {
  const p = new Panel();
  for (const x of [-1, Infinity, NaN, null, "2", 1.1, 88]) {
    assert.equal(p.plug(x, 0, 0), false);
    assert.equal(p.plug(1, x, 0), false);
  }
});
test("MQ demonstration thresholds", () =>
  assert.deepEqual([249, 250, 499, 500].map(level), [
    "LOW",
    "MODERATE",
    "MODERATE",
    "HIGH",
  ]));
test("every portfolio page has data and external links are allowlisted", () => {
  assert.equal(categories.length, 8);
  for (const c of categories) {
    assert.ok(c.pages.length);
    for (const p of c.pages) {
      assert.ok(p.heading && p.lines.length);
      for (const link of [p.link, ...(p.links || []).map((x) => x[1])].filter(
        Boolean,
      ))
        assert.ok(
          ["https://github.com", "https://linkedin.com"].includes(
            new URL(link).origin,
          ),
        );
    }
  }
});
test("no microphone or camera capture, public dataset excludes phone/email", () => {
  assert.doesNotMatch(readFileSync("sound.js", "utf8"), /getUserMedia/);
  assert.doesNotMatch(JSON.stringify(categories), /@|\d{10}/);
});
test("late unplug cannot evade a trip when frame callbacks pause", () => {
  const p = new Panel();
  p.toggle(0);
  p.plug(3, 16, 50);
  p.remove(3, 4051);
  assert.equal(p.tripped, true);
});
test("all eight simultaneous channels retain their insertion order across power cycles", () => {
  const p = new Panel();
  for (let i = 7; i >= 0; i--) p.plug(i, 2 * i + 1, 0);
  p.toggle(10);
  p.toggle(20);
  p.toggle(30);
  assert.deepEqual(p.channels, [7, 6, 5, 4, 3, 2, 1, 0]);
  assert.equal(p.fault, "");
});
test("shipping model has a valid binary glTF header and declared length", () => {
  const b = readFileSync("public/mq3.glb");
  assert.equal(b.toString("ascii", 0, 4), "glTF");
  assert.equal(b.readUInt32LE(4), 2);
  assert.equal(b.readUInt32LE(8), b.length);
});
test("no inline script execution or outbound connections in app policy", () => {
  const html = readFileSync("index.html", "utf8");
  assert.match(html, /script-src 'self';/);
  assert.match(html, /connect-src 'self';/);
  assert.match(html, /object-src 'none';/);
});
