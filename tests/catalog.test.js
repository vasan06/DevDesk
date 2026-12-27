import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,partNames} from '../shared/catalog.js'
import {canPlace,defaultLayout,availableSignals} from '../shared/placement.js'

test('at least 50 individually selectable parts including controllers and DHT22',()=>{
 assert.ok(Object.keys(partNames).length>=50)
 for(const id of ['raspberry-pi-5','esp32','arduino-nano','dht22'])assert.ok(catalog[id])
 assert.match(partNames.smoke,/DHT22/)
 for(const part of Object.values(catalog)){
   assert.ok(part.width>0&&part.depth>0&&part.protocol&&part.shape)
   assert.notEqual(part.id,'smoke')
 }
})
test('all catalogue entries fit in a fresh workshop and receive a unique free simulated signal',()=>{
 for(const kind of Object.keys(catalog)){
   const layout=defaultLayout()
   const item={id:kind+'-test',kind,x:0,z:0,angle:0,section:0,signal:availableSignals(layout,'test')[0]}
   layout.push(item)
   let found=false
   outer:for(let z=12;z>=-14;z--)for(let x=-24;x<=24;x++){
     Object.assign(item,{x,z})
     if(canPlace(layout,item.id)&&canPlace([...layout.slice(0,-1),{...item,angle:90}],item.id)){found=true;break outer}
   }
   assert.ok(found,kind)
   assert.ok(availableSignals(layout,item.id).includes(item.signal),kind)
   assert.ok(!availableSignals(layout,'new').includes(item.signal),kind)
 }
})
