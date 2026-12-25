import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import chromiumPackage from "@sparticuz/chromium";

const server = await preview({ preview: { host: "127.0.0.1", port: 5198 } });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME || (await chromiumPackage.executablePath()),
  args: process.env.CHROME
    ? ["--no-sandbox", "--enable-unsafe-swiftshader"]
    : chromiumPackage.args,
});
fs.mkdirSync("captures", { recursive: true });
const report = [];
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1100, height: 820 },
      hasTouch: mobile,
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:5198");
    await page.waitForFunction(() => window.circuitWorld?.state().ready, null, {
      timeout: 60000,
    });
    assert.equal((await page.evaluate(() => circuitWorld.state())).holes, 830);
    assert.equal(
      (await page.evaluate(() => circuitWorld.state())).connected,
      false,
    );
    assert.equal(await page.locator("button:visible").count(), 0);

    // Power-off wiring must not start a fault. Switching on arms it; off cancels it.
    await page.evaluate(() =>
      circuitWorld.connect(
        circuitWorld.holes.find((h) => h.group.startsWith("rail:")),
      ),
    );
    assert.equal(
      (await page.evaluate(() => circuitWorld.state())).mode,
      "idle",
    );
    await page.keyboard.press("p");
    assert.equal(
      (await page.evaluate(() => circuitWorld.state())).mode,
      "countdown",
    );
    await page.keyboard.press("p");
    assert.equal(
      (await page.evaluate(() => circuitWorld.state())).mode,
      "idle",
    );
    await page.keyboard.press("1");
    await page.keyboard.press("p");

    const target = await page.evaluate(() => {
      const h = circuitWorld.holes.find(
        (h) =>
          h.group === circuitWorld.outputs[0].group &&
          h.id !== circuitWorld.outputs[0].id,
      );
      return circuitWorld.project(h.point);
    });
    assert.ok(target.x > 0 && target.x < (mobile ? 390 : 1100));
    if (mobile) await page.touchscreen.tap(target.x, target.y);
    else await page.mouse.click(target.x, target.y);
    await page.waitForFunction(() => circuitWorld.state().mode === "active");
    await page.evaluate(() => circuitWorld.advance(4500));
    await page.waitForFunction(() => circuitWorld.state().signalReady);
    await page.keyboard.press("Enter");
    assert.equal((await page.evaluate(() => circuitWorld.state())).page, 1);
    assert.equal(
      await page.evaluate(() => circuitWorld.connect(circuitWorld.outputs[0])),
      false,
    );

    // A single lead must support all eight section strips, without retaining old occupancy.
    const routed = await page.evaluate(() => {
      return Array.from({ length: 8 }, (_, i) => {
        circuitWorld.choose(i, false);
        const h = circuitWorld.holes.find(
          (h) =>
            h.group === circuitWorld.outputs[i].group &&
            h.id !== circuitWorld.outputs[i].id,
        );
        return (
          circuitWorld.connect(h) && circuitWorld.state().mode === "active"
        );
      });
    });
    assert.ok(routed.every(Boolean));

    // Changing wrong contacts cannot postpone the fault; correcting one cancels it.
    await page.evaluate(() => {
      circuitWorld.disconnect();
      const rails = circuitWorld.holes.filter((h) =>
        h.group.startsWith("rail:"),
      );
      circuitWorld.connect(rails[0]);
      circuitWorld.advance(1000);
      circuitWorld.connect(rails[1]);
    });
    assert.equal(
      (await page.evaluate(() => circuitWorld.state())).remaining,
      4,
    );
    await page.evaluate(() => {
      const h = circuitWorld.holes.find(
        (h) =>
          h.group === circuitWorld.outputs[7].group &&
          h.id !== circuitWorld.outputs[7].id,
      );
      circuitWorld.connect(h);
      circuitWorld.advance(6000);
    });
    assert.equal(
      (await page.evaluate(() => circuitWorld.state())).mode,
      "active",
    );
    await page.evaluate(() => {
      circuitWorld.disconnect();
      circuitWorld.connect(
        circuitWorld.holes.find((h) => h.group.startsWith("rail:")),
      );
      circuitWorld.advance(5100);
    });
    await page.waitForFunction(() => circuitWorld.state().mode === "exploded");
    await page.evaluate(() => circuitWorld.advance(5100));
    await page.waitForFunction(() => circuitWorld.state().mode === "idle");
    const restored = await page.evaluate(() => circuitWorld.state());
    assert.equal(restored.power, false);
    assert.equal(restored.connected, false);
    assert.equal(restored.selected, 0);

    if (mobile) {
      await page.keyboard.press("1");
      const before = await page.evaluate(() =>
        circuitWorld.camera.position.distanceTo(
          circuitWorld.director.controls.target,
        ),
      );
      const session = await page.context().newCDPSession(page);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: 120, y: 430, id: 1 },
          { x: 260, y: 430, id: 2 },
        ],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: 85, y: 430, id: 1 },
          { x: 295, y: 430, id: 2 },
        ],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      const after = await page.evaluate(() =>
        circuitWorld.camera.position.distanceTo(
          circuitWorld.director.controls.target,
        ),
      );
      assert.ok(after < before, "pinch zoom works over the breadboard");
    }

    await page.keyboard.press("h");
    assert.equal(await page.locator("#reader").evaluate((d) => d.open), true);
    assert.ok((await page.locator("#reader a").count()) > 0);
    assert.equal(
      await page.locator("#reader a").first().getAttribute("rel"),
      "noopener noreferrer",
    );
    await page.locator("#close-reader").click();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    assert.deepEqual(errors, []);
    if (!process.env.CI)
      await page.screenshot({
        path: `captures/${mobile ? "mobile" : "desktop"}-foundation-1.png`,
        timeout: 120000,
      });
    await page.close();
    report.push({
      viewport: mobile ? "390x844 touch" : "1100x820 mouse",
      passed: true,
    });
    console.log(`${mobile ? "mobile" : "desktop"} acceptance cases passed`);
  }

  // Audio unavailability must not break the physical switch or page interaction.
  const silent = await browser.newPage({ reducedMotion: "reduce" });
  const silentErrors = [];
  silent.on("pageerror", (e) => silentErrors.push(e.message));
  await silent.addInitScript(() => {
    window.AudioContext = undefined;
    window.webkitAudioContext = undefined;
  });
  await silent.goto("http://127.0.0.1:5198");
  await silent.waitForFunction(() => window.circuitWorld?.state().ready, null, {
    timeout: 60000,
  });
  await silent.keyboard.press("p");
  assert.equal((await silent.evaluate(() => circuitWorld.state())).power, true);
  assert.deepEqual(silentErrors, []);
  await silent.close();

  const fallback = await browser.newPage();
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl" || type === "webgl2"
        ? null
        : get.call(this, type, ...args);
    };
  });
  await fallback.goto("http://127.0.0.1:5198");
  await fallback.locator("#fallback-reader").click();
  assert.equal(await fallback.locator("#reader").evaluate((d) => d.open), true);
  await fallback.close();
  report.push({
    fallbacks: "unsupported audio and unavailable WebGL",
    passed: true,
  });
  fs.mkdirSync(".env-local", { recursive: true });
  fs.writeFileSync(
    ".env-local/browser-verification.json",
    JSON.stringify(report, null, 2),
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
