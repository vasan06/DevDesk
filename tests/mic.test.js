import {test} from 'node:test'
import assert from 'node:assert/strict'
import {levels,microphone} from '../src/mic.js'
test('scope distinguishes silence, half scale and clipping',()=>{
 assert.equal(levels([0,0]).db,null)
 assert.deepEqual(levels([.5,-.5]),{clipping:false,db:-6})
 assert.equal(levels([-1,.2]).clipping,true)
})
test('late microphone permission releases the track after cancellation',async t=>{
 let resolve,stopped=false
 globalThis.window={addEventListener(){},AudioContext:class{async resume(){} async close(){}}}
 navigator.mediaDevices={getUserMedia:()=>new Promise(r=>resolve=r)}
 t.after(()=>{delete globalThis.window;delete navigator.mediaDevices})
 const mic=microphone()
 const pending=mic.start()
 mic.stop()
 resolve({getTracks:()=>[{stop(){stopped=true}}]})
 await pending
 assert.ok(stopped)
 assert.equal(mic.active,false)
})

import {dominantFrequency} from '../src/mic.js'
test('spectral frequency distinguishes silence and a clear audio peak',()=>{
 const spectrum=new Float32Array(1024).fill(-100)
 assert.equal(dominantFrequency(spectrum,48000,2048),null)
 spectrum[19]=-12;spectrum[18]=-30;spectrum[20]=-27
 assert.ok(Math.abs(dominantFrequency(spectrum,48000,2048)-445)<15)
})
