import * as T from 'three'
import {useStudio} from '../admin/state'
import {canPlace} from './layout'
export function installBuilder({canvas,camera,controls,renderer,hw,rebuild}){
 const get=useStudio.getState,ray=new T.Raycaster(),mouse=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),0)
 const cursor=new T.Vector3(),delta=cursor.clone()
 const helper=new T.Box3Helper(new T.Box3(),0xccff56)
 helper.material.depthTest=false;helper.material.transparent=true;helper.renderOrder=40
 hw.models.arduino.root.parent.add(helper)
 function mark(id){const target=hw.models[id]||hw.models.ultrasonic;helper.box.copy(target.bounds).expandByScalar(.18);helper.material.color.set(0xccff56)}
 function resize(){
 const width=canvas.clientWidth,height=canvas.clientHeight
 renderer.setSize(width,height,false)
 camera.aspect=width/height;camera.updateProjectionMatrix()
 controls.target.set(0,.8,0)
 const d=Math.max(36,56/camera.aspect)/.67
 camera.position.set(0,d*.977,d*.22);controls.maxDistance=d*2;controls.update()
 }
 canvas.style.width='';canvas.style.height='';resize();new ResizeObserver(resize).observe(canvas)
 mark(get().selected)
 useStudio.subscribe((s,last)=>{
 if(s.doc.layout!==last.doc.layout)rebuild(s.doc.layout)
 mark(s.selected)
 })
 let drag
 function locate(e){
 const r=canvas.getBoundingClientRect()
 mouse.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height)
 ray.setFromCamera(mouse,camera)
 const v=ray.ray.intersectPlane(plane,cursor)
 if(!v)return
 return ray.intersectObjects(hw.layout.map(x=>hw.models[x.id].root),true)[0]?.object
 }
 canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0||drag||!e.isPrimary)return
 let o=locate(e)
 while(o&&!o.userData.sensorId)o=o.parent
 if(!o)return
 const id=o.userData.sensorId
 e.stopImmediatePropagation();controls.enabled=false;canvas.setPointerCapture(e.pointerId)
 get().select(id);const model=hw.models[id];delta.copy(model.root.position).sub(cursor)
 drag={id,base:model.root.position.clone(),bounds:model.bounds.clone(),valid:true}
 },true)
 canvas.addEventListener('pointermove',e=>{
 const o=locate(e);canvas.style.cursor=drag?'grabbing':o?'grab':'move'
 if(!drag||!e.isPrimary)return
 const {id,base,bounds}=drag,model=hw.models[id]
 const x=Math.round((cursor.x+delta.x)*4)/4,z=Math.round((cursor.z+delta.z)*4)/4
 const layout=get().doc.layout.map(item=>item.id===id?{...item,x,z}:item)
 drag.valid=canPlace(layout,id);drag.layout=layout
 model.root.position.set(x,.32,z)
 helper.box.copy(bounds).translate(model.root.position.clone().sub(base)).expandByScalar(.18)
 helper.material.color.set(drag.valid?0xccff56:0xff5632)
 })
 function release(e){
 if(!drag||!e.isPrimary)return
 const {base,id,layout,valid}=drag
 hw.models[id].root.position.copy(base);drag=null;controls.enabled=true
 if(layout&&valid&&e.type==='pointerup')get().edit({...get().doc,layout})
 mark(id);window.dispatchEvent(new CustomEvent('studio-note',{detail:valid?'Module seated. Wiring follows the selected pins.':'Placement blocked. Leave clearance around the module.'}))
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release)
}
