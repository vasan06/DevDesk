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
  const store = new Map([
    [
      "session:" +
        createHash("sha256")
          .update(
            JSON.stringify([
              sid,
              ["owner", "owner@test.example"],
              "unit-test-only",
            ]),
          )
          .digest("hex"),
      "active",
    ],
  ]);
  const env = {
    SITE_ORIGIN: origin,
    DEV_DESK_SESSIONS: {
      get: (k) => store.get(k),
      put: (k, v) => store.set(k, v),
      delete: (k) => store.delete(k),
    },
    ADMIN_USERNAME: "owner",
    ADMIN_EMAIL: "owner@test.example",
    ADMIN_PASSWORD: "unit-test-only",
    DEV_DESK_TOKEN: "server-only",
  };
  const calls = [];
  t.mock.method(globalThis, "fetch", (url, opts) => {
    const path = new URL(url).pathname.replace("/repos/vasan06/DevDesk", "");
    calls.push({ path, body: opts.body && JSON.parse(opts.body) });
    return Response.json(
      {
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
test("Password sign-in accepts both aliases and logout invalidates the cookie", async (t) => {
  const { api, env, calls } = setup(t);
  delete env.DEV_DESK_TOKEN;
  assert.equal((await api("login")).headers.get("location"), origin + "/admin");
  for (const identifier of ["Owner", "OWNER@test.example"]) {
    const r = await api(
      "login",
      { identifier, password: env.ADMIN_PASSWORD },
      { cookie: "" },
    );
    assert.equal(r.status, 200);
    assert.match(r.headers.get("set-cookie"), /Secure; HttpOnly; SameSite=Lax/);
    const h = { cookie: r.headers.get("set-cookie").split(";")[0] };
    assert.deepEqual(await (await api("session", null, h)).json(), {
      owner: true,
      sha: "",
      canPublish: false,
    });
    assert.equal((await api("publish", project(), h)).status, 503);
    assert.equal((await api("logout", {}, h)).status, 200);
    assert.equal((await api("publish", project(), h)).status, 403);
  }
  assert.equal(calls.length, 0);
});
test("deny cross-site login, bad passwords and repeated attempts", async (t) => {
  const { api, env } = setup(t);
  const body = { identifier: "owner", password: "incorrect" };
  assert.equal(
    (await api("login", body, { origin: "https://other.example" })).status,
    403,
  );
  assert.equal(
    (
      await api("login", {
        identifier: "visitor",
        password: env.ADMIN_PASSWORD,
      })
    ).status,
    401,
  );
  for (let i = 0; i < 4; i++)
    assert.equal((await api("login", body)).status, 401);
  assert.equal((await api("login", body)).status, 429);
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

test("catalogue component and image profile are persisted with a single workbench PR", async(t)=>{
 const {api,calls}=setup(t)
 const data=project()
 data.document.layout.push({id:'esp32-test',kind:'esp32',x:8,z:12,angle:0,section:5,signal:11})
 const image=Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x00])
 const name=createHash('sha256').update(image).digest('hex')+'.jpg'
 data.document.profilePhoto='/media/'+name
 data.files=[{name,data:image.toString('base64')}]
 const res=await api('publish',data)
 assert.equal(res.status,200,JSON.stringify(await res.json()))
 const tree=calls.find(c=>c.path==='/git/trees').body.tree
 assert.ok(tree.some(x=>x.path==='public/media/'+name))
 assert.equal(JSON.parse(tree.find(x=>x.path==='public/workbench.json').content).document,undefined)
 assert.equal(JSON.parse(tree.find(x=>x.path==='public/workbench.json').content).profilePhoto,data.document.profilePhoto)
 assert.equal(calls.find(c=>c.path==='/pulls').body.base,'main')
})
