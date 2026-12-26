import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { onRequest } from "./functions/api/[action].js";

function install(server) {
  const sessions = new Map();
  const kv = {
    get(key) {
      const entry = sessions.get(key);
      if (entry?.expires > Date.now()) return entry.value;
      sessions.delete(key);
    },
    put(key, value, { expirationTtl }) {
      for (const id of sessions.keys()) this.get(id);
      sessions.set(key, { value, expires: Date.now() + expirationTtl * 1000 });
    },
    delete(key) {
      sessions.delete(key);
    },
  };
  server.middlewares.use(async (req, res, next) => {
    if (!req.url.startsWith("/api/")) return next();
    const host = req.headers.host;
    if (
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      !["::1", "127.0.0.1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress,
      )
    ) {
      res.writeHead(403);
      return res.end();
    }
    const origin = "http://" + host;
    const url = new URL(req.url, origin);
    if (url.pathname === "/api/login" && req.method === "GET") {
      res.writeHead(303, { Location: "/admin" });
      return res.end();
    }
    try {
      const c = JSON.parse(
        readFileSync(join(homedir(), ".devdesk", "admin.json"), "utf8"),
      );
      const env = {
        SITE_ORIGIN: origin,
        DEV_DESK_SESSIONS: kv,
        ADMIN_USERNAME: c.username,
        ADMIN_EMAIL: c.email,
        localVersion: c.salt,
        async verifyLocal(password) {
          const hash = await promisify(scrypt)(password, c.salt, 64, {
            N: 131072,
            maxmem: 256 * 1024 * 1024,
          });
          return timingSafeEqual(hash, Buffer.from(c.digest, "hex"));
        },
      };
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4096) {
          res.writeHead(413);
          return res.end();
        }
        chunks.push(chunk);
      }
      const request = new Request(url, {
        headers: req.headers,
        method: req.method,
        body: size ? Buffer.concat(chunks) : undefined,
      });
      const response = await onRequest({ request, env });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    } catch {
      res.writeHead(503, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(
        JSON.stringify({
          error: "Run npm run admin:setup in the project folder first.",
        }),
      );
    }
  });
}
export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "devdesk-local-admin",
      configureServer: install,
      configurePreviewServer: install,
    },
  ],
});
