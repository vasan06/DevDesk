import test from 'node:test'
import assert from 'node:assert/strict'
import {traceBoard} from '../src/circuit-graph.js'
const outputs = Array.from({length:8}, (_, i) => ({group:'column:'+i}))
const sockets = new Map()
const patch = (key, group=outputs[key].group) => ({key, terminal:{id:key,group}})
const trace = (wires,power=true,preferred=-1) => traceBoard(wires,outputs,sockets,power,preferred)
test('each of the eight jumpers routes only to its own strip',()=>{
  for (const [i, output] of outputs.entries()) {
    assert.deepEqual(trace([patch(i)]),{kind:'connected',channel:i})
    assert.equal(trace([patch((i+1)%8,output.group)]).kind,'fault')
  }
})
test('USB restoration checks all rails before activating a good route',()=>{
  const wires=[patch(0),patch(2,'rail:+')]
  assert.equal(trace(wires,false).kind,'off')
  assert.deepEqual(trace(wires,true,0),{kind:'fault',channel:2})
})
test('open and reserved sockets cannot borrow an active channel',()=>{
  assert.equal(trace([patch(0),patch(1,'column:45')],true,1).kind,'open')
  assert.equal(traceBoard([patch(1)],outputs,new Map([[1,'fixed']]),true).kind,'open')
  assert.deepEqual(trace([patch(0),patch(1)],true,1),{kind:'connected',channel:1})
})
