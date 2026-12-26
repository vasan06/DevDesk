import fs from "node:fs";
import path from "node:path";
const html = fs.readFileSync("dist/index.html", "utf8"),
  jsPath = html.match(/src="([^"]+\.js)"/)[1],
  cssPath = html.match(/href="([^"]+\.css)"/)[1];
const js = fs.readFileSync(
    path.join("dist", jsPath.replace(/^\//, "")),
    "utf8",
  ),
  css = fs.readFileSync(path.join("dist", cssPath.replace(/^\//, "")), "utf8");
let embedded = js;
for(const filename of fs.readdirSync('public/models').filter(f=>f.endsWith('.glb'))){
 const binary=fs.readFileSync('public/models/'+filename).toString('base64')
 embedded=embedded.replaceAll('./models/'+filename,'data:model/gltf-binary;base64,'+binary)
}
const output = html
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () =>
      '<script type="module">' +
      embedded.replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>");
fs.writeFileSync("DevDesk_Circuit_World.html", output);
console.log(
  "Standalone preview: " + Math.round(Buffer.byteLength(output) / 1024) + " KB",
);
