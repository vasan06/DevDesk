import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {categories} from '../src/data.js'
const html=readFileSync('DevDesk_Circuit_World.html','utf8')
assert.equal(categories.length,8)
for(const category of categories){
 assert.ok(category.pages.length)
 for(const page of category.pages){
  assert.ok(page.heading && page.lines.length)
  for(const [,href] of page.links||[])assert.match(href,/^(https:|mailto:|tel:)/)
  if(page.link)assert.match(page.link,/^https:/)
 }
}
assert.ok(Buffer.byteLength(html)<30*1024*1024)
assert.ok(html.includes('data:model/gltf-binary;base64,'))
console.log('All eight sections and offline size checks passed')
