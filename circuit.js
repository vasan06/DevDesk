import * as T from 'three';
import {categories} from './data.js';
import {SoftwareRenderer} from './software.js';
const $=id=>document.getElementById(id); let canvas=$('scene'), software=null;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const scene=new T.Scene();scene.background=new T.Color('#dce3e4');scene.fog=new T.Fog('#dce3e4',45,85);
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){const replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;software=new SoftwareRenderer(canvas);}
if(renderer){renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;}
const camera=new T.PerspectiveCamera(39,innerWidth/innerHeight,.1,110);
const light=new T.HemisphereLight(0xf5fbff,0x8f9a91,2.55);scene.add(light);
const sun=new T.DirectionalLight(0xfff4df,3.1);sun.position.set(-9,18,-6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-15;sun.shadow.camera.right=15;sun.shadow.camera.top=13;sun.shadow.camera.bottom=-13;sun.shadow.normalBias=.024;sun.shadow.bias=-.00025;scene.add(sun);
const fill=new T.DirectionalLight(0xd9f0ff,.95);fill.position.set(7,9,12);scene.add(fill);
const material=(color,roughness=.55,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
const M={white:material(0xe6e6df,.54),edge:material(0xcccec6,.65),black:material(0x182023,.65),dark:material(0x303739,.55),metal:material(0xa6adb0,.28,.8),steel:material(0xc8cdd0,.28,.65),gold:material(0xc1a362,.35,.76),hole:material(0x353d3c,.83),blue:material(0x147d90,.48),green:material(0x287b63,.55),pcb:material(0x285c67,.5),print:new T.MeshBasicMaterial({color:0xd7e4df})};
const mesh=(g,m,x=0,y=0,z=0,parent=scene,shadow=true)=>{let a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=shadow;a.receiveShadow=true;parent.add(a);return a;};
const box=(x,y,z,w,h,d,m,parent=scene,sh=true)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent,sh);
const cyl=(x,y,z,r,h,m,parent=scene,r2=r,rad=20)=>mesh(new T.CylinderGeometry(r,r2,h,rad),m,x,y,z,parent);
function rounded(x,y,z,w,h,d,r,m,parent=scene){
  const s=new T.Shape();let a=-w/2,b=-d/2,c=w/2,q=d/2;
  s.moveTo(a+r,b);s.lineTo(c-r,b);s.quadraticCurveTo(c,b,c,b+r);s.lineTo(c,q-r);s.quadraticCurveTo(c,q,c-r,q);s.lineTo(a+r,q);s.quadraticCurveTo(a,q,a,q-r);s.lineTo(a,b+r);s.quadraticCurveTo(a,b,a+r,b);
  const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:6});g.rotateX(-Math.PI/2);g.translate(0,-h/2,0);
  return mesh(g,m,x,y,z,parent);
}
function texCanvas(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;let ctx=c.getContext('2d');draw(ctx,w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
function decal(x,y,z,w,d,draw,parent=scene){let t=texCanvas(Math.ceil(w*220),Math.ceil(d*220),draw),m=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});let o=mesh(new T.PlaneGeometry(w,d),m,x,y,z,parent,false);o.rotation.x=-Math.PI/2;return o}
function label(str,x,y,z,w,d,opts={},parent=scene){return decal(x,y,z,w,d,(c,W,H)=>{c.clearRect(0,0,W,H);c.fillStyle=opts.bg||'transparent';if(opts.bg)c.fillRect(0,0,W,H);c.font=(opts.weight||'600')+' '+Math.round(H*(opts.scale||.52))+'px '+(opts.font||'monospace');c.textAlign=opts.align||'center';c.textBaseline='middle';c.fillStyle=opts.color||'#455453';c.fillText(str,opts.align==='left'?6:W/2,H/2,W-7);},parent);}
const pickables=[];const pick=(o,type,id,tooltip)=>{o.userData={type,id,tooltip};pickables.push(o);return o};
function hiddenHit(x,y,z,w,h,d,type,id,tooltip){const o=box(x,y,z,w,h,d,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),scene,false);o.visible=true;return pick(o,type,id,tooltip);}
function screw(x,y,z,r=.12,parent=scene){cyl(x,y,z,r,.07,M.steel,parent);box(x,y+.041,z,r*1.35,.008,.022,M.dark,parent,false);box(x,y+.041,z,.022,.008,r*1.35,M.dark,parent,false);}
function tube(points,r,m,parent=scene){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),36,r,8,false),m,0,0,0,parent);}
function pcbTrace(points,parent=scene){return tube(points,.015,material(0xc0b678,.65,.2,{transparent:true,opacity:.52}),parent)}
// Workbench, anodised electronics tray, and anti-static mat.
const deskTex=texCanvas(1024,1024,(c,w,h)=>{c.fillStyle='#cdd6d7';c.fillRect(0,0,w,h);let seed=923;for(let i=0;i<19000;i++){seed=(seed*16807)%2147483647;let x=seed%w;seed=seed*16807%2147483647;let y=seed%h;c.fillStyle=i%3?'#aab6b718':'#ffffff2c';c.fillRect(x,y,i%6+1,1);}});deskTex.wrapS=deskTex.wrapT=T.RepeatWrapping;deskTex.repeat.set(5,5);
box(0,-.52,0,160,.3,160,new T.MeshStandardMaterial({map:deskTex,roughness:.95}),scene,false);
rounded(0,-.30,0,19.9,.36,12.35,.43,material(0x687b80,.64,.26));
rounded(0,-.075,0,19.5,.12,11.95,.30,material(0xa4b4b5,.9));
const matTex=texCanvas(2048,1248,(c,w,h)=>{c.fillStyle='#b9cbcc';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=26){c.strokeStyle=y%130===0?'#98adae57':'#94a9a92b';c.lineWidth=1;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}for(let x=0;x<w;x+=26){c.strokeStyle=x%130===0?'#98adae57':'#94a9a92b';c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}});
let mat=mesh(new T.PlaneGeometry(19.25,11.7),new T.MeshStandardMaterial({map:matTex,roughness:.96}),0,-.007,0,scene,false);mat.rotation.x=-Math.PI/2;
for(let x of [-9.42,9.42])for(let z of [-5.65,5.65])screw(x,.015,z,.12);
label('CIRCUIT / DEVELOPMENT BENCH',-6.9,.008,5.38,4.7,.28,{color:'#536d72',scale:.59,align:'left'});
label('5V DC  •  ESD SAFE',6.8,.008,5.38,4.1,.28,{color:'#536d72',scale:.56});
// solderless breadboard: 30-column groups, physical sockets, rails and centre gap.
const bx=-3.72,bz=.47,bw=8.72,bd=4.75,top=.39;
rounded(bx,.13,bz,bw,.25,bd,.13,M.edge);
rounded(bx,.31,bz,bw-.055,.21,bd-.05,.11,M.white);
box(bx,.421,bz,bw-.22,.018,.16,material(0xb7bbb1,.78));
const rows=[-1.64,-1.38,-.93,-.68,-.43,-.18,.07,.44,.69,.94,1.19,1.44,1.85,2.08];const cols=30, pitch=.266, start=bx-(cols-1)*pitch/2;
const holes=new T.InstancedMesh(new T.BoxGeometry(.115,.009,.115),M.hole,rows.length*cols);const bevelHoles=new T.InstancedMesh(new T.BoxGeometry(.155,.010,.155),material(0xb8bfb7,.8),rows.length*cols);let i=0;const obj=new T.Object3D();
for(let r of rows)for(let c=0;c<cols;c++){obj.position.set(start+c*pitch,.423,bz+r);obj.updateMatrix();bevelHoles.setMatrixAt(i,obj.matrix);obj.position.y=.433;obj.updateMatrix();holes.setMatrixAt(i++,obj.matrix);}
scene.add(bevelHoles,holes);bevelHoles.receiveShadow=true;holes.receiveShadow=true;
for(const [zz,col] of [[bz-1.98,0xd45b58],[bz-1.79,0x438dc3],[bz+1.7,0xd45b58],[bz+2.27,0x438dc3]])box(bx,.428,zz,bw-.59,.009,.036,material(col,.74),scene,false);
for(let n=0;n<cols;n++){if(n%5===0||n===cols-1) label(String(n+1),start+n*pitch,.438,bz-.99,.24,.12,{color:'#737a72',scale:.62});}
label('SOLDERLESS BREADBOARD',bx,.436,bz+2.44,3.7,.19,{color:'#4c5d60',scale:.64});
label('+',bx-bw/2+.17,.438,bz-1.64,.25,.21,{color:'#b84040'});label('−',bx-bw/2+.17,.438,bz-1.38,.25,.21,{color:'#326ca7'});
// Arduino: real PCB outline, connectors, socket rows, chips, oscillators and silkscreen.
function pcbBase(x,z,w,d,color){let g=new T.Group();g.position.set(x,0,z);scene.add(g);for(let a of [-1,1])for(let b of [-1,1]){cyl(a*(w/2-.21),.08,b*(d/2-.21),.12,.16,M.black,g);cyl(a*(w/2-.21),.21,b*(d/2-.21),.12,.045,M.gold,g);screw(a*(w/2-.21),.25,b*(d/2-.21),.083,g);}rounded(0,.18,0,w,.11,d,.12,color,g);return g}
function header(x,z,n,parent,dir=0){let p=new T.Group();p.position.set(x,.25,z);p.rotation.y=dir;parent.add(p);box(0,.115,0,n*.145+.045,.23,.23,M.black,p);for(let u=0;u<n;u++){let xx=(u-(n-1)/2)*.145;box(xx,.238,0,.088,.013,.098,M.gold,p,false);box(xx,.246,0,.052,.009,.063,M.black,p,false);}return p}
function chip(x,z,w,d,parent,pins=8){box(x,.36,z,w,.18,d,M.black,parent);for(let side of [-1,1])for(let i=0;i<pins;i++){box(x+(i-(pins-1)/2)*(w*.85/pins),.26,z+side*(d/2+.048),w*.55/pins,.05,.16,M.steel,parent);}cyl(x-w*.34,.454,z-d*.30,.045,.008,M.dark,parent);}
function usb(x,z,w,d,parent){rounded(x,.42,z,w,.45,d,.025,M.steel,parent);box(x,.42,z-d/2-.009,w*.81,.31,.02,M.black,parent);box(x,.44,z-d/2-.021,w*.57,.095,.014,M.white,parent,false);box(x,.66,z,w*.35,.012,d*.11,M.dark,parent,false)}
function capacitor(x,z,parent,r=.135){cyl(x,.42,z,r,.38,M.dark,parent);cyl(x,.615,z,r*.91,.015,M.steel,parent);box(x,.624,z,r*1.25,.012,.024,M.dark,parent,false);box(x,.624,z,.024,.012,r*1.25,M.dark,parent,false);}
function smds(parent,seed,count,xrng,zrng){for(let j=0;j<count;j++){seed=(seed*16807)%2147483647;let x=(seed/2147483647-.5)*xrng;seed=(seed*16807)%2147483647;let z=(seed/2147483647-.5)*zrng;if(Math.abs(x)<.8&&Math.abs(z)<.65)continue;box(x,.25,z,.14,.055,.085,M.gold,parent,false);box(x,.285,z,.085,.06,.075,j%3?M.black:M.white,parent,false);}}
const ar=pcbBase(-4.63,-3.85,5.06,2.9,M.blue);
usb(-1.96,-.76,.86,.96,ar);rounded(-1.9,.44,.86,.83,.43,.70,.05,M.black,ar);box(-1.9,.44,1.218,.42,.24,.012,M.dark,ar);cyl(-1.9,.44,1.23,.07,.04,M.gold,ar).rotation.x=Math.PI/2;
header(.26,-1.19,18,ar);header(.35,1.19,16,ar);chip(.58,.08,1.72,.72,ar,14);chip(-.92,-.43,.53,.54,ar,5);capacitor(-1.58,.42,ar);capacitor(-1.19,.75,ar,.11);box(-.7,.32,.5,.4,.13,.18,M.steel,ar);
label('ARDUINO',.52,.244,-.6,2.32,.44,{color:'#e6f4ee',scale:.66},ar);label('UNO  /  R3',1.25,.244,.7,1.5,.33,{color:'#e6f4ee'},ar);label('DIGITAL I/O',.4,.244,-1.00,2.3,.18,{color:'#f5f9e8'},ar);label('POWER       ANALOG',.4,.244,.98,2.4,.18,{color:'#f5f9e8'},ar);smds(ar,9123,28,3.6,1.8);
for(let j=0;j<5;j++)pcbTrace([V(-.67,.244,-.82+j*.10),V(-.45,.244,-.82+j*.10),V(-.22,.244,-.5+j*.09),V(.2,.244,-.5+j*.09)],ar);
// Raspberry Pi with metal shield, stacked ethernet ports, USB, GPIO.
const pi=pcbBase(4.65,-3.80,5.2,2.95,M.green);
header(-.22,-1.22,23,pi);header(-.22,-.98,23,pi);label('RASPBERRY PI',-.65,.246,.77,2.4,.28,{color:'#e4f1e7',scale:.64},pi);label('GPIO',-.97,.246,-.76,1.5,.17,{color:'#e5f0e1'},pi);chip(-.5,.02,1.16,.98,pi,10);rounded(-.5,.475,.02,.9,.07,.74,.08,M.steel,pi);label('SoC',-.5,.52,.02,.64,.22,{color:'#4b5656',scale:.65},pi);
for(let j=0;j<2;j++){usb(2.02,-.66+j*.82,.88,.67,pi);box(2.02,.9,-.66+j*.82,.86,.52,.66,M.steel,pi);box(2.02,.9,-1.01+j*.82,.62,.34,.025,material(0x174f8d,.5),pi);}
usb(1.14,.52,.86,1.15,pi);rounded(1.14,.78,.52,.86,.3,1.14,.035,M.metal,pi);usb(-2.15,.75,.63,.48,pi);usb(-1.32,1.13,.55,.48,pi);smds(pi,48271,40,3.5,1.6);chip(-1.64,-.4,.5,.42,pi,4);
// Sensor pods, translucent ultrasonic heads, status LEDs.
const sen=pcbBase(-.6,-3.98,2.08,2.6,M.pcb);label('SENSOR',0,.25,.88,1.7,.28,{color:'#def1e9'},sen);for(let j of [-.52,.52]){cyl(j,.42,-.47,.40,.42,M.steel,sen);cyl(j,.65,-.47,.33,.025,M.dark,sen);cyl(j,.67,-.47,.28,.025,material(0x79858a,.5,.6),sen);for(let k=0;k<8;k++){let a=k*Math.PI/4;box(j+Math.cos(a)*.18,.688,-.47+Math.sin(a)*.18,.025,.012,.025,M.dark,sen,false)}}header(0,.43,4,sen);chip(0,.13,.45,.3,sen,4);
// Power module and push switch.
const powerG=pcbBase(-8.05,-3.55,1.8,2.83,M.black);label('5V DC',0,.244,.97,1.4,.28,{color:'#e1eeeb',scale:.62},powerG);rounded(0,.45,-.79,1.23,.38,.56,.045,M.steel,powerG);box(0,.46,-1.08,.95,.25,.018,M.black,powerG);box(0,.4,.2,.97,.35,.76,material(0x263334,.75),powerG);let rocker=rounded(0,.61,.2,.83,.12,.64,.05,material(0x202b2b,.7),powerG);label('I   O',0,.683,.2,.76,.30,{color:'#e9efde',scale:.60},powerG);let ledMat=material(0x244e39,.24,0,{emissive:0x05fa5c,emissiveIntensity:0});cyl(.51,.39,.87,.095,.26,ledMat,powerG);mesh(new T.SphereGeometry(.095,18,12,0,Math.PI*2,0,Math.PI/2),ledMat,.51,.52,.87,powerG);
const pLight=new T.PointLight(0x3cff75,0,2);pLight.position.set(-7.54,.8,-2.68);scene.add(pLight);
const boardLedMat=material(0x37523d,.23,0,{emissive:0x20ff83,emissiveIntensity:0});cyl(-7.3,.63,-.92,.14,.30,boardLedMat);mesh(new T.SphereGeometry(.14,20,12,0,Math.PI*2,0,Math.PI/2),boardLedMat,-7.3,.78,-.92);for(let s of [-1,1])box(-7.3+s*.07,.49,-.92,.035,.18,.035,M.steel);
hiddenHit(-8.05,.6,-3.35,1.6,.8,1.27,'power',0,'Power switch · 5V DC');
label('POWER',-8.05,.012,-1.8,1.6,.25,{color:'#3d5256',scale:.64});
// Data/power patch cables that stay connected.
function cable(ps,color,r=.064){return tube(ps.map(p=>V(...p)),r,material(color,.38));}
cable([[-7.65,.37,-2.51],[-7.88,1.14,-1.93],[-7.82,.87,-1.44],[-7.55,.46,-1.19]],0xd84c43);
cable([[-8.23,.37,-2.51],[-8.52,1.19,-1.22],[-7.98,.8,-.95],[-7.30,.46,-.91]],0x252f33);
cable([[-3.52,.53,-2.72],[-3.18,1.15,-2.34],[-2.65,.87,-2.07],[-2.60,.45,-1.17]],0x4b788b);
cable([[4.15,.53,-2.61],[3.78,1.07,-2.2],[3.31,.65,-1.88],[2.55,.55,-1.62]],0x233a42);
cable([[4.38,.53,-2.61],[4.05,.99,-2.2],[3.57,.73,-1.88],[2.8,.55,-1.62]],0xe7c14e);
// OLED display module, physical glass bezel and screen texture.
const ox=4.82,oz=.88,ow=7.28,od=4.66;
rounded(ox,.12,oz,ow,.22,od,.16,M.green);rounded(ox,.34,oz,ow-.26,.24,od-.27,.12,material(0x203036,.5));
for(let xx of [ox-ow/2+.22,ox+ow/2-.22])for(let zz of [oz-od/2+.22,oz+od/2-.22])screw(xx,.475,zz,.12);
const screenW=ow-0.64,screenD=od-0.91,screenZ=oz-.06;
rounded(ox,.475,screenZ,screenW+.12,.08,screenD+.13,.09,material(0x090e13,.27,.12));
const oled=document.createElement('canvas');oled.width=1600;oled.height=915;const ctx=oled.getContext('2d');const screenTex=new T.CanvasTexture(oled);screenTex.colorSpace=T.SRGBColorSpace;screenTex.anisotropy=8;
let screen=mesh(new T.PlaneGeometry(screenW,screenD),new T.MeshBasicMaterial({map:screenTex}),ox,.526,screenZ);screen.rotation.x=-Math.PI/2;screen.castShadow=false;pick(screen,'screen',0,'OLED · click to inspect');
label('OLED   •   I²C   •   PORTFOLIO TERMINAL',ox,.47,oz+od/2-.23,ow-.95,.18,{color:'#bacbc4',scale:.63});
for(let i=0;i<4;i++){let x=ox-1.58+i*.24;cyl(x,.54,oz-od/2+.1,.058,.12,M.gold);}
// soldered PCB trace pattern around display
for(let j=0;j<4;j++)box(ox+ow/2-.13,.25,oz-.50+j*.24,.032,.014,.17,M.gold,scene,false);
function physicalButton(x,z,caption,type){rounded(x,.17,z,.61,.29,.55,.055,M.black);rounded(x,.35,z,.48,.1,.43,.05,M.dark);label(caption,x,.405,z,.45,.28,{color:'#e0eae7',scale:.64});hiddenHit(x,.4,z,.72,.55,.68,type,0,caption);}
physicalButton(ox-1.16,3.72,'PREV','prev');physicalButton(ox,3.72,'NEXT','next');physicalButton(ox+1.16,3.72,'VIEW','screen');
label('OLED CONTROLS',ox,.012,4.15,3.0,.25,{color:'#516669',scale:.59});
// jumper leads: actual metal pins and animated curved insulated wire geometries.
const wires=[], sockets=[];
for(let j=0;j<categories.length;j++){
 const cat=categories[j],x=start+(1+j*4)*pitch;const sx=x-.02,sz=bz-.18,tz=bz+1.44,loose=3.37;
 let m=material(new T.Color(cat.color),.33);let pulseM=new T.MeshBasicMaterial({color:new T.Color(cat.color).lerp(new T.Color(0xffffff),.8),transparent:true,opacity:0});
 let conn=new T.Group();scene.add(conn);let tip=cyl(0,.03,0,.037,.24,M.gold,conn,.032,12);let grip=rounded(0,.24,0,.205,.37,.205,.028,M.black,conn);let topcap=rounded(0,.44,0,.21,.09,.21,.023,m,conn);let ring=cyl(0,.16,0,.10,.035,m,conn);let hit=box(0,.26,0,.53,.63,.53,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),conn,false);pick(hit,'wire',j,'Connect '+cat.label+' jumper');pick(grip,'wire',j,'Connect '+cat.label+' jumper');
 let source=rounded(sx,.60,sz,.20,.34,.20,.023,M.black);cyl(sx,.82,sz,.073,.10,m);
 let socket=cyl(x,.45,tz,.105,.024,m);cyl(x,.465,tz,.054,.028,M.hole);sockets.push(hiddenHit(x,.55,tz,.51,.32,.45,'socket',j,'Socket · '+cat.label));
 let wire=mesh(new T.TubeGeometry(new T.LineCurve3(V(sx,.85,sz),V(x,.54,loose)),24,.065,8,false),m);pick(wire,'wire',j,'Connect '+cat.label+' jumper');
 let signal=mesh(new T.SphereGeometry(.10,12,10),pulseM,0,0,0,scene,false);signal.visible=false;
 let nameTag=label(cat.code,x,.016,4.0,.98,.30,{bg:'#e9eeeb',color:'#2e3f40',scale:.63});nameTag.material.depthWrite=false;
 box(x,.021,3.79,.75,.014,.065,m,scene,false);
 let hitlabel=hiddenHit(x,.14,4.0,.95,.30,.53,'wire',j,'Connect '+cat.label+' jumper');
 let pos=V(x,.055,loose);conn.position.copy(pos);
 wires.push({cat,j,sx,sz,x,tz,loose,m,conn,wire,signal,curve:null,pos:pos.clone(),goal:pos.clone(),source,pulseM,active:false,drag:false,last:new T.Vector3(99,99,99)});
}
function rebuild(w){if(w.last.distanceTo(w.pos)<.006)return;w.last.copy(w.pos);let p=w.pos,dx=p.x-w.sx, dz=p.z-w.sz;
 w.curve=new T.CatmullRomCurve3([V(w.sx,.83,w.sz),V(w.sx,.98,w.sz+.11),V(w.sx+dx*.25,1.37,w.sz+dz*.38),V(p.x-dx*.12,Math.max(p.y+.85,.85),p.z-.28),V(p.x,p.y+.46,p.z)]);
 w.wire.geometry.dispose();w.wire.geometry=new T.TubeGeometry(w.curve,30,.061,9,false);w.conn.position.copy(p);
}
for(const w of wires)rebuild(w);
// Extra laboratory hardware and visual detailing: resistor, ceramic capacitor, test pads.
for(let k=0;k<4;k++){let x=-8.8+k*.48,z=1.62;
 tube([V(x-.17,.08,z),V(x-.17,.19,z),V(x+.17,.19,z),V(x+.17,.08,z)],.025,M.steel);
 let r=mesh(new T.CylinderGeometry(.09,.09,.22,16),material(0xc7b28b,.61),x,.19,z);r.rotation.z=Math.PI/2;
 for(let [idx,col] of [0x996142,0x2a2927,0xbb4e41,0xcbaa52].entries()){let q=mesh(new T.CylinderGeometry(.093,.093,.023,16),material(col,.63),x-.07+idx*.05,.19,z);q.rotation.z=Math.PI/2;}
}
label('RESISTORS',-8.07,.012,2.10,1.8,.23,{color:'#52666a',scale:.60});
for(let n=0;n<3;n++){let x=-8.5+n*.48;let led=material([0xe9574e,0xe8b03e,0x4a9fbf][n],.24);cyl(x,.21,2.77,.13,.24,led);mesh(new T.SphereGeometry(.13,16,12,0,Math.PI*2,0,Math.PI/2),led,x,.33,2.77);for(let s of [-1,1])box(x+s*.06,.07,2.77,.025,.15,.025,M.steel)}
label('LED INDICATORS',-8.08,.012,3.18,1.8,.23,{color:'#52666a',scale:.6});
// Simulation state and OLED firmware
let powered=false,bootUntil=0,active=-1,page=0,typedAt=0,transferAt=0,viewMode='overview',focusAttempt=false,zoomFactor=1,azimuth=0,tilt=0,dragOrbit=false,currentHint='initial',lastDraw='',lastUpdate=performance.now(),dragging=null,down=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let currentTarget=V(0,0,0),targetGoal=V(0,0,0),currentDistance=26,distanceGoal=26,currentAz=0,currentElevation=1.27,goalElev=1.27;
const btns=categories.map((cat,j)=>{let b=document.createElement('button');b.className='wireBtn';b.style.setProperty('--wire',cat.color);b.innerHTML='<i></i>'+cat.label+' <span class="key">'+(j+1)+'</span>';b.title='Connect '+cat.label+' jumper';b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>connect(j));$('wirebar').append(b);return b;});
function fitDistance(width,height){const aspect=innerWidth/innerHeight,tan=Math.tan(camera.fov*Math.PI/360);return Math.max(width/(2*tan*aspect),height/(2*tan));}
function recam(){if(viewMode==='oled'){targetGoal.set(ox,.44,screenZ);distanceGoal=fitDistance(7.8,5.65)*zoomFactor;goalElev=1.45;}
else if(viewMode==='workbench'){targetGoal.set(0,.12,.2);distanceGoal=fitDistance(21.8,13.0)*zoomFactor;goalElev=1.17;}
else if(viewMode==='power'){targetGoal.set(-6.05,.15,-2.3);distanceGoal=fitDistance(9.7,6.2)*zoomFactor;goalElev=1.15;}
else{targetGoal.set(0,0,.0);distanceGoal=fitDistance(21.6,13.5)*zoomFactor;goalElev=1.38;}
distanceGoal*=innerWidth<650?1.05:1.02;
}
function setView(mode){viewMode=mode;zoomFactor=1;azimuth=0;tilt=0;recam();$('viewText').textContent=mode==='oled'?'OLED':mode==='overview'?'Overview':mode==='power'?'Power':'Workbench';$('view').setAttribute('aria-label','Camera view: '+mode);}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer?.setSize(innerWidth,innerHeight,false);software?.setSize(innerWidth,innerHeight);recam();}
window.addEventListener('resize',resize);resize();currentTarget.copy(targetGoal);currentDistance=distanceGoal;currentElevation=goalElev;
function hint(main,sub,icon='↧'){$('hintText').textContent=main;$('hintSub').textContent=sub;$('hintIcon').textContent=icon;}
function setPower(on){powered=on;bootUntil=on?performance.now()+1150:0;typedAt=performance.now();lastDraw='';$('powerDot').classList.toggle('on',on);$('powerState').textContent=on?'Power on':'Power off';$('power').setAttribute('aria-pressed',String(on));
 ledMat.emissiveIntensity=on?2.2:0;ledMat.color.set(on?0x45ef6c:0x244e39);boardLedMat.emissiveIntensity=on?1.65:0;boardLedMat.color.set(on?0x32d660:0x37523d);pLight.intensity=on?1.45:0;rocker.rotation.x=on?-.17:.17;
 if(on){if(active>=0){transferAt=bootUntil;typedAt=bootUntil+550;}hint('Board powered · connect a jumper.','Drag a colored end into its matching socket, or click the lead.','⌁');setView('workbench');}
 else{hint('Power disconnected.','Switch on the 5V supply to wake the OLED.','⏚');setView('overview');}
 syncUI();
}
function connect(j,force=false){if(!powered){setView('power');hint('No power. Activate the 5V switch first.','Click the power supply switch or press P.','⏚');return;}
 if(active===j&&!force){wires[j].active=false;wires[j].goal.set(wires[j].x,.055,wires[j].loose);active=-1;page=0;typedAt=performance.now();hint('Jumper disconnected.','Connect another wire to explore the portfolio.','⌁');}
 else{
  for(let w of wires){w.active=(w.j===j);w.goal.set(w.x,w.active?.43:.055,w.active?w.tz:w.loose);}
  active=j;page=0;transferAt=Math.max(performance.now(),bootUntil);typedAt=transferAt+650;hint(categories[j].label+' connected · transmitting data.','Click the OLED for a closer view. Click the same lead to disconnect.','⌁');
  if(innerWidth<650)setView('oled');else if(viewMode==='power'||viewMode==='overview')setView('workbench');
 }
 lastDraw='';syncUI();
}
function changePage(delta){if(!powered||active<0)return;const next=page+delta;if(next<0||next>=categories[active].pages.length)return;page=next;typedAt=performance.now()+60;lastDraw='';syncUI();}
function syncUI(){
 for(let j=0;j<btns.length;j++){btns[j].classList.toggle('active',j===active&&powered);btns[j].setAttribute('aria-pressed',String(powered&&j===active));}
 const show=powered&&active>=0;let num=show?categories[active].pages.length:0;$('pager').classList.toggle('show',show&&num>1);$('prev').disabled=page<=0;$('next').disabled=page>=num-1;$('pageInfo').textContent=(page+1)+' / '+num;
 const links=$('links');links.innerHTML='';if(show){let p=categories[active].pages[page];let data=p.links||(p.link?[['View project on GitHub',p.link]]:[]);for(const [txt,href] of data){const a=document.createElement('a');a.textContent=txt;a.href=href;a.target='_blank';a.rel='noopener noreferrer';links.append(a);}}links.classList.toggle('show',links.children.length>0);
 const p=show?categories[active].pages[page]:null;$('live').textContent=p?p.heading+'. '+p.lines.join('. '):powered?'Board powered. Select a jumper.':'Board powered off.';
 if($('fallback').style.display==='block')updateRead();
}
function reset(){for(let w of wires){w.goal.set(w.x,.055,w.loose);w.active=false;w.drag=false;}active=-1;page=0;setPower(false);hint('Scroll to approach the circuit.','Drag the empty workbench to orbit · click power or the board switch.','↧');focusAttempt=false;syncUI();}
function updateRead(){const p=powered&&active>=0?categories[active].pages[page]:null;$('fallbackTitle').textContent=p?p.heading:'OLED terminal';$('fallbackBody').textContent=p?p.sub+'\n\n'+p.lines.join('\n'):powered?'Board online. Select a colored jumper to display portfolio information.':'Switch on the circuit using Power off, then select a colored jumper.';$('fallbackLinks').innerHTML='';if(p){for(const [name,href] of p.links||(p.link?[['View project on GitHub',p.link]]:[])){let a=document.createElement('a');a.textContent=name;a.href=href;a.target='_blank';a.rel='noopener noreferrer';$('fallbackLinks').append(a);}}}
function toggleRead(){$('fallback').style.display=$('fallback').style.display==='block'?'none':'block';updateRead();}
$('power').onclick=()=>setPower(!powered);$('view').onclick=()=>setView(viewMode==='overview'?'workbench':viewMode==='workbench'?'oled':'overview');$('reset').onclick=reset;$('read').onclick=toggleRead;$('fallbackClose').onclick=()=>$('fallback').style.display='none';$('prev').onclick=()=>changePage(-1);$('next').onclick=()=>changePage(1);
function drawOLED(now){
 const W=oled.width,H=oled.height,boot=powered&&now<bootUntil,transmit=powered&&active>=0&&now<typedAt&&!boot,blink=Math.floor(now/500)%2;
 let p=active>=0?categories[active].pages[page]:null,full=p?[p.heading,p.sub,...p.lines]:[],total=full.reduce((a,s)=>a+s.length,0);
 let count=powered&&!boot&&!transmit&&p?(reduced?total:Math.min(total,Math.floor(Math.max(0,now-typedAt)/12))):0;
 let key=[powered,boot,transmit,active,page,count,blink,boot?Math.floor((now-bootUntil)/100):0].join('/');if(key===lastDraw)return;lastDraw=key;
 ctx.fillStyle=powered?'#061a20':'#0b1114';ctx.fillRect(0,0,W,H);
 if(!powered){let gr=ctx.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#1f292c');gr.addColorStop(.42,'#0c1318');gr.addColorStop(1,'#142024');ctx.fillStyle=gr;ctx.fillRect(0,0,W,H);ctx.strokeStyle='#263336';ctx.lineWidth=3;ctx.strokeRect(10,10,W-20,H-20);screenTex.needsUpdate=true;return;}
 // OLED phosphor render with subtle scan grid
 let grad=ctx.createRadialGradient(W*.5,H*.45,55,W*.5,H*.45,W*.82);grad.addColorStop(0,'#0e2830');grad.addColorStop(1,'#06151b');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#baf7eb';ctx.font='600 32px monospace';ctx.fillText('CIRCUIT.OS',65,70);ctx.font='500 24px monospace';ctx.textAlign='right';ctx.fillStyle='#72d6a2';ctx.fillText('●  5.00 V   ONLINE',W-65,70);ctx.textAlign='left';ctx.strokeStyle='#2c5b61';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(65,99);ctx.lineTo(W-65,99);ctx.stroke();
 if(boot){ctx.fillStyle='#8cf4be';ctx.font='600 65px monospace';ctx.fillText('BOOTING...',65,245);ctx.fillStyle='#97dfd8';ctx.font='38px monospace';ctx.fillText('Initialising I/O and display',65,335);let f=Math.max(0,1-(bootUntil-now)/1150);ctx.fillStyle='#183b41';ctx.fillRect(65,440,W-130,26);ctx.fillStyle='#62e6ae';ctx.fillRect(65,440,(W-130)*f,26);}
 else if(transmit){ctx.fillStyle=categories[active].color;ctx.font='600 59px monospace';ctx.fillText('SIGNAL RECEIVED',65,280);ctx.font='38px monospace';ctx.fillStyle='#b0e5e3';ctx.fillText('Reading '+categories[active].label.toUpperCase()+' channel...',65,374);ctx.fillStyle='#24525b';ctx.fillRect(65,490,W-130,22);ctx.fillStyle=categories[active].color;ctx.fillRect(65,490,(W-130)*Math.min(1,(now-transferAt)/650),22);}
 else if(active<0){ctx.fillStyle='#77edb9';ctx.font='600 70px monospace';ctx.fillText('SYSTEM READY',65,250);ctx.fillStyle='#c2ebe4';ctx.font='43px monospace';ctx.fillText('Awaiting input_',65,340);ctx.font='36px monospace';ctx.fillStyle='#92c2c1';ctx.fillText('Connect a coloured jumper',65,490);ctx.fillText('to its corresponding port.',65,550);ctx.fillStyle='#70d29f';ctx.font='30px monospace';ctx.fillText('8 CHANNELS  /  I²C DISPLAY',65,710);}
 else{
 let remaining=count;let pts=full.map(s=>{let a=s.slice(0,Math.max(0,remaining));remaining-=s.length;return a;});
 const cat=categories[active];ctx.fillStyle=cat.color;ctx.font='600 30px monospace';ctx.fillText('CH '+String(active+1).padStart(2,'0')+' / '+cat.code,65,160);
 let headSize=pts[0].length>26?49:59;ctx.font='700 '+headSize+'px monospace';ctx.fillStyle='#d8fff5';ctx.fillText(pts[0],65,248,W-130);
 ctx.font='600 32px monospace';ctx.fillStyle=cat.color;ctx.fillText(pts[1],65,312,W-130);
 ctx.strokeStyle='#22484e';ctx.beginPath();ctx.moveTo(65,352);ctx.lineTo(W-65,352);ctx.stroke();
 ctx.font='42px monospace';ctx.fillStyle='#c0f0e9';let lastY=422;
 for(let n=2;n<pts.length;n++){lastY=422+(n-2)*78;ctx.fillText(pts[n],65,lastY,W-130);}
 if(count<total&&blink){const k=Math.max(0,pts.findLastIndex(s=>s.length>0));let x=65;if(k>=2){ctx.font='42px monospace';x+=ctx.measureText(pts[k]).width;ctx.fillStyle=cat.color;ctx.fillRect(Math.min(x+3,W-80),422+(k-2)*78-37,19,44);} }
 ctx.fillStyle='#77c1bd';ctx.font='29px monospace';ctx.fillText('CONNECTED',65,833);ctx.textAlign='right';ctx.fillText((page+1)+' / '+cat.pages.length,W-65,833);ctx.textAlign='left';
 }
 // scanlines are subtle enough to preserve readability
 ctx.fillStyle='rgba(0,0,0,0.065)';for(let y=0;y<H;y+=6)ctx.fillRect(0,y,W,1);
 screenTex.needsUpdate=true;
}
// Mouse, touchscreen and keyboard interactions.
const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(V(0,1,0),-.22),pt=V();
function rayFrom(e){pointer.x=e.clientX/innerWidth*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;ray.setFromCamera(pointer,camera);}
function hitAt(e){rayFrom(e);let hits=ray.intersectObjects(pickables,false);return hits.find(h=>h.object.userData.type)?.object.userData||null;}
function perform(hit){if(!hit)return;switch(hit.type){case 'power':setPower(!powered);break;case 'wire':case 'socket':connect(hit.id);break;case 'screen':setView(viewMode==='oled'?'workbench':'oled');break;case 'prev':changePage(-1);break;case 'next':changePage(1);break;}}
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;let h=hitAt(e);down={x:e.clientX,y:e.clientY,hit:h,moved:false};if(h?.type==='wire'&&powered){dragging=wires[h.id];dragging.drag=true;}else if(!h)dragOrbit=true;canvas.setPointerCapture(e.pointerId);$('tooltip').style.display='none';});
canvas.addEventListener('pointermove',e=>{
 if(down){let dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(dx,dy)>6)down.moved=true;
 if(dragging&&down.moved){rayFrom(e);if(ray.ray.intersectPlane(plane,pt)){dragging.pos.set(T.MathUtils.clamp(pt.x,-8.4,.8),.2,T.MathUtils.clamp(pt.z,.15,4.4));}canvas.style.cursor='grabbing';return;}
 if(dragOrbit&&down.moved){azimuth-=e.movementX*.005;tilt=T.MathUtils.clamp(tilt+e.movementY*.004,-.65,.15);canvas.style.cursor='grabbing';return;}return;}
 let hit=hitAt(e);canvas.style.cursor=hit?'pointer':'grab';$('tooltip').style.display=hit?'block':'none';if(hit){$('tooltip').textContent=hit.tooltip;$('tooltip').style.left=Math.min(innerWidth-150,e.clientX+14)+'px';$('tooltip').style.top=Math.max(50,e.clientY-35)+'px';}
});
function release(e){if(!down)return;if(dragging){dragging.drag=false;if(down.moved){let near=Math.hypot(dragging.pos.x-dragging.x,dragging.pos.z-dragging.tz)<.93;
 if(near){connect(dragging.j,true);}else {dragging.goal.set(dragging.x,dragging.active?.43:.055,dragging.active?dragging.tz:dragging.loose);hint('Align the pin with its matching socket.','Click a jumper to connect automatically.','⌁');}}
 else perform(down.hit);}
 else if(!down.moved)perform(down.hit);dragging=null;down=null;dragOrbit=false;canvas.style.cursor='grab';}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('pointerleave',()=>$('tooltip').style.display='none');
canvas.addEventListener('wheel',e=>{e.preventDefault();if(!powered&&e.deltaY>0&&!focusAttempt){focusAttempt=true;setView('power');hint('Wake the circuit.','Click the switch on the 5V supply to power the board.','⏚');return;}
 if(!powered&&e.deltaY<0&&viewMode==='power'){focusAttempt=false;setView('overview');return;}
 zoomFactor=T.MathUtils.clamp(zoomFactor*Math.exp(-e.deltaY*.0014),.63,1.6);recam();
},{passive:false});
window.addEventListener('keydown',e=>{if(e.target.tagName==='BUTTON'||e.target.tagName==='A')return;if(e.key.toLowerCase()==='p')setPower(!powered);else if(/^[1-8]$/.test(e.key))connect(Number(e.key)-1);else if(e.key==='ArrowRight')changePage(1);else if(e.key==='ArrowLeft')changePage(-1);else if(e.key==='Escape'){if($('fallback').style.display==='block')$('fallback').style.display='none';else setView('overview');}});
function frame(now){const dt=Math.min(.05,(now-lastUpdate)/1000);lastUpdate=now;const lerp=reduced?1:1-Math.exp(-dt*5.2);
 currentTarget.lerp(targetGoal,lerp);currentDistance=T.MathUtils.lerp(currentDistance,distanceGoal,lerp);currentAz=T.MathUtils.lerp(currentAz,azimuth,lerp);currentElevation=T.MathUtils.lerp(currentElevation,T.MathUtils.clamp(goalElev+tilt,.52,1.54),lerp);let flat=Math.cos(currentElevation)*currentDistance;
 camera.position.set(currentTarget.x+Math.sin(currentAz)*flat,currentTarget.y+Math.sin(currentElevation)*currentDistance,currentTarget.z+Math.cos(currentAz)*flat);camera.lookAt(currentTarget);
 for(let w of wires){if(!w.drag)w.pos.lerp(w.goal,reduced?1:1-Math.exp(-dt*12));rebuild(w);let live=powered&&w.active&&now>bootUntil;w.signal.visible=live;w.pulseM.opacity=live?.9:0;if(live&&w.curve){let t=((now-transferAt)/1200)%1;if(t<0)t=0;w.signal.position.copy(w.curve.getPointAt(t));}}
 drawOLED(now);if(renderer)renderer.render(scene,camera);else if(software)software.render(scene,camera,[currentTarget.x.toFixed(2),currentTarget.z.toFixed(2),currentDistance.toFixed(2),currentAz.toFixed(3),currentElevation.toFixed(3),lastDraw,...wires.map(w=>w.pos.z.toFixed(2)+w.pos.x.toFixed(2)+w.pos.y.toFixed(2)),powered&&active>=0?Math.floor(now/100):0].join('|'));requestAnimationFrame(frame);
}
drawOLED(performance.now());syncUI();requestAnimationFrame(frame);
