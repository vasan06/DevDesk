import {chromium} from 'playwright'
import c from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs';mkdirSync('captures',{recursive:true})
const browser=await chromium.launch({executablePath:await c.executablePath(),args:c.args})
try{
 const page=await browser.newPage({viewport:{width:1024,height:720}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
 await page.addInitScript(()=>{
  let frame;window.requestAnimationFrame=f=>{frame=f};window.draw=()=>frame(performance.now())
 })
 const click=label=>page.getByRole('button',{name:label,exact:true}).first().evaluate(b=>b.click())
 await page.goto(pathToFileURL('DevDesk_Circuit_World.html').href+'#studio',{timeout:150000})
 await page.waitForFunction(()=>!!window.devdesk,null,{polling:250,timeout:150000})
 console.log('ready')
 await page.evaluate(()=>window.draw())
 await page.screenshot({path:'captures/builder.png',timeout:140000})
 await click('+ Place module')
 await page.waitForFunction(()=>document.querySelector('[aria-label="Selected module"]').options.length===6,null,{polling:100})
 const getCount=()=>page.locator('[aria-label="Selected module"] option').count()
 await click('Undo');assert.equal(await getCount(),5)
 await click('Redo');assert.equal(await getCount(),6)
 await click('↷ 90°')
 assert.equal(await page.locator('output').first().textContent(),'90°');console.log('rotation passed')
 await click('Content')
 await page.locator('input[aria-label="Upload attachment"]').setInputFiles({name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n%%EOF')})
 await page.locator('[aria-label="Remove test.pdf"]').waitFor({state:'attached'})
 await click('Publish')
 await page.waitForFunction(()=>document.body.innerText.includes('1 attachments'),null,{polling:100})
 console.log('upload passed')
 await click('Preview')
 await page.waitForURL(/#preview$/,{timeout:150000})
 await page.waitForFunction(()=>!!window.devdesk&&document.querySelector('.returnStudio'),null,{polling:300,timeout:150000})
 console.log('preview passed')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
