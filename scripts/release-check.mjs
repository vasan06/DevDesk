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
  const world=await (await get('/workbench.json')).json()
  checkWorld(world)
  const expected=process.argv[3]
  if(expected){assert.deepEqual(world,JSON.parse(fs.readFileSync(expected,'utf8')),'Deployed document does not match the expected Git revision');console.log('Deployed workbench matches '+expected)}
  if(world.profilePhoto){assert.match(world.profilePhoto,/^\/media\/[a-f0-9]+\.(png|jpe?g|webp)$/);const photo=await get(world.profilePhoto);assert.match(photo.headers.get('content-type')??'',/^image\//)}
  assert.match(await (await get('/admin')).text(),/id="world"/)
  const session=await get('/api/session')
  assert.match(session.headers.get('cache-control')??'',/no-store/i)
  assert.deepEqual(await session.json(),{owner:false,sha:''})
  const denied=await fetch(new URL('/api/publish',url),{method:'POST',headers:{origin:url.origin,'content-type':'application/json'},body:'{}'})
  assert.equal(denied.status,403)
  console.log('Public workbench, admin route and signed-out session passed')
}else{
  const read=name=>fs.readFileSync('dist/'+name,'utf8')
  const world=JSON.parse(read('workbench.json'))
  checkWorld(world)
  assert.deepEqual(world,JSON.parse(fs.readFileSync('public/workbench.json','utf8')),'Packaged workbench matches repository content')
  const config=JSON.parse(fs.readFileSync('vercel.json','utf8'))
  assert.equal(config.framework,'vite')
  assert.equal(config.outputDirectory,'dist')
  assert.ok(config.rewrites.some(r=>r.source==='/admin' && r.destination==='/index.html'))
  assert.ok(config.headers.some(h=>h.headers.some(v=>v.key==='X-Frame-Options'&&v.value==='DENY')))
  assert.ok(fs.existsSync('api/[action].js'))
  for(const name of fs.readdirSync('dist',{recursive:true})){
    assert.doesNotMatch(name,/(^|[\\/])(\.env(\.|$)|\.dev\.vars|functions[\\/]|.*\.pem$)/i)
    if(/\.(js|html)$/.test(name))assert.doesNotMatch(read(name),/ADMIN_PASSWORD|ADMIN_SESSION_SECRET|DEV_DESK_TOKEN/)
  }
  console.log('Deployment routes, headers, layout and server file exclusions passed')
}
