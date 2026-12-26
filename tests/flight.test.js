import test from 'node:test'
import assert from 'node:assert/strict'
import {flightFrame} from '../src/engine/flight.js'
test('tour arcs stay bounded while lab and reduced motion stay level',()=>{
 let last=0
 for(let i=-1;i<102;i++){
  const {progress,lift}=flightFrame(i,100,50,true)
  assert.ok(progress>=last && progress<=1 && lift>=0 && lift<=10)
  assert.equal(flightFrame(i,100,50,false).lift,0)
  last=progress
 }
 assert.deepEqual(flightFrame(0,0,100,true),{progress:1,lift:0,done:true})
})
