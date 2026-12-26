import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { randomBytes, scryptSync } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync, writeFileSync, renameSync } from "node:fs";

const dir = join(homedir(), ".devdesk");
let hidden = false;
const output = new Writable({
  write(data, _, done) {
    if (!hidden) process.stdout.write(data);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: true });
try {
  const username = (await rl.question("Username: ")).trim();
  const email = (await rl.question("Email (optional): ")).trim();
  if (!username || (email && !email.includes("@")))
    throw Error("Enter a username and a valid optional email.");
  process.stdout.write("Password (12+ characters, hidden): ");
  hidden = true;
  const password = await rl.question("");
  process.stdout.write("\nRepeat password: ");
  const repeat = await rl.question("");
  process.stdout.write("\n");
  if (password.length < 12 || password.length > 256 || password !== repeat)
    throw Error("Use matching passwords of 12–256 characters.");
  const salt = randomBytes(16).toString("hex");
  const digest = scryptSync(password, salt, 64, {
    N: 131072,
    maxmem: 256 * 1024 * 1024,
  }).toString("hex");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = join(dir, salt + ".tmp");
  writeFileSync(tmp, JSON.stringify({ username, email, salt, digest }), {
    mode: 0o600,
    flag: "wx",
  });
  renameSync(tmp, join(dir, "admin.json"));
  console.log("Admin saved. Start or restart npm run dev, then open /admin.");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  rl.close();
}
