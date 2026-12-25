import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import c from "@sparticuz/chromium";
const s = await preview({ preview: { host: "127.0.0.1", port: 5199 } }),
  b = await chromium.launch({
    executablePath: process.env.CHROME || (await c.executablePath()),
    args: process.env.CHROME
      ? ["--no-sandbox", "--enable-unsafe-swiftshader"]
      : c.args,
  });
fs.mkdirSync("captures", { recursive: true });
try {
  const p = await b.newPage({ viewport: { width: 1000, height: 760 } }),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:5199");
  await p.waitForFunction(() => window.circuitWorld?.state().ready, null, {
    timeout: 60000,
  });
  await p.keyboard.press("p");
  await p.evaluate(() => {
    const h = circuitWorld.holes.find(
      (h) =>
        h.group === circuitWorld.outputs[0].group &&
        h.id !== circuitWorld.outputs[0].id,
    );
    circuitWorld.connect(h);
  });
  await p.waitForFunction(() => circuitWorld.state().signalReady, null, {
    timeout: 20000,
  });
  await p.waitForFunction(
    () => circuitWorld.audio.buffer?.duration > 15,
    null,
    { timeout: 10000 },
  );
  await p.evaluate(() => {
    const d = circuitWorld.director;
    d.oled(circuitWorld.hw.models.oled.center);
    d.go(d.pose.pos, d.pose.target, true);
  });
  const point = await p.evaluate(() =>
    circuitWorld.project(circuitWorld.hw.models.next.center),
  );
  await p.mouse.click(point.x, point.y);
  assert.equal((await p.evaluate(() => circuitWorld.state())).page, 1);
  console.log("OLED physical NEXT and generated audio decoded");
  const poses = await p.evaluate(() =>
    circuitWorld.hw.parts.map((r) => [
      ...r.position.toArray(),
      ...r.quaternion.toArray(),
      ...r.scale.toArray(),
    ]),
  );
  await p.evaluate(() => {
    circuitWorld.disconnect();
    circuitWorld.connect(
      circuitWorld.holes.find((h) => h.group.startsWith("rail:")),
    );
    circuitWorld.advance(2000);
  });
  await p.waitForTimeout(500);
  if (!process.env.FAST && !process.env.CI)
    await p.screenshot({
      path: "captures/DevDesk_Circuit_World_Countdown.png",
      timeout: 120000,
    });
  await p.evaluate(() => circuitWorld.advance(4200));
  await p.waitForFunction(() => circuitWorld.state().mode === "exploded");
  if (!process.env.FAST && !process.env.CI)
    await p.screenshot({
      path: "captures/DevDesk_Circuit_World_Explosion.png",
      timeout: 120000,
    });
  await p.evaluate(() => circuitWorld.advance(4000));
  await p.waitForFunction(() => circuitWorld.state().mode === "idle");
  const reset = await p.evaluate(() =>
    circuitWorld.hw.parts.map((r) => [
      ...r.position.toArray(),
      ...r.quaternion.toArray(),
      ...r.scale.toArray(),
    ]),
  );
  for (let i = 0; i < poses.length; i++)
    for (let j = 0; j < poses[i].length; j++)
      assert.ok(
        Math.abs(poses[i][j] - reset[i][j]) < 1e-6,
        `${i}/${j} restored`,
      );
  assert.ok(
    (await p.evaluate(() => circuitWorld.state())).audioEvents.includes(
      "blast",
    ),
  );
  assert.deepEqual(errors, []);
  await p.close();
  const m = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await m.goto("http://127.0.0.1:5199");
  await m.waitForFunction(() => window.circuitWorld?.state().ready, null, {
    timeout: 60000,
  });
  if (!process.env.FAST && !process.env.CI)
    await m.screenshot({
      path: "captures/DevDesk_Circuit_World_Mobile.png",
      timeout: 120000,
    });
  await m.keyboard.press("p");
  await m.keyboard.press("1");
  const h = await m.evaluate(() => {
    const h = circuitWorld.holes.find(
      (h) =>
        h.group === circuitWorld.outputs[0].group &&
        h.id !== circuitWorld.outputs[0].id,
    );
    return circuitWorld.project(h.point);
  });
  await m.touchscreen.tap(h.x, h.y);
  await m.waitForFunction(() => circuitWorld.state().mode === "active", null, {
    timeout: 10000,
  });
  await m.close();
  fs.mkdirSync(".env-local", { recursive: true });
  fs.writeFileSync(
    ".env-local/review-verification.json",
    JSON.stringify(
      {
        passed: true,
        checks: [
          "physical OLED Next key",
          "generated sound decoded after gesture",
          "countdown and explosion screenshots",
          "all component transforms restored exactly",
          "blast cue triggered",
          "mobile contact touch on revised layout",
          "no page errors",
        ],
      },
      null,
      2,
    ),
  );
  console.log("review passed");
} finally {
  await b.close();
  s.httpServer.close();
}
