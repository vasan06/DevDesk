import assert from 'node:assert/strict'
import fs from 'node:fs'
import {canPlace} from '../shared/placement.js'

function checkWorld(world){
  assert.equal(world.categories.length,8)
  assert.ok(world.categories.every(c=>c.pages.length && c.label))
  assert.ok(world.layout.length && world.layout.every(m=>canPlace(world.layout,m.id)))
}
const host=process.argv[2]
if(host){
  const url=new URL(host)
  assert.ok(url.protocol==='https:' && url.origin===host,'Supply an HTTPS origin without a trailing slash')
  async function get(path){
    const response=await fetch(new URL(path,url),{redirect:'error',signal:AbortSignal.timeout(15000)})
    assert.equal(response.status,200,path)
    return response
  }
  checkWorld(await (await get('/workbench.json')).json())
  assert.match(await (await get('/admin')).text(),/id="world"/)
  const session=await get('/api/session')
  assert.match(session.headers.get('cache-control')??'',/no-store/i)
  assert.deepEqual(await session.json(),{owner:false,sha:''})
  console.log('Public workbench, admin route and signed-out session passed')
}else{
  const read=name=>fs.readFileSync('dist/'+name,'utf8')
  checkWorld(JSON.parse(read('workbench.json')))
  assert.deepEqual(JSON.parse(read('_routes.json')).include,['/api/*'])
  assert.match(read('_redirects'),/^\/admin\s+\/index\.html\s+200$/m)
  assert.match(read('_headers'),/X-Frame-Options: DENY/i)
  for(const name of fs.readdirSync('dist',{recursive:true})){
    assert.doesNotMatch(name,/(^|[\\/])(\.env(\.|$)|\.dev\.vars|functions[\\/]|.*\.pem$)/i)
    if(/\.(js|html)$/.test(name))assert.doesNotMatch(read(name),/GITHUB_CLIENT_SECRET|DEV_DESK_TOKEN/)
  }
  console.log('Deployment routes, headers, layout and server file exclusions passed')
}
