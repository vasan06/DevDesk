import { chromium } from "playwright";
import c from "@sparticuz/chromium";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scryptSync, randomUUID } from "node:crypto";
const home = mkdtempSync(join(tmpdir(), "dd-login-"));
process.env.HOME = home;
process.env.USERPROFILE = home;
const salt = randomUUID(),
  password = randomUUID();
mkdirSync(join(home, ".devdesk"));
writeFileSync(
  join(home, ".devdesk", "admin.json"),
  JSON.stringify({
    username: "owner",
    email: "test@example.org",
    salt,
    digest: scryptSync(password, salt, 64, {
      N: 131072,
      maxmem: 256 * 1024 * 1024,
    }).toString("hex"),
  }),
);
const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    executablePath: await c.executablePath(),
    args: [
      ...c.args.filter((a) => a !== "--disable-web-security"),
      "--disable-webgl",
    ],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => console.log(e.message));
  const url = "http://127.0.0.1:" + server.httpServer.address().port;
  await page.goto(url + "/api/login", { timeout: 60000 });
  await page.getByLabel("Username or email").fill("test@example.org");
  await page.getByLabel("Password").fill("bad");
  await page.getByText("Sign in", { exact: true }).click();
  await page.getByRole("alert").waitFor();
  assert.match(await page.getByRole("alert").textContent(), /Incorrect/);
  await page.getByLabel("Password").fill(password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "commit" }),
    page.getByText("Sign in", { exact: true }).click(),
  ]);
  assert.equal(
    (await (await page.request.get(url + "/api/session")).json()).owner,
    true,
  );
  assert.equal(
    (
      await page.request.post(url + "/api/logout", {
        headers: { origin: url },
        data: {},
      })
    ).status(),
    200,
  );
  assert.equal(
    (await (await page.request.get(url + "/api/session")).json()).owner,
    false,
  );
  console.log("Local browser login, redirect and logout passed");
} finally {
  await browser?.close();
  await server.close();
  rmSync(home, { recursive: true, force: true });
}
