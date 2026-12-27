import {chromium} from 'playwright'
import c from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:await c.executablePath(),args:c.args})
try{
 const page=await browser.newPage({viewport:{width:980,height:720},hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
   let time=2000
   performance.now=()=>time
   window.requestAnimationFrame=f=>{window.frame=f}
   window.tick=d=>{time+=d;window.frame(time)}
 })
 await page.goto(pathToFileURL('DevDesk_Circuit_World.html').href,{timeout:150000})
 await page.waitForFunction(()=>!!window.devdesk,null,{polling:300,timeout:150000})
 const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)
 const state=()=>page.evaluate(()=>devdesk.state())
 await click('skip')
 await click('board')
 await page.evaluate(()=>tick(1500))
 const [tip,hole]=await page.evaluate(()=>[devdesk.project(devdesk.wires[0].end),devdesk.project(devdesk.holes.filter(h=>h.group===devdesk.outputs[0].group)[1].point)])
 await page.mouse.move(...tip)
 await page.mouse.down()
 await page.mouse.move(...hole,{steps:6})
 await page.mouse.up()
 await page.evaluate(()=>{tick(500);tick(9500);tick(1500)})
 assert.equal((await state()).active,0)
 await click('more')
 assert.equal((await state()).page,1)
 await click('reader')
 assert.ok(await page.locator('#profile-name').textContent())
 assert.ok(await page.locator('#profile-photo').getAttribute('src'))
 assert.ok(await page.locator('dialog[open]').count())
 await page.fill('#portfolio-search','about software')
 assert.ok(await page.locator('#reader-content section').count())
 await page.fill('#portfolio-search','zzzz-nothing-matches')
 assert.equal(await page.locator('#reader-content section').count(),0)
 await click('close-reader')
 await click('fault')
 await page.evaluate(()=>{tick(100);tick(2500);tick(3000)})
 assert.equal((await state()).step,5)
 await page.evaluate(()=>tick(4500))
 assert.equal((await state()).alarm,null)
 await click('fault')
 await page.evaluate(()=>tick(1200))
 await click('power')
 assert.equal((await state()).power,false)
 await page.evaluate(()=>tick(10000))
 assert.equal((await state()).alarm,null)
 await click('reset')
 assert.equal(await page.evaluate(()=>devdesk.wires.filter(w=>w.terminal).length),0)
 await page.setViewportSize({width:390,height:844})
 await click('reader')
 assert.equal(await page.locator('#portfolio-reader').evaluate(el=>el.scrollWidth>el.clientWidth),false)
 await click('close-reader')
 await page.evaluate(()=>{document.querySelector('#leads button').click();tick(1500)})
 const tap=await page.evaluate(()=>devdesk.project(devdesk.holes.filter(h=>h.group===devdesk.outputs[0].group)[2].point))
 await page.touchscreen.tap(...tap)
 assert.ok(await page.evaluate(()=>devdesk.wires[0].terminal))
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 // Try to move a second lead onto the same contact with USB unplugged.
 await click('power')
 const original=await page.evaluate(()=>{
   devdesk.choose(1,false)
   const socket=devdesk.wires[0].terminal
   devdesk.plug(1,socket)
   return socket.id
 })
 await page.touchscreen.tap(...tap)
 assert.deepEqual(await page.evaluate(()=>devdesk.wires.slice(0,2).map(w=>w.terminal?.id??null)),[original,null])
 await click('power')
 await page.evaluate(()=>{tick(500);tick(9500);tick(1500)})
 assert.equal((await state()).active,0)
 await page.setViewportSize({width:844,height:390})
 await page.evaluate(()=>{window.dispatchEvent(new Event('resize'));tick(1500)})
 assert.equal(await page.evaluate(()=>document.getElementById('world').width===Math.floor(innerWidth*devicePixelRatio)),true)
 assert.deepEqual(errors,[])
 console.log('Mouse drag, touch placement, display, reader, overload and reset passed')
}finally{await browser.close()}
