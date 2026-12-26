import * as T from 'three';
import {V} from './hardware.js';
import {M,mat,box,add,label} from './components/kit.js';
import {categories} from './data.js';
export function loom(scene,hw,outputs=[]){
 const m=hw.models,group=new T.Group(),routes={},reserved=new Set(),rows=hw.rows;
 scene.add(group);
 const red=0xff3025,black=0x161625,cyan=0x00c0f0,yellow=0xffab00,green=0x44ef9c;
 function pin(r,i){const h=rows[r][i];reserved.add(h.id);return h.point}
 const shift=(p,x=0,y=0,z=0)=>p.clone().add(V(x,y,z));
 const rev=a=>a.slice().reverse();
 function socket(p,axis='y'){
  const plug=box(group,.174,.47,.174,M.black,...p.toArray(),.018);
  if(axis==='y')plug.position.y+=.2;
  if(axis==='x'){plug.rotation.z=Math.PI/2;plug.position.x+=.085}
  if(axis==='z'){plug.rotation.x=Math.PI/2;plug.position.z+=.085}
 }
 function wire(points,color,r=.055){
  const spline=new T.CatmullRomCurve3(points,false,'centripetal'),n=Math.max(50,points.length*11);
  add(group,new T.TubeGeometry(spline,n,r,7,false),mat(color,.36));
  return spline.getSpacedPoints(n)
 }
 function lead(a,b,color,mid=[],axis='y'){
  socket(a,axis);socket(b);
  return wire([a,shift(a,...(axis==='y'?[0,.53]:axis==='x'?[.38,0]:[0,0,.38])),...mid,shift(b,0,.56),b],color);
 }
 const ard=V(-9.28,2.3,-7.5),digital=i=>V(-10+.12476*(32.48-2.54*i-(i>7?1.52:0)),2.05,-10.51),analog=i=>V(-10+.12476*(17.34+2.54*i),2.05,-4.48);
 const usb=V(-14.65,1.67,-8.91),port=V(-16.5,.35,-8.98);
 box(group,.56,.19,.53,M.black,-16.29,.35,-8.98);box(group,.68,.84,.97,M.black,-14.92,1.67,-8.91);
 routes.usb=[...wire([port,V(-15.86,.35,-8.98),V(-15.58,.39,-9.5),V(-15.9,.6,-11.24),V(-15.68,1.02,-12.7),V(-15.15,1.36,-12.62),V(-15.6,1.69,-9.32),V(-15.43,1.67,-8.91),usb],0x202333,.118),ard];
 const fuse=lead(V(-9.1,2.05,-4.48),V(-19.03,.47,-1.6),red,[V(-10.23,2,-2.83),V(-16.7,.44,-2.88),V(-18.63,.44,-2.59)]);
 const sw=lead(V(-21.74,.46,-1.6),V(-23.5,.31,3),red,[V(-23.94,.37,-1.63),V(-24,.4,2.22)]);
 const hot=lead(V(-22.5,.32,3),pin(1,0),red,[V(-21.4,.48,.06),V(-20.45,1.62,-.1)]);
 const ground=lead(V(-8.79,2.05,-4.48),pin(0,1),black,[V(-9.8,2.17,-2.46),V(-16.82,.75,-1.88),V(-18.34,1.61,-.71)]);
 const bridge=[];for(let r=0;r<2;r++)bridge[r]=lead(pin(r,24),pin(r,25),r?red:black,[], 'y');
 const bus=[ard,...fuse,...sw,...hot,...bridge[1]];
 const disp=m.display.ports;
 function harness(a,b,color,i){
  const z=-2.02+i*.21;
  return lead(a,b,color,[V(a.x+.51,2.25,z),V(-4.13,.92,z),V(1.49,.82,z),V(3.58,b.y+.6,b.z-.61)])
 }
 const screen=harness(analog(4),disp.SDA,cyan,2);harness(analog(5),disp.SCL,yellow,3);
 for(let i=0;i<2;i++)lead(pin(1-i,48),i?disp.GND:disp.VCC,i?black:red,[V(.83,1.08,.23+i*.19),V(3.42,2.34,disp.VCC.z+i*.3)]);
 function finish(route){return [...route,ard,...screen,m.display.center.clone()]}
 const sensors=[
 ['ultrasonic',-1.5,.91,-7.34,.271,'z',digital(8),digital(9)],
 ['flame',7.02,.85,-10.5,.224,'x',analog(0),digital(2)],
 ['sound',13.32,.81,-10.5,.231,'x',analog(1),digital(3)],
 ['smoke',17.5,2.17,-7.87,.461,'y',analog(2),digital(4)],
 ['buzzer',20.155,1.41,-6.19,.217,'y',digital(5),digital(6)]];
 sensors.forEach(([key,x,y,z,pitch,axis,sig,aux],i)=>{
  const pins=Array.from({length:4},(_,j)=>axis==='x'||key==='buzzer'?V(x,y,z+(j-1.5)*pitch):V(x+(j-1.5)*pitch,y,z));
  const paths=pins.map((p,j)=>{
   const power=j===0||j===3,negative=j===3;
   const dest=power?pin(1-negative,30+i*4):j===1?sig:aux;
   const lane=power?-3.09+(negative?.13:0)+i*.123:-4.87+i*.32+(j===2?.15:0);
   const offset=(j-1.5)*.16,dx=axis==='x'?x+.93-offset:p.x;
   const mid=[V(dx,axis==='y'?y+.54:.71,z+1.04),V(dx,.54,lane-.58),V(dx-.79,.49,lane)];
   if(power)mid.push(V(dest.x+.86,1.04,lane),V(dest.x,2.01,-.76));
   else if(dest.z< -9)mid.push(V(-3.76,.53,lane),V(-4.44,.62,lane-.8),V(-4.44+offset,1.3,-11.52),V(-5.17,2.1,-12.34+offset),V(dest.x,2.57,-11.83));
   else mid.push(V(-4.29,.77,lane),V(-5.45,2.62,-3.33+offset));
   if(mid[3].x<mid[2].x-4){
    mid.splice(3,0,V(mid[2].x-1,.49,lane),V(mid[3].x+1,.49,lane))
   }
   return lead(p,dest,[red,green,yellow,black][j],mid,axis)
  });
  routes[key]=finish([...bus,...rev(paths[0]),shift(m[key].center,0,.67),...paths[1]]);
 });
 for(const x of [2.7,9.85,14.98]){
  const z0=-4.55+(x>5?.32:0)+(x>12?.32:0),z1=-2.38;
  box(group,.24,.18,z1-z0+.45,M.black,x,.29,(z0+z1)/2);
  box(group,.19,.085,z1-z0+.46,M.alu,x,.61,(z0+z1)/2);
  for(const z of [z0-.19,z1+.18]) box(group,.19,.47,.085,M.alu,x,.42,z);
 }
 const drive=lead(digital(10),pin(3,53),0xb05cff,[V(-5.27,3.03,-12.39),V(-4.79,1.49,-10.73),V(-4.25,.92,-3),V(-3.62,2.36,.43)]);
 const sink=lead(pin(3,59),pin(0,49),black);
 routes.led=finish([ard,...drive,pin(4,53),m.resistor.center,pin(4,58),pin(5,58),m.led.center,pin(5,59),...sink,...rev(bridge[0]),...rev(ground)]);
 // Eight-channel patch strip with a shared serial return to the controller.
 box(group,20.2,.25,.64,mat(0x003e47),-10,.31,7.44);
 const serial=lead(V(-.27,.45,7.43),analog(3),0x9f76ff,[V(1.22,.54,7.42),V(1.66,.59,6.25),V(1.66,.57,-.39),V(.81,.62,-1.26),V(-5,.78,-1.26),V(-6.26,2.39,-2.73)]);
 routes.patch=outputs.map(({point:p},i)=>{
  const dest=V(p.x,.45,7.44);
  label(group,categories[i].code,1.55,.34,p.x+.81,.45,7.43,'#edfdf9');
  return [...lead(p,dest,categories[i].color,[V(p.x,2.02,6.46),V(p.x,1.25,7.13)]),...serial,ard]
 });
 routes.return=lead(digital(7),V(-19.76,.36,12.8),0x193345,[V(-8.38,2.9,-11.43),V(-13.44,1.52,-12.5),V(-15.06,.65,-11.42),V(-15.32,.61,-4.65),V(-16.96,.54,-3.28),V(-22.19,.69,-2.61),V(-24.96,.51,-1.33),V(-24.91,.42,9.93),V(-23.26,.45,12.48)])
 const tail=V(-19.91,.38,12.8),ret=V(-8.54,2.05,-4.48);
 socket(ret);
 routes.returnPath=[...wire([tail,V(-21.14,.38,12.8),V(-21.8,.38,12.17),V(-21.8,.38,5.94),V(-21.8,.38,2.13),V(-21.56,.38,1.22),V(-20.73,.38,.02),V(-19.34,.38,-.42),V(-16.76,.38,-.71),V(-11.24,.38,-.8),V(-9.7,.64,-1.08),V(-8.58,2.55,-3.35),V(-8.54,2.57,-4.48),ret],0x182834,.095),ard];
 return {routes,group,reserved}
}
