import {partNames} from '../shared/catalog.js'
import {speckle} from './engine/grain.js'
import {searchPages} from './reader-search.js'
import {flightFrame} from './engine/flight.js'
import {finishBoard} from './engine/finishes.js'
import {start,editing,current,resolveMedia} from './admin/start'
import {installBuilder} from './engine/builder'
import {applyLayout} from './engine/layout'
import {createRenderer,ULTRA} from './engine/ultra.ts'
import {microphone} from './mic.js'
let mic,hovered,grabbed=false,sonarAudio=false
import {batch,readout,bench} from './detail.js';let annotate;
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {hardware,V} from './hardware.js';import {Wire} from './components/wire.js';import {box,cyl,mat,M,label,add} from './components/kit.js';import {categories} from './data.js';import contacts from './contact-map.json';import {traceBoard,canSnap} from './circuit-graph.js';
const $=id=>document.getElementById(id),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function reader(section=active>=0?active:0){const d=$('portfolio-reader');
 const photo=$('profile-photo');photo.src=resolveMedia(current.profilePhoto||'https://avatars.githubusercontent.com/u/169540789?v=4');photo.onerror=()=>{photo.hidden=true;$('profile-initials').hidden=false};photo.onload=()=>{photo.hidden=false;$('profile-initials').hidden=true};
 $('profile-name').textContent=categories[0]?.pages[0]?.heading||'Keerthivasan R';
 $('profile-role').textContent=categories[0]?.pages[0]?.sub||'Software Systems';
$('reader-tabs').replaceChildren();categories.forEach((c,i)=>{const b=document.createElement('button');b.textContent=c.label;b.setAttribute('aria-pressed',String(i===section));b.onclick=()=>reader(i);$('reader-tabs').append(b)});$('reader-content').replaceChildren();const cat=categories[section]
 let search=$('portfolio-search')
 if(!search){
   search=document.createElement('input')
   search.id='portfolio-search'
   search.type='search'
   search.placeholder='Search all sections'
   search.setAttribute('aria-label',search.placeholder)
   $('reader-tabs').before(search)
   const count=document.createElement('output')
   count.id='match-count'
   search.after(count)
 }
 search.value=''
 search.oninput=()=>{
   const query=search.value.trim()
   const pages=query?searchPages(categories,query):cat.pages
   $('match-count').textContent=query?pages.length+' matches':''
   $('reader-content').replaceChildren()
   for(const p of pages){const s=document.createElement('section'),h=document.createElement('h2'),sub=document.createElement('h3');h.textContent=p.heading;sub.textContent=p.sub;s.style.setProperty('--channel',cat.color);s.append(sub,h);for(const line of p.lines){const a=document.createElement('p');a.textContent=line;s.append(a)}for(const [text,url]of [...(p.links||[]),...(p.link?[['View project',p.link]]:[])]){const a=document.createElement('a');a.textContent=text+' ↗';if(!/^(https:\/\/|mailto:|tel:|\/media\/)/i.test(url))continue;a.href=resolveMedia(url);a.target='_blank';a.rel='noopener noreferrer';s.append(a)}$('reader-content').append(s)}}
 search.oninput()
 if(!d.open)d.showModal()}
$('reader').onclick=()=>reader();$('read-current').onclick=()=>reader();$('close-reader').onclick=()=>$('portfolio-reader').close();$('fallback-read').onclick=()=>reader();$('portfolio-reader').addEventListener('click',e=>{if(e.target===$('portfolio-reader'))$('portfolio-reader').close()});
import {panel} from './panel.js'
import {loom} from './loom.js'
import {fault} from './fault.js'
import {canvasTex,led} from './components/kit.js'
const canvas=$('world'),scene=new T.Scene(),camera=new T.PerspectiveCamera(39,innerWidth/innerHeight,.07,250),controls=new OrbitControls(camera,canvas)
let renderer,hw,m,display,bundle,fx,holes,selected=-1,active=-1,page=0,power=true,follow=!reduced,lab=false,index=0,flight=null,trip=null,alarm=null,drag=null,down=null,view='wide',last=0
const wires=[],outputs=[],occupied=new Map(),patch=new T.Group(),rings=new T.Group(),now=()=>performance.now()/1000,status=s=>$('status').textContent=s
const stops=[
['wide','01   /   INTERACTIVE PORTFOLIO','Inside DevDesk','Flip the switch or drag a coloured lead onto the breadboard. Scroll for a tour.'],
['laptop','USB  /  5 V','Power source','The laptop feeds the Uno through USB. Follow the cable to the controller.',15],
['arduino','ATmega328P','Arduino Uno','The controller samples the sensors and sends readings to the display.',13],
['toggle','SW1  /  POWER','Toggle switch','Tap the lever to cut or restore power to the circuit.',7],
['fuse','F1  /  PROTECTION','Fuse','An overload opens the fuse. Try Overload in the lab to see the failure sequence.',7],
['breadboard','BUS  /  +5 V • GND','Breadboard','Each strip joins five sockets. Any free socket in the matching strip completes the link.',25],
['resistor','R1  /  CURRENT LIMIT','Resistor','The resistor limits current through the indicator LED.',5],
['led','OUTPUT  /  LIGHT','Status LED','A successful connection lights this indicator in the colour of your wire.',4],
['ultrasonic','TRIG  /  ECHO','Ultrasonic range','One transducer sends a pulse. The other listens for the echo to measure distance.',8],
['sound','INPUT  /  AUDIO','Microphone','Tap the microphone to see your voice as a waveform on the display.',8],
['smoke','INPUT  /  ENVIRONMENT','DHT22 sensor','Temperature and humidity are measured by an environmental sensor. This workbench simulates its output.',7],
['flame','INPUT  /  INFRARED','Flame detector','The infrared receiver spots the simulated flare and triggers an alarm.',8],
['buzzer','OUTPUT  /  AUDIO','Buzzer','The buzzer sounds a warning before the circuit fails.',6],
['display','I²C  /  SDA • SCL','Sonar display','The sweep tracks simulated echoes. Connect About in the lab to reveal my ASCII portrait.',16]]
const tourArticle=document.querySelector('article')
function setup(){
 renderer=createRenderer(canvas)
 scene.background=new T.Color(0x071115);const room=new RoomEnvironment(),generator=new T.PMREMGenerator(renderer);scene.environment=generator.fromScene(room,.08).texture;room.dispose();generator.dispose();scene.environmentIntensity=.58
 scene.add(new T.HemisphereLight(0xe9faff,0x588386,1.02))
 const sun=new T.DirectionalLight(0xffefd3,2.05);sun.position.set(-22,38,11);sun.castShadow=true;sun.shadow.mapSize.set(ULTRA.shadows,ULTRA.shadows);Object.assign(sun.shadow.camera,{left:-33,right:33,top:29,bottom:-29,near:1,far:95});sun.shadow.normalBias=.026;scene.add(sun)
 const rim=new T.DirectionalLight(0x7dcfff,1.13);rim.position.set(13,8,-20);scene.add(rim)
 controls.enableDamping=true;controls.dampingFactor=.11;controls.maxPolarAngle=1.42;controls.minDistance=3;controls.maxDistance=165;controls.enablePan=true;controls.enabled=false
 controls.addEventListener('start',()=>{if(lab)flight=null})
 const tex=canvasTex(3456,2176,(g,w,h)=>{
 g.fillStyle='#005842';g.fillRect(0,0,w,h)
 const grain=g.getImageData(0,0,w,h);speckle(grain.data,w,h);g.putImageData(grain,0,0)
 for(let axis=0;axis<2;axis++){
 g.save();if(axis){g.translate(w,0);g.rotate(Math.PI/2)}
 const W=axis?h:w,H=axis?w:h
 for(let x=64;x<=W-64;x+=16){let big=x%64===0;g.fillStyle=big?'#b3ffce70':'#b3ffce23';g.fillRect(x,64,big?2:1,H-128);g.fillRect(x,64,2,big?-25:-10)
 if(big){g.font='bold 19px monospace';g.fillStyle='#e6ffcad0';g.fillText(x/64-1,x-6,30)}}
 g.restore()}
 g.strokeStyle='#c7ffcd88';g.lineWidth=3;g.strokeRect(64,64,w-128,h-128)
 g.fillStyle='#daffbe';g.font='bold 40px monospace';g.fillText('DEV DESK   /   ESD–01',2350,1996)
 })
 box(scene,260,2,280,mat(0x041017,.96,0,{envMapIntensity:.04}),0,-1.34,0)
 bench(scene,box,cyl,mat,label,M)
 box(scene,54,.44,34,mat(0x003526),0,-.1,0)
 const face=add(scene,new T.PlaneGeometry(54,34),mat(0xffffff,.85,0,{map:tex}),0,.13,0);face.rotation.x=-Math.PI/2;face.castShadow=false
 scene.add(patch,rings);tex.anisotropy=ULTRA.anisotropy
}
function move(p,width,tilt=.22,seconds=.86,offset=0){
 const d=Math.max(width/camera.aspect,width*.62)/.68
 const target=p.clone().add(V(0,0,offset*d))
 const end=target.clone().add(V(0,Math.cos(tilt)*d,Math.sin(tilt)*d))
 flight={start:now(),length:reduced?0:seconds,from:camera.position.clone(),to:end,a:controls.target.clone(),b:target}
 if(!seconds||reduced)fly(now())
}
function fly(t){
 if(!flight)return
 const {start,length,from,to,a,b}=flight
 const frame=flightFrame(t-start,length,a.distanceTo(b),!lab)
 camera.position.lerpVectors(from,to,frame.progress)
 camera.position.y+=frame.lift
 controls.target.lerpVectors(a,b,frame.progress)
 if(frame.done)flight=null
}
function wide(s=.85){view='wide';move(V(0,.65,-1),camera.aspect<.85?54:56,.53,s,lab?.018:.015)}
function scope(){view='scope';move(display.center,Math.max(15.6,12.5*camera.aspect),.57,.8,.036)}
function focus(i,instant=false){
 document.body.classList.toggle("intro",!i);index=i;const [key,tag,title,desc,width]=stops[i]
 $('stage').textContent=tag;$('title').textContent=title;$('desc').textContent=desc;$('count').textContent=String(i+1).padStart(2,0)+' / '+stops.length
 $('back').disabled=!i;$('next').textContent=!i?'Start tour →':i===stops.length-1?'Enter lab →':'Next →';$('track').style.width=(i+1)/stops.length*100+'%'
 const article=tourArticle
 article.getAnimations().forEach(a=>a.cancel())
 article.style.visibility=instant||reduced?'visible':'hidden'
 if(!i)wide(instant?0:.85)
 else{
 const tilt={breadboard:.04,resistor:.15,led:.23,display:.57,flame:.28,sound:.28,smoke:.37,buzzer:.28,ultrasonic:.36}[key]??.5
 const w=key==='display'?Math.max(17,camera.aspect*12.6):width
 move(m[key].center,w,tilt,instant?0:.82,.064)
 }

}
function advance(n){if(index+n>=stops.length)enter();else focus(Math.max(0,index+n))}
function mode(on){lab=on;$('lab').hidden=!on;$('tour').hidden=on;$('skip').textContent=on?'Tour ↺':'Open lab';controls.enabled=on}
function enter(keep=false){document.body.classList.remove('intro');mode(true);if(!keep)wide();else flight=null;status('Drag a coloured plug to its strip, or tap a lead for a close-up.');ui()}
function micUI(){
 const live=mic.active||mic.pending
 $('mic').textContent=live?'Stop mic':'Mic'
 $('mic').setAttribute('aria-pressed',String(live))
 $('captions').hidden=!mic.active
 $('captions').textContent=mic.captioning?'Stop captions':'Captions'
 if(mic.message)status(mic.message)
}
function stopMic(){if(mic?.active||mic?.pending)mic.stop()}
function listen(){
 if(!lab)enter(true)
 if(!power)return status('Turn on power to use the microphone.')
 if(mic.active||mic.pending){stopMic();return status('Microphone off.')}
 sonarAudio=false;active=selected=-1;trip=null;highlight();scope();ui();mic.start()
}
function ui(){
 $('live').textContent=alarm!==null?'⚠ FAULT':power?'● USB 5V':'○ OFF'
 $('power').textContent=power?'⏻ On':'⏻ Off';$('follow').textContent=follow?'Follow ✓':'Follow'
 $('pages').hidden=active<0||!power||alarm!==null
 if(active>=0)$('read-current').textContent=categories[active].label+'  ·  '+(page+1)+' / '+categories[active].pages.length+'  ↗'
 Array.from($('leads').children).forEach((b,i)=>{b.setAttribute('aria-pressed',selected===i);b.textContent=categories[i].label+(wires[i].terminal?.group===outputs[i].group?' ✓':'')})
}
const ray=new T.Raycaster(),plane=new T.Plane(V(0,1,0)),pointer=new T.Vector2(),markerGeo=new T.TorusGeometry(.126,.025,6,24),markerMat=new T.MeshBasicMaterial({depthTest:false,transparent:true}),signal=new T.Group(),lamp=new T.PointLight(0x52ffeb,3,4)
let indicator,step=-1
function sockets(){
 const b=m.breadboard;holes=contacts.map(h=>({...h,point:V(h.x,h.y,h.z).multiplyScalar(b.scale).add(b.root.position)}));plane.constant=-holes[0].point.y
 const rows=[...new Set(holes.filter(h=>h.z>0&&h.group.startsWith('column:')).sort((a,b)=>a.x-b.x).map(h=>h.group))]
 box(patch,20,.18,1.28,mat(0x061b22),-10,.23,12.85)
 categories.forEach((c,i)=>{
 const row=holes.filter(h=>h.group===rows[5+i*7]).sort((a,b)=>b.z-a.z),socket=row[0],x=socket.point.x
 outputs.push(socket);occupied.set(socket.id,'output')
 const anchor=V(x,.4,12.55),rest=V(x+.36,.22,9.15),w=new Wire(patch,i,c.color,c.label,anchor,rest,8.6)
 w.plug.scale.setScalar(.88)
 const grip=cyl(w.plug,.174,.49,mat(c.color,.3),0,.55,0,12)
 const halo=new T.Mesh(new T.RingGeometry(.25,.31,36),new T.MeshBasicMaterial({color:c.color,side:T.DoubleSide,transparent:true,opacity:.8}))
 halo.rotation.x=-Math.PI/2;halo.position.y=.06;w.plug.add(halo);w.halo=halo
 w.rest=rest;w.hit.userData.wire=i;w.hit.scale.setScalar(1.6);wires.push(w)
 cyl(patch,.23,.16,mat(c.color),x,.36,12.55)
 label(patch,c.code,1.86,.44,x,.33,13.13,c.color)
 label(patch,c.code,1.54,.32,x,b.bounds.max.y+.025,socket.point.z+.37,'#04111a',c.color)
 const btn=document.createElement('button');btn.style.setProperty('--c',c.color);btn.onclick=()=>choose(i);$('leads').append(btn)
 })
 for(let i=0;i<18;i++){const p=add(signal,new T.SphereGeometry(.145-i*.006,12,8),new T.MeshBasicMaterial({color:i<3?0xffffff:0x31ffda,transparent:true,opacity:1-i/19,depthTest:false}),0,0,0);p.renderOrder=12;p.castShadow=false}
 scene.add(signal,lamp);signal.visible=lamp.visible=false;indicator=led(scene,0x00ff99,...m.led.center.toArray(),.12)
}
function highlight(){
 rings.clear();if(selected<0)return
 markerMat.color.set(categories[selected].color)
 for(const h of holes)if(h.group===outputs[selected].group&&!occupied.has(h.id)){
 const r=new T.Mesh(markerGeo,markerMat);r.rotation.x=-Math.PI/2;r.position.copy(h.point).y+=.06;r.renderOrder=10;rings.add(r)}
}
function choose(i,zoom=true){
 stopMic();
 if(alarm!==null)return
 selected=i;trip=null;highlight();ui()
 if(zoom){view='pin';move(outputs[i].point.clone().add(V(0,0,-.6)),7,.067,.66,.015)}
 status(categories[i].label+'   ·   Tap a glowing socket to plug in. Tap the lead again on the board to unplug.')
}
function detach(w){if(w.terminal)occupied.delete(w.terminal.id);w.terminal=null;w.end.copy(w.rest);if(active===w.key)active=-1;trip=null;highlight();ui()}
function plug(i,h){
 if(!canSnap(h,occupied,i)){status('Socket occupied. Pick a free hole in the highlighted strip.');return}
 const w=wires[i];detach(w);w.terminal=h;w.end.copy(h.point);occupied.set(h.id,i);highlight();ui()
 const route=traceBoard(wires,outputs,occupied,power,i)
 if(route.kind==='off')return status('Connected with power off. Switch on to test.')
 if(route.kind==='connected')return send(route.channel)
 if(route.kind==='fault')return fail()
 status('Open circuit. Tap a glowing socket to move the plug.')
}
function send(i){
 stopMic();
 flight=null;
 trip={i,start:now(),path:null};rings.clear();active=-1;page=0;ui();status('Tracing '+categories[i].label+'   /   USB → signal → display')
}
function pulse(t,dt){
 signal.visible=lamp.visible=false
 if(!trip)return
 const {i,start}=trip,w=wires[i],age=t-start
 if(age<.3)return
 if(!trip.path){
 const points=[...bundle.routes.usb,...bundle.routes.return,w.anchor,...w.p,w.terminal.point,...bundle.routes.patch[i]]
 const key=hw.layout.find(x=>x.section===i)?.id??['ultrasonic','sound','flame','smoke','buzzer','led','sound','ultrasonic'][i]
 const feed=bundle.routes[key],a=feed[0]
 points.push(...feed)
 trip.path=new T.CurvePath()
 for(let j=1;j<points.length;j++)if(points[j].distanceTo(points[j-1])>.0001)trip.path.add(new T.LineCurve3(points[j-1],points[j]))
 }
 const u=Math.min(1,(age-.3)/(reduced?1:9)),p=trip.path.getPoint(u)
 signal.visible=lamp.visible=true;lamp.position.copy(p).y+=.55
 signal.children.forEach((o,j)=>o.position.copy(trip.path.getPoint(Math.max(0,u-j*.00094))).y+=.07)
 if(follow&&!reduced){
 const ahead=trip.path.getPoint(Math.min(1,u+.021)),behind=trip.path.getPoint(Math.max(0,u-.009))
 const dir=ahead.clone().sub(behind);dir.y=0;dir.normalize()
 const heading=Math.atan2(-dir.x,-dir.z)
 trip.yaw??=0
 const delta=heading-trip.yaw
 trip.yaw+=T.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-1.6*dt,1.6*dt)
 const at=p.clone().lerp(ahead,.16),blend=1-Math.exp(-dt*14)
 const d=Math.max(11,10/camera.aspect)
 const offset=V(Math.sin(trip.yaw)*d*.58,d*(.86+.13*Math.cos(6*Math.PI*u)),Math.cos(trip.yaw)*d*.58)
 if(u>.92)offset.lerp(V(0,d*.86,d*.55),(u-.92)/.08)
 controls.target.lerp(at,blend);camera.position.lerp(at.clone().add(offset),blend);flight=null
 }
 if(u>=1){active=i;trip=null;selected=-1;scope();ui();status('Use the pushbuttons to browse. Select another lead to reconnect.')}
}
function fail(){
 stopMic();
 if(alarm!==null||!power)return
 alarm=now();step=-1;trip=null;selected=-1;active=-1;highlight();fx.start();ui();controls.enabled=false
}
function hazard(t){
 const age=t-alarm
 if(age>=10){reset();status('Circuit restored. Choose a lead.');return}
 fx.update(age)
 $('live').textContent=age<5?'⚠ FAULT • '+Math.ceil(5-age)+'s':'RESTORING • '+Math.ceil(10-age)+'s'
 const j=age<.82?0:age<1.85?1:age<2.48?2:age<4.22?3:age<5?4:5
 if(j===step)return;step=j
 status(['Overload   /   Fuse open','Resistor failure','Infrared spike detected','Flame alarm   /   Buzzer active','Critical fault','Circuit offline. Automatic recovery in five seconds.'][j])
 if(j<3)move(m[['fuse','resistor','flame'][j]].center,8,.52,.38)
 if(j===3)scope()
 if(j===4)wide(.73)
 if(j===5){patch.visible=bundle.group.visible=false;if(hw.extras)hw.extras.visible=false;controls.enabled=true}
 renderer.shadowMap.needsUpdate=true
}
function reset(){
 stopMic();
 fx.reset();alarm=trip=null;step=-1;patch.visible=bundle.group.visible=true;if(hw.extras)hw.extras.visible=true
 selected=active=-1;power=true;page=0;wires.forEach(detach);renderer.shadowMap.needsUpdate=true;enter()
}
function toggle(){
 stopMic();
 power=!power;trip=null;active=-1;ui();status(power?'USB connected. Choose a lead.':'Power off. Patch a lead or restore power.')
 if(power){
 const route=traceBoard(wires,outputs,occupied,power)
 if(route.kind==='fault')return fail()
 if(route.kind==='connected')send(route.channel)
 }}
function press(cap,d){cap.position.z=.255;setTimeout(()=>cap.position.z=.346,150);turn(d)}
function turn(d){if(active<0){scope();return}const n=categories[active].pages.length;page=(page+d+n)%n;ui()}
function cast(e){pointer.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);ray.setFromCamera(pointer,camera)}
function hit(obj){return ray.intersectObject(obj,true).length>0}
function nearby(e){
 cast(e);const p=ray.ray.intersectPlane(plane,V());if(!p)return null
 let best=null,dist=.265
 for(const h of holes){const d=h.point.distanceTo(p);if(d<dist){dist=d;best=h}}
 return best
}
function projected(p){
 const q=p.clone().project(camera)
 return {x:(q.x+1)*innerWidth/2,y:(1-q.y)*innerHeight/2,z:q.z}
}
function distance(e,p){
 const q=projected(p)
 return Math.abs(q.z)>1?Infinity:Math.hypot(q.x-e.clientX,q.y-e.clientY)
}
function pickWire(e){
 let best=null,limit=e.pointerType==='touch'?24:14
 for(const w of wires){
 let d=distance(e,w.end.clone().add(V(0,.39,0)))
 if(!w.terminal)for(let j=3;j<w.p.length;j+=2)d=Math.min(d,distance(e,w.p[j]))
 if(d<limit){best=w;limit=d}
 }
 return best
}
function targetHole(e){
 const h=nearby(e)
 if(selected<0||(!drag&&h))return h
 let closest=null,limit=e.pointerType==='touch'?24:13
 for(const c of holes)if(c.group===outputs[selected].group&&!occupied.has(c.id)){
 const d=distance(e,c.point)
 if(d<limit){closest=c;limit=d}
 }
 return closest||h
}
function board(){view='board';move(V(-10,1,6.45),24,.035,.72,.04)}
function events(){
 mic=microphone(micUI)
 $('mic').onclick=()=>{if(alarm===null)listen()}
 $('captions').onclick=()=>{if(!mic.captioning&&!confirm('Your browser may send speech to its recognition service for captions. Continue?'))return;mic.captions()}
 window.addEventListener('pagehide',stopMic)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMic()})
 $('reader').addEventListener('click',stopMic)
 const on=(id,fn)=>$(id).onclick=()=>{if(alarm===null)fn()}
 $('skip').onclick=$('home').onclick=()=>{if(lab){reset();mode(false);focus(0)}else enter()}
 $('home').onclick=()=>{reset();mode(false);focus(0)}
 $('reset').onclick=reset;on('back',()=>advance(-1));on('next',()=>advance(1));$('power').onclick=()=>{
   if(alarm!==null){
     if(now()-alarm>=5)return
     fx.reset();alarm=null;step=-1;controls.enabled=true;wide();renderer.shadowMap.needsUpdate=true
   }
   toggle()
 };on('board',board);on('scope',()=>{sonarAudio=true;active=-1;trip=null;scope();ui();status('Sonar / simulated echo • Mic frequency when enabled')})
 on('follow',()=>{follow=!follow;ui()});on('fault',()=>{if(power)fail();else status('Switch on power first.')})
 on('prev',()=>turn(-1));on('more',()=>turn(1))
 window.addEventListener('pointerdown',()=>fx.unlock(),{once:true,capture:true})
 let lastScroll=-1
 canvas.addEventListener('wheel',e=>{if(!lab&&Math.abs(e.deltaY)>2&&!flight&&now()-lastScroll>.84){lastScroll=now();advance(Math.sign(e.deltaY))}},{passive:true})
 window.addEventListener('keydown',e=>{
 if($('portfolio-reader').open||alarm!==null)return
 if(!lab){if(e.key==='Home')return focus(0);if(e.key==='End')return focus(stops.length-1);if(['ArrowRight','ArrowDown'].includes(e.key))advance(1);if(['ArrowLeft','ArrowUp'].includes(e.key))advance(-1);return}
 if(/^[1-8]$/.test(e.key))choose(+e.key-1)
 if(e.key==='Enter'&&selected>=0&&document.activeElement.tagName!=='BUTTON')plug(selected,holes.find(h=>h.group===outputs[selected].group&&!occupied.has(h.id)))
 if(e.key==='Escape'){selected=-1;trip=null;highlight();wide();ui()}
 if(e.key==='Delete'&&selected>=0)detach(wires[selected])
 })
 canvas.addEventListener('pointerdown',e=>{
 if(alarm!==null||!e.isPrimary)return
 if(e.button!==0)return
 down={x:e.clientX,y:e.clientY};cast(e)
 const pick=lab||index===0||index===5?pickWire(e):null
 if(!lab&&!pick)return
 if(!lab)enter(true)
 if(trip){follow=false;ui()}
 if(pick?.terminal && selected>=0 && selected!==pick.key){
   down=null
   e.stopImmediatePropagation()
   status('Socket occupied. Select its lead first to unplug it.')
   return
 }
 if(pick){
 drag=pick;choose(drag.key,false);flight=null;controls.enabled=false;e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
 canvas.style.cursor='grabbing'
 }
 },true)
 canvas.addEventListener('pointermove',e=>{
 if(alarm!==null||!e.isPrimary||trip)return
 cast(e)
 hovered=drag||((lab||index===0||index===5)?pickWire(e):null)
 const sw=hit(m.toggle.root)||distance(e,m.toggle.center)<17
 const audio=hit(m.sound.root)
 canvas.style.cursor=drag?'grabbing':hovered?'grab':sw||audio||hit(display.next)||hit(display.prev)?'pointer':lab?'grab':'default'
 if(!drag&&!down&&(hovered||sw||audio)){
 const tip=$('tip');tip.hidden=false;tip.style.left=Math.max(4,Math.min(innerWidth-205,e.clientX+13))+'px';tip.style.top=Math.max(5,e.clientY-42)+'px'
 tip.textContent=hovered?hovered.name+' • Drag to patch':sw?(power?'Switch off':'Switch on'):'Microphone • Listen'
 return
 }
 $('tip').hidden=true
 if(!lab)return
 const h=targetHole(e)
 if(drag&&down&&Math.hypot(down.x-e.clientX,down.y-e.clientY)>4){
 if(!drag.held){drag.held=true;status('Release over the lit strip. Drop outside the board for a closer view.')}
 const p=ray.ray.intersectPlane(plane,V());if(p)drag.end.copy(h?h.point:p).y+=.15
 }
 $('tip').hidden=!h||selected<0
 if(h&&selected>=0){$('tip').style.left=Math.min(innerWidth-145,e.clientX+10)+'px';$('tip').style.top=Math.max(8,e.clientY-46)+'px';$('tip').textContent='#'+h.id+' '+(occupied.has(h.id)?'OCCUPIED':h.group===outputs[selected].group?'✓ MATCH':h.group.startsWith('rail:')?'⚠ RAIL':'OPEN')}
 })
 function release(e){
 if(!down||!e.isPrimary)return
 const dx=e.clientX-down.x,dy=e.clientY-down.y;down=null;$('tip').hidden=true
 if(!lab){
 if(Math.abs(dy)>38){advance(-Math.sign(dy));return}
 if(Math.hypot(dx,dy)>7)return
 cast(e)
 if(hit(m.toggle.root)||distance(e,m.toggle.center)<17){enter(true);toggle();return}
 if(hit(m.sound.root)){listen();return}
 if(hit(m.breadboard.root)){enter(true);board();return}
 if(hit(display.root)){enter(true);scope();return}
 return
 }
 if(drag){
 const w=drag,drop=targetHole(e);drag=null;controls.enabled=true;canvas.style.cursor="grab"
 if(w.held){w.held=false;let h=drop
 if(h&&!canSnap(h,occupied,w.key)&&h.group===outputs[w.key].group)h=holes.find(c=>c.group===h.group&&!occupied.has(c.id))
 if(canSnap(h,occupied,w.key))plug(w.key,h);else{w.end.copy(w.terminal?.point??w.rest);choose(w.key)}}
 else if(w.terminal){detach(w);status('Lead disconnected. Select a new socket.')}else choose(w.key)
 return}
 if(Math.hypot(dx,dy)>7||alarm!==null)return
 const h=targetHole(e)
 if(hit(m.sound.root))return listen()
 const part=hw.layout.find(v=>hit(m[v.id].root))
 if(part&&power){stopMic();selected=-1;highlight();trip=null;active=part.section;page=0;scope();ui();status(categories[active].label+' • '+(partNames[part.kind]||part.kind)+' / D'+part.signal);return}
 if(hit(display.next))return press(display.next,1)
 if(hit(display.prev))return press(display.prev,-1)
 if(hit(m.toggle.root)||distance(e,m.toggle.center)<17)return toggle()
 if(h&&selected>=0){const owner=occupied.get(h.id);if(owner===selected){detach(wires[owner]);return status('Disconnected. Choose a free socket.')}return plug(selected,h)}
 if(hit(display.root))return scope()
 if(hit(m.breadboard.root))return board()
 wide()
 }
 canvas.addEventListener('pointerup',release)
 canvas.addEventListener('pointerleave',()=>{$('tip').hidden=true;hovered=null})
 canvas.addEventListener('pointercancel',()=>{if(drag){drag.held=false;drag.end.copy(drag.terminal?.point??drag.rest);canvas.style.cursor="grab";drag=null;controls.enabled=lab}down=null;$('tip').hidden=true})
 window.onresize=()=>{
 if(innerWidth<1||innerHeight<1)return
 const ratio=window.devicePixelRatio||1
 if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(!lab)focus(index,true);else if(trip||alarm!==null)return;else if(view==='scope')scope();else if(view==='board')board();else if(view==='pin'&&selected>=0)choose(selected);else wide()}
}
function render(){
 if(document.hidden){
   document.addEventListener('visibilitychange',()=>requestAnimationFrame(render),{once:true})
   return
 }
 const t=now(),dt=Math.min(.4,t-last);last=t
 for(const w of wires){if(w.held||w.calm<10||w.p.at(-1).distanceTo(w.end)>.49){for(let i=0;i<3;i++)w.step(hw.obstacles);w.draw()}}
 if(alarm!==null)hazard(t)
 fly(t);pulse(t,dt);controls.update()
 const article=tourArticle
 if(!lab&&!flight&&article.style.visibility==='hidden'){
 article.style.visibility='visible'
 article.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:280})
 }
 for(const w of wires){w.halo.visible=!w.terminal&&!w.held;w.halo.scale.setScalar(hovered===w?1.6:1+.09*Math.sin(t*3))}
 annotate(lab||flight?0:index,t,camera,m[stops[index][0]]?.center,reduced)
 markerMat.opacity=.84+.16*Math.sin(t*7)
 display.screen.visible=power
 if(power)display.update(t,(mic?.active||mic?.pending)&&!sonarAudio?-2:active,page,alarm!==null&&t-alarm>=2.4?'FLAME DETECTED':'',mic)
 m.toggle.lever.rotation.z=T.MathUtils.damp(m.toggle.lever.rotation.z,power?-.42:.42,17,dt)
 indicator.mesh.visible=active>=0&&power&&alarm===null;indicator.set(indicator.mesh.visible?2:0,active>=0?categories[active].color:0)
 renderer.render(scene,camera);requestAnimationFrame(render)
}
async function boot(){
 if(!await start())return;setup();hw=await hardware(scene,null,(n,k,key)=>$('load-status').textContent=key.toUpperCase());m=hw.models;applyLayout(hw,current.layout);display=m.display=panel(scene,current.portrait);sockets();bundle=loom(scene,hw,outputs)
 bundle.reserved.forEach(id=>occupied.set(id,'fixed'))
 for(const [key,o] of Object.entries(m))if(!['toggle','display'].includes(key))batch(o.root)
 batch(hw.extras);batch(bundle.group);annotate=readout(scene)
 finishBoard(m.breadboard.root)
 fx=fault(scene,m)
 for(let i=0;i<80;i++)wires.forEach(w=>w.step(hw.obstacles))
 wires.forEach(w=>w.draw());renderer.shadowMap.needsUpdate=true
 if(editing){
 controls.enabled=true
 installBuilder({canvas,camera,controls,renderer,hw,rebuild:layout=>{
  applyLayout(hw,layout);bundle=loom(scene,hw,outputs);batch(bundle.group);renderer.shadowMap.needsUpdate=true
 }})
 }else{events();focus(0,true);ui()}render();$('loading').hidden=true
 window.devdesk={camera,models:m,wires,outputs,holes,choose,plug,focus,connections:()=>Object.entries(bundle.ports).map(([id,p])=>({id,signal:p.signal,targets:p.targets.filter(Boolean).length,virtualAdapter:!!p.virtualAdapter})),project(p){const q=p.clone().project(camera);return [(q.x+1)*innerWidth/2,(1-q.y)*innerHeight/2]},state:()=>({active,selected,power,alarm,step,index,page,lab,mic:mic?.active,draws:renderer.info.render.calls})}
}
boot().catch(e=>{console.error(e);$('loading').hidden=true;$('fallback').hidden=false})
