import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {finishBoard,brushedSteel} from '../src/engine/finishes.js'
test('shared plastic is tinted once and metal contacts retain their finish',()=>{
 const group=new T.Group(), plastic=new T.MeshStandardMaterial(), metal=brushedSteel()
 group.add(new T.Mesh(undefined,plastic),new T.Mesh(undefined,[plastic,metal]))
 finishBoard(group)
 const [first,second]=group.children
 assert.equal(first.material,second.material[0])
 assert.equal(first.material.color.r,.73)
 assert.equal(plastic.color.r,1)
 assert.equal(second.material[1],metal)
 assert.equal(metal.roughnessMap.generateMipmaps,true)
 assert.deepEqual(metal.roughnessMap.image.data,brushedSteel().roughnessMap.image.data)
})
