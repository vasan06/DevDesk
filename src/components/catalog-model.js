import * as T from 'three'
import {box,cyl,mat,M,label,add} from './kit.js'
// Stylised, scale-aware 3D representations. Adapter pins are deliberately
// separate from manufacturer headers and carry simulated data only.
export function catalogModel(part,{adapter=true}={}) {
 const root=new T.Group(),w=part.width,d=part.depth,pcb=mat(part.color,.6)
 const black=M.black,metal=M.alu,gold=M.gold,light=mat(0xe2e8db,.48),screen=mat(0x163d4d,.28)
 const b=(x,y,z,a,h,c,m)=>box(root,a,h,c,m,x,y,z)
 b(0,.35,0,w,.23,d,pcb)
 for(const x of [-1,1])for(const z of [-1,1])cyl(root,.09,.04,gold,x*(w/2-.16),.49,z*(d/2-.16),12)
 const z=-d*.14
 const chip=(x=0,zz=z,s=1)=>{b(x,.63,zz,w*.36*s,.29,d*.35*s,black);for(let i=0;i<6;i++)for(const side of [-1,1])b(x+side*w*.2*s,.51,zz+(i-2.5)*d*.045*s,.13,.055,.08,gold)}
 switch(part.shape){
 case 'sbc': case 'controller': case 'radio':
  chip();for(const side of [-1,1])for(let i=0;i<Math.min(20,Math.floor(d/.18));i++)b(side*w*.44,.58,(i-(Math.min(20,Math.floor(d/.18))-1)/2)*.18,.07,.27,.07,gold)
  b(-w*.29,.79,-d*.38,w*.25,.6,d*.19,metal)
  if(part.shape==='sbc'){b(w*.28,.93,-d*.32,w*.26,.85,d*.27,metal);b(w*.31,.82,d*.13,w*.21,.54,d*.28,metal)}
  if(part.shape==='radio'){b(0,.64,-d*.35,w*.43,.23,d*.19,metal);for(let i=0;i<5;i++)b((i-2)*w*.08,.78,-d*.41,.05,.03,d*.12,gold)}
  break
 case 'vent':
  b(0,1.01,z,w*.78,1.05,d*.62,part.id==='dht11'?M.blue:light)
  for(let x=-2;x<=2;x++)for(let j=0;j<5;j++)b(x*w*.12,1.55,z+(j-2)*d*.1,w*.065,.025,d*.062,black)
  break
 case 'probe':
  b(0,.71,z,w*.38,.48,d*.61,black);b(0,.71,-d*.35,w*.25,.19,d*.2,metal);break
 case 'dome':
  add(root,new T.SphereGeometry(Math.min(w,d)*.31,24,16),part.id==='rgb-led'?mat(0xc9edeb,.25):light,0,.78,z);break
 case 'disk':
  cyl(root,Math.min(w,d)*.31,.26,gold,0,.66,z,32);cyl(root,Math.min(w,d)*.25,.15,part.id==='neopixel'?light:black,0,.84,z,32);break
 case 'cylinder':
  cyl(root,Math.min(w,d)*.24,.7,M.blue,0,.88,z,24);break
 case 'optical':
  chip();b(-w*.12,.81,z,w*.16,.1,d*.24,screen);b(w*.12,.81,z,w*.16,.1,d*.24,metal);break
 case 'grid':
  for(let i=0;i<10;i++)b((i-4.5)*w*.07,.5,z,w*.035,.035,d*.65,gold);break
 case 'knob':
  cyl(root,Math.min(w,d)*.28,.62,metal,0,.79,z,24);cyl(root,Math.min(w,d)*.18,.75,black,0,1.2,z,24);break
 case 'button':
  b(0,.65,z,w*.65,.32,d*.63,metal);cyl(root,Math.min(w,d)*.22,.35,M.red,0,.98,z,24);break
 case 'screen':
  b(0,.68,z,w*.86,.28,d*.68,black);b(0,.85,z,w*.76,.06,d*.54,screen);for(let i=0;i<3;i++)b(-w*.18,.9,z+(i-1)*d*.12,w*.3,.01,.035,light);break
 case 'matrix':
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)b((i-1.5)*w*.19,.7,z+(j-1.5)*d*.17,w*.14,.34,d*.12,(i+j)%3===0?M.red:black);break
 case 'actuator':
  b(0,.96,z,w*.7,.95,d*.6,M.blue);cyl(root,Math.min(w,d)*.19,.4,metal,0,1.56,z);break
 case 'terminal':
  chip(-w*.13,z,.7);b(w*.28,.83,z,w*.3,.63,d*.55,M.blue);for(let i=0;i<3;i++)cyl(root,.10,.06,metal,w*.28,1.16,z+(i-1)*d*.16,12);break
 default: chip();b(w*.3,.61,z,w*.14,.27,d*.25,metal)
 }
 label(root,part.label, w*.92,.25,0,.49,d*.29,'#f3f6e9')
 if(adapter){
  b(0,.55,d*.4,.88,.25,.34,black)
  for(let i=0;i<3;i++) b((i-1)*.25,.72,d*.4,.09,.22,.09,[M.red,M.gold,M.black][i])
 }
 return root
}
export function adapterPins(part,item){
 const angle=item.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),z=part.depth*.4
 return [-.25,0,.25].map(x=>new T.Vector3(item.x+x*c+z*s,.83,item.z-x*s+z*c))
}
