import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {canvasTex} from './components/kit.js'
export function batch(root){
 root.updateMatrixWorld(true)
 const inv=root.matrixWorld.clone().invert(),sets=new Map()
 root.traverse(o=>{
  const m=o.material
  if(!o.isMesh||o.children.length||!m?.isMeshStandardMaterial||m.map||m.transparent||m.normalMap||o.isSkinnedMesh||o.isInstancedMesh)return
  const key=[m.color.getHex(),m.emissive.getHex(),m.metalness,m.roughness,m.side,m.vertexColors,!!o.geometry.index,Object.keys(o.geometry.attributes).sort()].join('/')
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(o)
 })
 for(const set of sets.values()){
  if(set.length<3)continue
  const shapes=set.map(o=>o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)))
  const merged=mergeGeometries(shapes);shapes.forEach(s=>s.dispose());if(!merged)continue
  const mesh=new T.Mesh(merged,set[0].material);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
  set.forEach(o=>o.removeFromParent())
 }
}
export function readout(scene){
 const tex=canvasTex(768,280,()=>{}),g=tex.image.getContext('2d'),tag=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:false,transparent:true,depthWrite:false}))
 tag.renderOrder=20;scene.add(tag)
 const data=['','USB-B   5.0 V','16 MHz','SW1   CLOSED','F1   INTACT','830 SOCKETS','R1   SERIES','LED   STANDBY','D8  /  D9','A1  /  D3','A2  /  D4','A0  /  D2','D5   IDLE']
 let prev=-1,start=0,last=-1
 return (i,t,camera,p,reduced)=>{
 if(i!==prev){prev=i;start=t}
 tag.visible=!!data[i]&&t-start>(reduced?0:.50)
 if(!tag.visible)return
 const d=camera.position.distanceTo(p),s=d*Math.min(.32,.41*camera.aspect)
 tag.position.copy(p);tag.position.x+=s*.65;tag.position.y+=s*.42;tag.position.z-=s*.21
 tag.scale.set(s,s*280/768,1)
 if(t-last<.06)return
 last=t
 g.clearRect(0,0,768,280);g.save();g.beginPath();g.rect(0,0,768*(reduced?1:Math.min(1,(t-start-.5)*2.4)),280);g.clip()
 g.shadowColor='#00131b';g.shadowBlur=10;g.lineWidth=6;g.strokeStyle='#beff66';g.fillStyle='#beff66';g.beginPath();g.arc(22,251,11,0,Math.PI*2);g.fill()
 g.beginPath();g.moveTo(22,251);g.lineTo(165,130);g.lineTo(735,130);g.stroke()
 g.font='bold 66px monospace';g.lineWidth=10;g.strokeStyle='#00161c';g.strokeText(data[i],178,102,545);g.fillText(data[i],178,102,545)
 g.beginPath();g.strokeStyle='#92fff3';g.lineWidth=5
 for(let j=0;j<550;j++)g.lineTo(176+j,186+Math.sin(j*.09-t*4)*Math.exp(-(((j-t*140%680+55)/64)**2))*39)
 g.stroke();g.restore();tex.needsUpdate=true
 }
}
export function bench(scene,box,cyl,mat,label,M){
 const metal=mat(0x7b8791,.27,.82),rubber=mat(0x08151d,.68)
 const tools=new T.Group();scene.add(tools)
 for(let i=0;i<3;i++){
 const obj=new T.Group();tools.add(obj);obj.position.set(8,.16,21.4+i*1.7);obj.rotation.y=.07
 const grip=mat([0xf85f18,0x0baaa0,0xffbe17][i])
 for(const [x,r,h,m] of [[-5,.19,10,metal],[-10,.13,.6,M.black],[3,.75,6,rubber],[6,.78,.45,grip],[.1,.76,.44,grip],[.8,.77,.35,grip]]){
 cyl(obj,r,h,m,x,.2,0).rotation.z=Math.PI/2}
 for(const z of [-.39,0,.39])box(obj,3.55,.1,.16,grip,3.55,.94-z*z,z)
 }
 box(tools,16,.23,5,metal,-13,-.18,23)
 label(tools,'150 mm     /     STAINLESS STEEL',10,.65,-13,-.04,24,'#101921')
 for(let i=0;i<76;i++)box(tools,.032,.018,i%5?.5:1.4,rubber,-20.5+i*.2,-.045,i%5?20.8:21.25,0)
 batch(tools)
}
