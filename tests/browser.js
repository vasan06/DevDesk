import { chromium } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const server = await preview({
  preview: { host: "127.0.0.1", port: 5191, strictPort: true },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.CPU ? ["--disable-webgl"] : ["--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height] of [
    [1152, 800],
    [390, 844],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
      hasTouch: width < 500,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 180));
    });
    p.setDefaultTimeout(10000);
    await p.goto(process.env.URL || "http://127.0.0.1:5191", {
      waitUntil: "networkidle",
    });
    await p.waitForTimeout(750);
    await p.screenshot({ path: "/tmp/desk" + width + ".png" });
    assert.equal(await p.locator("button:visible").count(), 0);
    const key = (k) => p.keyboard.press(k);
    if (width > 500) {
      await p.mouse.click(156, 220);
      await key("h");
      assert.equal(await p.locator("h2").textContent(), "Ready");
      await key("Escape");
      await key("Escape");
      await p.waitForTimeout(350);
      await p.mouse.move(176, 584);
      await p.mouse.down();
      await p.mouse.move(176, 472, { steps: 4 });
      await p.mouse.up();
    } else {
      await key("p");
      await key("1");
    }
    await p.waitForTimeout(2450);
    await p.screenshot({ path: "/tmp/read" + width + ".png" });
    await key("h");
    assert.equal(await p.locator("h2").textContent(), "KEERTHIVASAN R");
    await p.getByText("Projects", { exact: true }).click();
    assert.equal(await p.locator("h2").textContent(), "MODELORA");
    await p.getByText("Next", { exact: true }).click();
    assert.match(await p.locator("h2").textContent(), /VOICE EMOTION/);
    assert.equal(
      await p.locator("a").getAttribute("rel"),
      "noopener noreferrer",
    );
    await p.getByText("Projects", { exact: true }).click();
    assert.equal(await p.locator("h2").textContent(), "KEERTHIVASAN R");
    await p.getByText("Reset", { exact: true }).click();
    assert.equal(await p.locator("h2").textContent(), "Power off");
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
