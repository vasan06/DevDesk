import test from "node:test";
import assert from "node:assert/strict";
import { signedSession, SESSION_TTL } from "../server/signed-session.js";
import { handle } from "../api/[action].js";
const settings = {
  SITE_ORIGIN: "https://devdesk.example",
  ADMIN_USERNAME: "owner",
  ADMIN_PASSWORD: "test-password-only",
  ADMIN_SESSION_SECRET: "a".repeat(40),
};
test("signed cookies survive cold instances and reject expiry, tampering and credential rotation", () => {
  let t = 1000;
  const options = {
    secret: settings.ADMIN_SESSION_SECRET,
    password: settings.ADMIN_PASSWORD,
    identifier: "owner",
    origin: settings.SITE_ORIGIN,
    now: () => t,
  };
  const codec = signedSession(options),
    sid = codec.issue();
  assert.ok(signedSession(options).verify(sid));
  assert.equal(
    codec.verify(sid.slice(0, -1) + (sid.endsWith("a") ? "b" : "a")),
    false,
  );
  assert.equal(
    signedSession({ ...options, password: "another-password" }).verify(sid),
    false,
  );
  t += SESSION_TTL;
  assert.equal(codec.verify(sid), false);
});
test("Vercel owner gate works without Redis and denies public writes", async () => {
  const call = (
    action,
    body,
    cookie = "",
    origin = settings.SITE_ORIGIN,
    env = settings,
  ) =>
    handle(
      new Request(settings.SITE_ORIGIN + "/api/" + action, {
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
        headers: { origin, cookie, "content-type": "application/json" },
      }),
      env,
    );
  assert.equal((await call("session")).status, 200);
  assert.deepEqual(await (await call("session")).json(), {
    owner: false,
    sha: "",
  });
  assert.equal((await call("publish", {})).status, 403);
  assert.equal(
    (await call("login", { identifier: "owner", password: "bad" })).status,
    401,
  );
  assert.equal(
    (
      await call(
        "login",
        { identifier: "owner", password: settings.ADMIN_PASSWORD },
        "",
        "https://other.example",
      )
    ).status,
    403,
  );
  const login = await call("login", {
    identifier: "OWNER",
    password: settings.ADMIN_PASSWORD,
  });
  assert.equal(login.status, 200);
  assert.match(
    login.headers.get("set-cookie"),
    /Secure; HttpOnly; SameSite=Strict/,
  );
  const cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal(
    (await (await call("session", null, cookie)).json()).owner,
    true,
  );
  assert.equal((await call("publish", {}, cookie)).status, 503);
  assert.equal(
    (
      await call("session", null, cookie, settings.SITE_ORIGIN, {
        ...settings,
        ADMIN_SESSION_SECRET: "",
      })
    ).status,
    503,
  );
  assert.match(
    (await call("logout", {}, cookie)).headers.get("set-cookie"),
    /Max-Age=0/,
  );
});

test("deployment metadata permits only exact HTTPS aliases and origin-bound cookies", async () => {
  const env = {...settings, SITE_ORIGIN: 'https://devdesk.example/', VERCEL_URL: 'deploy.vercel.app', VERCEL_PROJECT_PRODUCTION_URL:'portfolio.example', VERCEL_BRANCH_URL:'branch.vercel.app'};
  const req = (host, route='session', body, origin=host, cookie='') => handle(new Request(host+'/api/'+route, {method: body?'POST':'GET',body:body?JSON.stringify(body):undefined,headers:{origin,cookie,'content-type':'application/json','x-forwarded-host':'portfolio.example'}}),env);
  for (const host of ['https://devdesk.example','https://deploy.vercel.app','https://portfolio.example','https://branch.vercel.app']) assert.equal((await req(host)).status,200);
  for (const host of ['https://evil.vercel.app','http://portfolio.example','https://portfolio.example.evil.test']) assert.equal((await req(host)).status,403);
  const creds={identifier:'owner',password:settings.ADMIN_PASSWORD};
  assert.equal((await req('https://deploy.vercel.app','login',creds,'https://evil.example')).status,403);
  const login=await req('https://deploy.vercel.app','login',creds);
  assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  assert.equal((await (await req('https://portfolio.example','session',undefined,undefined,cookie)).json()).owner,false);
});
