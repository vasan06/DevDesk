import {it,expect} from 'vitest'
import {defaultLayout,canPlace,availableSignals} from '../shared/placement'
it('keeps the original clear and reserves working pins',()=>{
 const layout=defaultLayout()
 expect(layout.every(x=>canPlace(layout,x.id))).toBe(true)
 expect(availableSignals(layout,'new')).toEqual([11,12,13])
})
it('rejects overlapping parts and checks rotated footprints',()=>{
 const layout=defaultLayout()
 const item={...layout[0],id:'ultrasonic-b',signal:11}
 const all=[...layout,item]
 expect(canPlace(all,item.id)).toBe(false)
 Object.assign(item,{angle:90,x:8,z:12})
 expect(canPlace(all,item.id)).toBe(true)
 item.z=16
 expect(canPlace(all,item.id)).toBe(false)
})
