import {canPlace,availableSignals,defaultLayout} from '../../shared/placement.js'
const repo = "/repos/vasan06/DevDesk",
  gh = "https://api.github.com";
const stateCookie = "__Host-dd-oauth",
  sessionCookie = "__Host-dd-session";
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
const redirect = (location, ...cookies) => {
  const out = new Headers({ ...headers, location });
  for (const c of cookies) out.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers: out });
};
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
    keys(doc, ["categories", "layout", "portrait"]) &&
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
      ["flame", "smoke", "sound", "ultrasonic", "buzzer"].includes(m.kind) &&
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
  check(doc.layout.length<=8 && defaultLayout().every(core=>doc.layout.some(item=>item.id===core.id&&item.kind===core.kind)),'Required modules missing')
  for(const item of doc.layout){
   check((item.id===item.kind||item.id.startsWith(item.kind+'-'))&&canPlace(doc.layout,item.id),'Module has no clearance')
   check(availableSignals(doc.layout,item.id).includes(item.signal),'Signal is reserved or already in use')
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
async function publish(req, git) {
  check(
    req.headers.get("content-type")?.split(";")[0] === "application/json",
    "JSON required",
    415,
  );
  const limit = 10 * 1024 * 1024;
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
    check(
      env.SITE_ORIGIN &&
        kv &&
        env.GITHUB_CLIENT_ID &&
        env.GITHUB_CLIENT_SECRET &&
        env.DEV_DESK_TOKEN,
      "Admin is not configured",
      503,
    );
    check(
      u.protocol === "https:" && u.origin === env.SITE_ORIGIN,
      "Unknown origin",
      403,
    );
    if (req.method === "POST")
      check(req.headers.get("origin") === u.origin, "Invalid origin", 403);
    const get = (k) =>
      (req.headers.get("cookie") || "")
        .split(/;\s*/)
        .find((c) => c.startsWith(k + "="))
        ?.slice(k.length + 1) || "";
    const client_id = env.GITHUB_CLIENT_ID,
      redirect_uri = u.origin + "/api/callback";
    const git = (path, body) =>
      call(gh + repo + path, env.DEV_DESK_TOKEN, body);
    if (route === "GET /api/login") {
      const state = random(),
        verifier = random();
      const code_challenge = btoa(
        String.fromCharCode(...(await hash(encoder.encode(verifier)))),
      )
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "");
      const query = new URLSearchParams({
        client_id,
        redirect_uri,
        state,
        code_challenge,
        code_challenge_method: "S256",
        scope: "read:user",
      });
      return redirect(
        "https://github.com/login/oauth/authorize?" + query,
        cookie(stateCookie, state + "." + verifier, 600),
      );
    }
    if (route === "GET /api/callback") {
      const [state, code_verifier] = get(stateCookie).split("."),
        code = u.searchParams.get("code");
      check(
        code && state && code_verifier && state === u.searchParams.get("state"),
        "Sign-in expired. Try again.",
        403,
      );
      const grant = await call(
        "https://github.com/login/oauth/access_token",
        null,
        {
          client_id,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri,
          code_verifier,
        },
      );
      check(grant.access_token, "GitHub sign-in failed", 403);
      const user = await call(gh + "/user", grant.access_token);
      check(
        user.login?.toLowerCase() === "vasan06" &&
          user.id &&
          user.id === (await git("")).owner.id,
        "Owner only",
        403,
      );
      const sid = random();
      await kv.put("session:" + sid, "vasan06", { expirationTtl: 3600 });
      return redirect(
        u.origin + "/admin",
        cookie(sessionCookie, sid, 3600),
        cookie(stateCookie, "", 0),
      );
    }
    const sid = get(sessionCookie);
    const owner =
      /^[a-f0-9]{64}$/.test(sid) &&
      (await kv.get("session:" + sid)) === "vasan06";
    if (route === "GET /api/session")
      return json({
        owner,
        sha: owner ? (await git("/commits/main")).sha : "",
      });
    if (route === "POST /api/logout") {
      if (owner) await kv.delete("session:" + sid);
      const response = json({ owner: false });
      response.headers.append("set-cookie", cookie(sessionCookie, "", 0));
      return response;
    }
    if (route === "POST /api/publish") {
      check(owner, "Sign in as owner", 403);
      return await publish(req, git);
    }
    return json({ error: "Unknown endpoint" }, 404);
  } catch (e) {
    return e instanceof Failure
      ? json({ error: e.message }, e.status)
      : json({ error: "Server request failed" }, 502);
  }
}
