import {partNames} from "../../shared/catalog.js";
import {
  canPlace,
  availableSignals,
  defaultLayout,
} from "../../shared/placement.js";
const repo = "/repos/vasan06/DevDesk",
  gh = "https://api.github.com";
const sessionCookie = "__Host-dd-session";
const encoder = new TextEncoder();
const random = () =>
  crypto.randomUUID().replaceAll("-", "") +
  crypto.randomUUID().replaceAll("-", "");
const hash = async (bytes) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
const hex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const json = (data, status = 200) => Response.json(data, { status, headers });
const cookie = (key, value, ttl) =>
  key +
  "=" +
  value +
  "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
  ttl;
class Failure extends Error {
  constructor(status, msg) {
    super(msg);
    this.status = status;
  }
}
function check(ok, msg = "Invalid document", status = 400) {
  if (!ok) throw new Failure(status, msg);
}

async function call(url, token, body) {
  const h = { "User-Agent": "DevDesk-Workbench", Accept: "application/json" };
  if (token) h.Authorization = "Bearer " + token;
  if (body) h["Content-Type"] = "application/json";
  const res = await fetch(url, {
    headers: h,
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
  });
  check(res.ok, "GitHub request failed (" + res.status + ")", 502);
  return res.json();
}
const media = /^([a-f0-9]{12,64})\.(png|jpe?g|webp|gif|avif|pdf)$/;
const keys = (o, list) =>
  o &&
  typeof o === "object" &&
  !Array.isArray(o) &&
  Object.keys(o).every((k) => list.includes(k));
const text = (s, max = 240) =>
  typeof s === "string" && s.length <= max && !/[\x00-\x1f\x7f]/.test(s);
const array = (a, max) => Array.isArray(a) && a.length <= max;
function validate(doc) {
  const used = new Set();
  function link(s) {
    if (!text(s, 2048) || /[\\\s]/.test(s)) return false;
    if (s.startsWith("/media/") && media.test(s.slice(7))) {
      used.add(s.slice(7));
      return true;
    }
    if (/^https:\/\//i.test(s) && URL.canParse(s)) {
      const u = new URL(s);
      return !u.username && !u.password;
    }
    return /^mailto:[^?@]+@[^?@]+$/i.test(s) || /^tel:\+?[\d()-]+$/i.test(s);
  }
  check(
    keys(doc, ["categories", "layout", "portrait", "profilePhoto"]) &&
      array(doc.categories, 8) &&
      doc.categories.length === 8 &&
      array(doc.layout, 64),
  );
  check(
    doc.portrait === undefined ||
      (typeof doc.portrait === "string" &&
        doc.portrait.length <= 100000 &&
        /^[\x20-\x7e\r\n]*$/.test(doc.portrait)),
    "Invalid ASCII portrait",
  );
  check(doc.profilePhoto === undefined || (typeof doc.profilePhoto === "string" && /^\/media\/[a-f0-9]{12,64}\.(png|jpe?g|webp)$/.test(doc.profilePhoto) && link(doc.profilePhoto)), "Invalid profile photo");
  for (const c of doc.categories) {
    check(
      keys(c, ["label", "code", "color", "pages"]) &&
        text(c.label, 64) &&
        text(c.code, 64) &&
        typeof c.color === "string" &&
        /^#[a-f0-9]{6}$/i.test(c.color) &&
        array(c.pages, 32) &&
        c.pages.length,
      "Invalid category",
    );
    for (const p of c.pages) {
      check(
        keys(p, ["heading", "sub", "lines", "link", "links"]) &&
          text(p.heading) &&
          text(p.sub) &&
          array(p.lines, 24) &&
          p.lines.every((s) => text(s)),
        "Invalid page",
      );
      check(p.link === undefined || link(p.link), "Invalid page link");
      check(
        p.links === undefined ||
          (array(p.links, 16) &&
            p.links.every((a) => array(a, 2) && text(a[0]) && link(a[1]))),
        "Invalid links",
      );
    }
  }
  const ids = new Set();
  for (const m of doc.layout) {
    check(
      keys(m, ["id", "kind", "x", "z", "angle", "section", "signal"]) &&
        typeof m.id === "string" &&
        /^[a-zA-Z0-9_-]{1,64}$/.test(m.id) &&
        !(m.id in Object.prototype) &&
        !ids.has(m.id),
      "Invalid component ID",
    );
    ids.add(m.id);
    check(
      typeof m.kind === "string" && Object.hasOwn(partNames,m.kind) &&
        [m.x, m.z].every((n) => Number.isFinite(n) && Math.abs(n) <= 50) &&
        Number.isFinite(m.angle) &&
        Math.abs(m.angle) <= 360,
      "Invalid placement",
    );
    check(
      Number.isInteger(m.section) &&
        m.section >= 0 &&
        m.section <= 7 &&
        (m.signal === undefined ||
          (Number.isInteger(m.signal) && m.signal >= 2 && m.signal <= 13)),
      "Invalid component mapping",
    );
  }
  check(
    doc.layout.length <= 8 &&
      defaultLayout().every((core) =>
        doc.layout.some(
          (item) => item.id === core.id && item.kind === core.kind,
        ),
      ),
    "Required modules missing",
  );
  for (const item of doc.layout) {
    check(
      (item.id === item.kind || item.id.startsWith(item.kind + "-")) &&
        canPlace(doc.layout, item.id),
      "Module has no clearance",
    );
    check(
      availableSignals(doc.layout, item.id).includes(item.signal),
      "Signal is reserved or already in use",
    );
  }
  return used;
}
async function validateFiles(files, used) {
  check(array(files, 10), "Too many uploads");
  let total = 0;
  for (const f of files) {
    check(
      keys(f, ["name", "data"]) &&
        typeof f.name === "string" &&
        media.test(f.name) &&
        used.delete(f.name) &&
        typeof f.data === "string",
      "Invalid or unlinked file",
    );
    check(f.data.length <= 4194304, "File exceeds 3 MiB", 413);
    let raw;
    try {
      raw = atob(f.data);
    } catch {
      throw new Failure(400, "Invalid base64");
    }
    total += raw.length;
    check(total <= 6291456, "Uploads exceed 6 MiB", 413);
    const [, prefix, ext] = media.exec(f.name);
    const signatures = {
      png: "\x89PNG\r\n\x1a\n",
      jpg: "\xff\xd8\xff",
      jpeg: "\xff\xd8\xff",
      gif: "GIF8",
      pdf: "%PDF-",
    };
    check(
      ext === "webp"
        ? raw.startsWith("RIFF") && raw.slice(8, 12) === "WEBP"
        : ext === "avif"
          ? /^ftypavi[fs]/.test(raw.slice(4, 12))
          : raw.startsWith(signatures[ext]),
      "Incorrect file type",
    );
    check(
      hex(await hash(Uint8Array.from(raw, (c) => c.charCodeAt(0)))).startsWith(
        prefix,
      ),
      "File hash mismatch",
    );
  }
}
async function publish(req, git, limit = 10 * 1024 * 1024) {
  check(
    req.headers.get("content-type")?.split(";")[0] === "application/json",
    "JSON required",
    415,
  );
  check(
    Number(req.headers.get("content-length")) <= limit,
    "Request too large",
    413,
  );
  const reader = req.body?.getReader();
  check(reader, "Missing request body");
  const decoder = new TextDecoder();
  let bytes = 0,
    raw = "";
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    bytes += part.value.length;
    check(bytes <= limit, "Request too large", 413);
    raw += decoder.decode(part.value, { stream: true });
  }
  let payload;
  try {
    payload = JSON.parse(raw + decoder.decode());
  } catch {
    throw new Failure(400, "Malformed JSON");
  }
  check(keys(payload, ["baseSha", "document", "files"]));
  const { baseSha, document, files } = payload;
  check(
    typeof baseSha === "string" && /^[a-f0-9]{40}$/.test(baseSha),
    "Invalid main revision",
  );
  await validateFiles(files, validate(document));
  const main = await git("/commits/main");
  check(
    main.sha === baseSha,
    "Main changed. Refresh and review your draft.",
    409,
  );
  const tree = [
    {
      path: "public/workbench.json",
      mode: "100644",
      type: "blob",
      content: JSON.stringify(document, null, 2) + "\n",
    },
  ];
  for (const { name, data } of files) {
    const { sha } = await git("/git/blobs", {
      content: data,
      encoding: "base64",
    });
    tree.push({
      path: "public/media/" + name,
      mode: "100644",
      type: "blob",
      sha,
    });
  }
  const base = main.commit.tree.sha;
  const next = await git("/git/trees", { base_tree: base, tree });
  check(next.sha !== base, "No changes to publish", 409);
  const commit = await git("/git/commits", {
    message: "Update DevDesk workbench",
    tree: next.sha,
    parents: [baseSha],
  });
  const head = "workbench/" + crypto.randomUUID();
  await git("/git/refs", { ref: "refs/heads/" + head, sha: commit.sha });
  const pr = await git("/pulls", {
    title: "Update DevDesk workbench",
    head,
    base: "main",
    body: "Review portfolio and workbench changes before merging.",
  });
  return json({ url: pr.html_url });
}
export async function onRequest({ request: req, env }) {
  try {
    const u = new URL(req.url),
      route = req.method + " " + u.pathname;
    const kv = env.DEV_DESK_SESSIONS;
    const local = typeof env.verifyLocal === "function";
    const aliases = [env.ADMIN_USERNAME, env.ADMIN_EMAIL]
      .map((v) => v?.trim().toLowerCase())
      .filter(Boolean);
    check(
      u.origin === env.SITE_ORIGIN && (local || u.protocol === "https:"),
      "Unknown origin",
      403,
    );
    if (route === "GET /api/login")
      return Response.redirect(u.origin + "/admin", 303);
    check(
      kv && aliases.length && (local || env.ADMIN_PASSWORD?.length >= 12),
      "Admin setup required",
      503,
    );
    const name = local ? "dd-local" : sessionCookie;
    const sessionHeader = (value, ttl) =>
      local
        ? name +
          "=" +
          value +
          "; Path=/api; HttpOnly; SameSite=Strict; Max-Age=" +
          ttl
        : cookie(name, value, ttl).replace(
            "SameSite=Lax",
            env.sessionCodec ? "SameSite=Strict" : "SameSite=Lax",
          );
    const canPublish = !!env.DEV_DESK_TOKEN;
    const sessionKey = async (sid) => {
      const revision = local ? env.localVersion : env.ADMIN_PASSWORD;
      return (
        "session:" +
        hex(
          await hash(encoder.encode(JSON.stringify([sid, aliases, revision]))),
        )
      );
    };
    if (req.method === "POST")
      check(req.headers.get("origin") === u.origin, "Invalid origin", 403);
    const get = (k) =>
      (req.headers.get("cookie") || "")
        .split(/;\s*/)
        .find((c) => c.startsWith(k + "="))
        ?.slice(k.length + 1) || "";
    const git = (path, body) =>
      call(gh + repo + path, env.DEV_DESK_TOKEN, body);
    if (route === "POST /api/login") {
      check(
        req.headers.get("content-type")?.split(";")[0] === "application/json",
        "JSON required",
        415,
      );
      const key =
        "attempts:" +
        (local
          ? "dev"
          : env.clientIP || req.headers.get("cf-connecting-ip") || "unknown");
      const count =
        typeof kv.take === "function" ? 0 : Number((await kv.get(key)) || 0);
      check(
        typeof kv.take === "function" ? kv.take(key) : count < 5,
        "Too many attempts. Try again in five minutes.",
        429,
      );
      const raw = await req.text();
      check(raw.length <= 4096, "Request too large", 413);
      let input;
      try {
        input = JSON.parse(raw);
      } catch {
        return json({ error: "Invalid request" }, 400);
      }
      const user =
        typeof input?.identifier === "string"
          ? input.identifier.trim().toLowerCase()
          : "";
      const password =
        typeof input?.password === "string" ? input.password : "";
      const valid = local
        ? await env.verifyLocal(password)
        : await verifySecret(env.ADMIN_PASSWORD, password);
      if (!valid || !aliases.includes(user)) {
        if (typeof kv.take !== "function")
          await kv.put(key, String(count + 1), { expirationTtl: 300 });
        return json({ error: "Incorrect username, email or password." }, 401);
      }
      await kv.delete(key);
      const sid = env.sessionCodec ? env.sessionCodec.issue() : random();
      const ttl = env.sessionTtl || 3600;
      if (!env.sessionCodec)
        await kv.put(await sessionKey(sid), "active", { expirationTtl: ttl });
      const response = json({ owner: true });
      response.headers.set("set-cookie", sessionHeader(sid, ttl));
      return response;
    }
    const sid = get(name);
    const owner = env.sessionCodec
      ? env.sessionCodec.verify(sid)
      : /^[a-f0-9]{64}$/.test(sid) &&
        (await kv.get(await sessionKey(sid))) === "active";
    if (route === "GET /api/session") {
      if (!owner) return json({ owner: false, sha: "" });
      let sha = "";
      if (canPublish)
        try {
          sha = (await git("/commits/main")).sha;
        } catch {}
      return json({ owner: true, sha: sha || "", canPublish: !!sha });
    }
    if (route === "POST /api/logout") {
      if (owner && !env.sessionCodec) await kv.delete(await sessionKey(sid));
      const response = json({ owner: false });
      response.headers.append("set-cookie", sessionHeader("", 0));
      return response;
    }
    if (route === "POST /api/publish") {
      check(owner, "Sign in as owner", 403);
      check(canPublish, "Publishing is not configured", 503);
      return await publish(req, git, env.publishLimit);
    }
    return json({ error: "Unknown endpoint" }, 404);
  } catch (e) {
    return e instanceof Failure
      ? json({ error: e.message }, e.status)
      : json({ error: "Server request failed" }, 502);
  }
}

async function verifySecret(expected, supplied) {
  const key = await crypto.subtle.generateKey(
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(expected),
  );
  return crypto.subtle.verify("HMAC", key, signature, encoder.encode(supplied));
}
