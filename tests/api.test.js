import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[action].js";
import { categories } from "../src/data.js";
import { defaultLayout } from "../src/engine/layout.js";
import { createHash } from "node:crypto";

const origin = "https://test.example",
  sha = "a".repeat(40),
  sid = "f".repeat(64);
const project = () => ({
  baseSha: sha,
  document: {
    categories: structuredClone(categories),
    layout: defaultLayout(),
  },
  files: [],
});
function setup(t) {
  const store = new Map([["session:" + sid, "vasan06"]]);
  const env = {
    SITE_ORIGIN: origin,
    DEV_DESK_SESSIONS: {
      get: (k) => store.get(k),
      put: (k, v) => store.set(k, v),
      delete: (k) => store.delete(k),
    },
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    DEV_DESK_TOKEN: "server-only",
  };
  const calls = [];
  t.mock.method(globalThis, "fetch", (url, opts) => {
    const path = new URL(url).pathname.replace("/repos/vasan06/DevDesk", "");
    calls.push({ path, body: opts.body && JSON.parse(opts.body) });
    return Response.json(
      {
        "/login/oauth/access_token": { access_token: "private" },
        "/user": { login: "vasan06", id: 10 },
        "": { owner: { id: 10 } },
        "/commits/main": { sha, commit: { tree: { sha: "base" } } },
        "/pulls": { html_url: "https://github.com/vasan06/DevDesk/pull/12" },
      }[path] ?? { sha: "next" },
    );
  });
  function api(path, body, headers = {}) {
    const request = new Request(origin + "/api/" + path, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        "Content-Type": "application/json",
        cookie: "__Host-dd-session=" + sid,
        origin,
        ...headers,
      },
    });
    return onRequest({ request, env });
  }
  return { api, calls, env };
}
test("OAuth state and PKCE, no token in browser, logout invalidates session", async (t) => {
  const { api, calls } = setup(t);
  const r = await api("login"),
    url = new URL(r.headers.get("location")),
    cookie = r.headers.get("set-cookie").split(";")[0];
  assert.ok(url.searchParams.get("code_challenge"));
  assert.match(r.headers.get("set-cookie"), /Secure; HttpOnly; SameSite=Lax/);
  assert.equal(
    (await api("callback?code=x&state=bad", null, { cookie })).status,
    403,
  );
  assert.equal(calls.length, 0);
  const response = await api(
    "callback?code=x&state=" + url.searchParams.get("state"),
    null,
    { cookie },
  );
  assert.equal(response.headers.get("location"), origin + "/admin");
  const header = { cookie: response.headers.getSetCookie()[0].split(";")[0] };
  assert.doesNotMatch(header.cookie, /private|server-only/);
  assert.deepEqual(await (await api("session", null, header)).json(), {
    owner: true,
    sha,
  });
  assert.equal((await api("logout", {}, header)).status, 200);
  assert.equal((await api("publish", project(), header)).status, 403);
});
test("Reject cross-site, unauthenticated and stale publishes before mutation", async (t) => {
  const { api, calls } = setup(t);
  for (const h of [{ origin: "https://other.test" }, { cookie: "" }])
    assert.equal((await api("publish", project(), h)).status, 403);
  assert.equal(
    (await api("publish", { ...project(), baseSha: "0".repeat(40) })).status,
    409,
  );
  assert.deepEqual(
    calls.map((c) => c.path),
    ["/commits/main"],
  );
});
test("Unsafe links, invalid layout, malformed portraits and path traversal are rejected", async (t) => {
  const { api, calls } = setup(t);
  for (const edit of [
    (p) => (p.document.categories[0].pages[0].link = "javascript:alert(1)"),
    (p) => (p.document.layout[0].signal = 14),
    (p) => (p.document.layout[0].id = "__proto__"),
    (p) => (p.document.portrait = "😸"),
    (p) => p.files.push({ name: "../app.js", data: "AA==" }),
  ]) {
    const p = project();
    edit(p);
    assert.equal((await api("publish", p)).status, 400);
  }
  assert.equal(calls.length, 0);
});
test("Validated uploads and workbench are committed together, only on a new branch", async (t) => {
  const { api, calls } = setup(t),
    p = project(),
    content = "%PDF-1.7\n";
  const name = createHash("sha256").update(content).digest("hex") + ".pdf";
  p.document.categories[0].pages[0].link = "/media/" + name;
  p.files.push({ name, data: btoa(content + "wrong") });
  assert.equal((await api("publish", p)).status, 400);
  assert.equal(calls.length, 0);
  p.files[0].data = btoa(content);
  const response = await api("publish", p);
  assert.equal(response.status, 200);
  assert.match((await response.json()).url, /pull\/12$/);
  assert.deepEqual(
    calls.map((c) => c.path),
    [
      "/commits/main",
      "/git/blobs",
      "/git/trees",
      "/git/commits",
      "/git/refs",
      "/pulls",
    ],
  );
  assert.deepEqual(
    calls[2].body.tree.map((o) => o.path),
    ["public/workbench.json", "public/media/" + name],
  );
  assert.deepEqual(calls[3].body.parents, [sha]);
  assert.equal(calls[5].body.base, "main");
  assert.match(calls[4].body.ref, /^refs\/heads\/workbench\//);
  assert.equal(calls[4].body.ref, "refs/heads/" + calls[5].body.head);
});
