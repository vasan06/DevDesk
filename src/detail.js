import {brushedSteel} from './engine/finishes.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {canvasTex} from './components/kit.js'
export function batch(root){
 root.updateMatrixWorld(true)
 const inv=root.matrixWorld.clone().invert(),sets=new Map()
 root.traverse(o=>{
  const m=o.material
  if(!o.isMesh||o.children.length||!m?.isMeshStandardMaterial||m.map||m.transparent||m.normalMap||o.isSkinnedMesh||o.isInstancedMesh)return
  const key=[m.color.getHex(),m.emissive.getHex(),m.metalness,m.roughness,m.roughnessMap?.uuid,m.side,m.vertexColors,!!o.geometry.index,Object.keys(o.geometry.attributes).sort()].join('/')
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
 const data=['','USB-B   5.0 V','16 MHz','SW1   CLOSED','F1   INTACT','830 SOCKETS','R1   SERIES','LED   STANDBY','D8  /  D9','A1  /  D3','DHT22  /  D4','A0  /  D2','D5   IDLE']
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
 const metal=brushedSteel(),rubber=mat(0x10161d,.68),red=mat(0xe72a1c,.52),navy=mat(0x24384c),lemon=mat(0xffbe18)
 const tools=new T.Group();scene.add(tools);tools.position.y=-.34
 function place(x,z,a){
  const g=new T.Group();tools.add(g);g.position.set(x,0,z);g.rotation.y=a;return g
 }
 function flex(g,path,r,m){
  const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)))
  const tube=new T.Mesh(new T.TubeGeometry(curve,path.length*9,r,7,false),m)
  tube.castShadow=true;g.add(tube)
 }
 const meter=place(-14.7,23.9,-.19)
 box(meter,6.3,1.76,10.6,red,0,.88,0,.57)
 box(meter,5.52,.49,9.34,rubber,0,1.68,0,.19)
 for(const d of [-1,1])for(let i=0;i<6;i++)box(meter,.46,.95,.23,red,d*3.02,.97,i*.5-1.05)
 box(meter,4.97,.14,2.14,navy,0,1.96,-2.98)
 box(meter,4.59,.11,1.63,mat(0xb5c8ae),0,2.02,-2.97)
 label(meter,'0.000',3.12,1.42,.29,2.09,-2.98,'#132721')
 label(meter,'V',.45,.49,2,2.1,-2.7,'#132721')
 label(meter,'DC',.6,.35,-1.74,2.1,-3.43,'#263427')
 label(meter,'AUTO RANGE    •    6000 COUNTS',4.3,.3,0,1.95,-4.34,'#e5edf4')
 for(let i=0;i<4;i++)box(meter,.86,.23,.38,i===0?lemon:navy,(i-1.5)*1.17,2,-1.57)
 cyl(meter,1.48,.36,navy,0,2.05,.76,48)
 cyl(meter,1.32,.38,rubber,0,2.18,.76,48)
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,s=Math.sin(a),c=Math.cos(a)
  box(meter,.09,.04,i%2?.14:.25,i===2?lemon:M.ivory,s*1.68,1.95,.76-c*1.68).rotation.y=-a
 }
 box(meter,.65,.4,2.46,navy,0,2.43,.76,.14).rotation.y=-.524
 box(meter,.26,.04,.39,lemon,.46,2.65,-.04).rotation.y=-.524
 for(const [i,name] of ['10A','mA','COM','V Ω'].entries()){
  const x=(i-1.5)*1.31
  label(meter,name,.99,.29,x,1.95,3.01,'#d5dee3')
  cyl(meter,.45,.19,i===2?navy:red,x,1.99,3.76)
  cyl(meter,.25,.21,rubber,x,2,3.76)
  if(i<2)continue
  const c=i===2?rubber:red,j=i-2
  cyl(meter,.36,.75,c,x,2.4,3.76)
  const g=place(-8.6+j*1.19,23.1,-.17)
  cyl(g,.34,4.27,c,0,.52,.17).rotation.x=Math.PI/2
  cyl(g,.51,.19,c,0,.52,-1.37).rotation.x=Math.PI/2
  cyl(g,.104,1.47,metal,0,.52,-2.55).rotation.x=Math.PI/2
  for(let k=0;k<6;k++)cyl(g,.36,.12,c,0,.52,.55+k*.27).rotation.x=Math.PI/2
  const end=meter.worldToLocal(g.localToWorld(new T.Vector3(0,.52,2.1)))
  flex(meter,[[x,2.74,3.76],[x,2.91,4.46],[x+.8,1.54,6.48-j*.47],[4.31,.27,7-j*.49],[end.x+.3,.28,5.25],end.toArray()],.111,c)
 }
 const tray=place(3.31,22.67,.073)
 box(tray,14.4,.31,7.77,navy,0,.17,0)
 for(const side of [-1,1])box(tray,14.4,1.23,.2,navy,0,.64,side*3.79)
 for(let x=-7.08;x<7.2;x+=4.72)box(tray,.22,1.23,7.62,navy,x,.64,0)
 for(let i=0;i<6;i++){
  const part=new T.Group();tray.add(part);part.position.set(-4.72,.58,(i-2.5)*1.05);part.rotation.y=.18*Math.cos(i*3)
  cyl(part,.045,3.91,metal,0,0,0).rotation.z=Math.PI/2
  cyl(part,.245,1.68,M.tan,0,0,0).rotation.z=Math.PI/2
  ;[red,red,M.black,M.gold].forEach((m,k)=>cyl(part,.251,.1,m,k*.36-.54,0,0).rotation.z=Math.PI/2)
 }
 for(let i=0;i<3;i++){
  const part=new T.Group();tray.add(part);part.position.set(0,.78,(i-1)*2.13);part.rotation.y=.13*(i-1)
  box(part,3.16,.53,1.19,rubber,0,0,0)
  for(const d of [-1,1])for(let k=0;k<8;k++)box(part,.19,.47,.32,metal,(k-3.5)*.38,-.18,d*.68)
  label(part,'74HC595',2,.45,0,.28,0,'#abb8c9')
 }
 for(let i=0;i<12;i++){
  const x=3.32+i%3*1.35,z=(Math.floor(i/3)-1.5)*1.68
  cyl(tray,.53,1.34,rubber,x,1,z)
  cyl(tray,.47,.07,metal,x,1.68,z)
  for(let k=0;k<2;k++)box(tray,.057,.022,.81,rubber,x,1.72,z).rotation.y=.6+1.57*k
 }
 const roll=place(17.3,22.85,0)
 for(const h of [.21,3.61])cyl(roll,3.58,.38,navy,0,h,0,64)
 cyl(roll,3.12,3.2,metal,0,1.9,0,64)
 for(let i=0;i<18;i++)cyl(roll,3.18,.112,metal,0,.47+i*.17,0,64)
 cyl(roll,3.17,.1,lemon,0,3.82,0,64)
 cyl(roll,1.16,.2,navy,0,3.85,0,48)
 cyl(roll,.94,.22,rubber,0,3.86,0,48)
 label(roll,'SOLDER',3.7,.79,0,3.88,-1.91,'#18273b')
 label(roll,'0.8 mm',2.91,.53,0,3.88,1.9,'#18273b')
 flex(roll,[[2.44,1.47,-1.81],[3.37,1.33,-.67],[4.42,.33,1.87],[5.82,.14,2.49],[7.49,.2,1.92]],.08,metal)
 batch(tools)
}
