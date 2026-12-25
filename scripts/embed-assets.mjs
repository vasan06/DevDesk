import fs from "node:fs";
const root = new URL("../public/models/", import.meta.url);
const assets = Object.fromEntries(
  fs
    .readdirSync(root)
    .filter((f) => f.endsWith(".glb"))
    .map((f) => [
      f,
      "data:model/gltf-binary;base64," +
        fs.readFileSync(new URL(f, root)).toString("base64"),
    ]),
);
fs.writeFileSync(
  new URL("../src/asset-map.js", import.meta.url),
  "export const assetMap=" + JSON.stringify(assets) + ";",
);
