import fs from "node:fs"
const files=fs.readdirSync('public/models').filter(f=>f.endsWith('.glb'))
const assets=Object.fromEntries(files.map(name=>[name,'./models/'+name]))
fs.writeFileSync('src/asset-map.js','export const assetMap='+JSON.stringify(assets))
