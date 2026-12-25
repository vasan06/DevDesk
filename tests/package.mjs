import fs from "node:fs";
import assert from "node:assert/strict";
const html = fs.readFileSync("dist/index.html", "utf8");
assert.match(
  html,
  /src="\.\/assets\//,
  "static scripts resolve under a repository subpath",
);
assert.match(
  html,
  /href="\.\/assets\//,
  "static styles resolve under a repository subpath",
);
const standalone = fs.readFileSync("DevDesk_Circuit_World.html", "utf8");
assert.match(standalone, /<script type="module">/);
assert.match(standalone, /<style>/);
assert.doesNotMatch(standalone, /<script[^>]+src=/);
assert.doesNotMatch(standalone, /<link rel="stylesheet"/);
assert.match(standalone, /data:model\/gltf-binary;base64,/);
assert.match(standalone, /data:audio\/mpeg;base64,/);
console.log("portable build and standalone export checks passed");
