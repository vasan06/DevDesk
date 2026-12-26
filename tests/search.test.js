import test from 'node:test'
import assert from 'node:assert/strict'
import {searchPages} from '../src/reader-search.js'
import {categories} from '../src/data.js'
test('reader matches multiple literal terms across fields without changing data',()=>{
 const original=structuredClone(categories)
 assert.ok(searchPages(categories,'software   ABOUT').length)
 assert.deepEqual(searchPages(categories,'[.*'),[])
 assert.deepEqual(categories,original)
})
