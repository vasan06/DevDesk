import * as T from 'three';
import {canvasTex} from './components/kit.js';

// Each effect reads a shared clock. The first frame after a slow GPU draw
// lands at the correct point in each arc instead of integrating a large dt.
const R=Math.random, clamp=x=>Math.min(1,Math.max(0,x)), tau=2*Math.PI;
const v=(...p)=>new T.Vector3(...p);
function soot(){
 return canvasTex(128,128,(g,w,h)=>{
  const img=g.createImageData(w,h);
  const octaves=[4,8,16,32,64].map(n=>{
   const a=Float32Array.from({length:(n+1)**2},R);
   return (x,y)=>{
    const X=x*n,Y=y*n,i=Math.floor(X),j=Math.floor(Y),p=X-i,q=Y-j,k=i+j*(n+1);
    return (a[k]*(1-p)+a[k+1]*p)*(1-q)+(a[k+n+1]*(1-p)+a[k+n+2]*p)*q;
   };
  });
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(x+y*w)*4, u=x/w, s=y/h, d=Math.hypot(u-.5,s-.5)*2;
   const n=octaves.reduce((a,f,j)=>a+(f(u,s)-.5)*(.65**j),0);
   img.data.fill(140+95*n-60*s,i,i+3);
   img.data[i+3]=255*clamp((1-d)*5)*clamp((1-d)*2+n*1.3-.35);
  }
  g.putImageData(img,0,0);
 });
}
function effectsAudio(){
 let ctx, noise, bus;
 function unlock(){
  try{
   if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=2*R()-1;
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{} // Silent mode on browsers without Web Audio.
 }
 function stop(){if(bus)bus.disconnect();bus=null}
 function start(){
  stop();unlock(); if(!ctx)return;
  const mix=ctx.createDynamicsCompressor(); bus=ctx.createGain();bus.gain.value=.7;
  mix.connect(bus).connect(ctx.destination);
  const now=ctx.currentTime;
  function hit(time,length,volume,hz,to,type){
   const t=now+time,gain=ctx.createGain(),src=type?ctx.createOscillator():ctx.createBufferSource();
   let pitch;
   if(type){src.type=type;src.connect(gain);pitch=src.frequency}
   else{
    const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=.6;
    src.buffer=noise;src.connect(filter).connect(gain);pitch=filter.frequency;
   }
   pitch.setValueAtTime(hz,t);pitch.exponentialRampToValueAtTime(to,t+length);
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(volume,t+.004);
   gain.gain.exponentialRampToValueAtTime(.0001,t+length);gain.connect(mix);
   src.start(t);src.stop(t+length);
  }
  for(const t of [.15,1]){
   hit(t,.32,.65,13000,220);hit(t,.19,.17,620,66,'triangle');
   for(let i=0;i<10;i++)hit(t+R()*.55,.06,.15,9000,1200);
  }
  for(let i=0;i<6;i++)hit(2+.48*i,.32,.08,1450,960,'square');
  hit(5,.6,.86,16000,500);hit(5,1.55,.68,160,24,'sine');
  hit(5.04,3.94,2.8,1700,48);hit(5.12,3,.32,62,28,'triangle');
  for(let i=1;i<=5;i++)hit(5+.16*i,2.4,.82/i,650,54);
  for(let i=0;i<42;i++)hit(5.3+R()*1.7,.12,.14,9000,1400);
 }
 return {unlock,start,stop};
}
export function fault(scene,models){
 const audio=effectsAudio(), fx=new T.Group(), saved=new Map();
 const center=k=>models[k].center.clone();
 const fuse=center('fuse'), resistor=center('resistor'), detector=center('flame');
 detector.y=models.flame.bounds?.max.y??detector.y+.5;
 const origin=center('breadboard').lerp(center('display'),.45);origin.y=1.4;origin.z=-2;
 const sources=Object.entries(models).filter(([k,m])=>k!=='laptop'&&m.root&&m.center);
 scene.add(fx);fx.visible=false;
 const lamp=new T.PointLight(0xff8b24,0,40), beacon=new T.PointLight(0xff1e03,0,6);
 fx.add(lamp,beacon);beacon.position.copy(detector);
 function sprite(tex,color,fire=true){
  const o=new T.Sprite(new T.SpriteMaterial({map:tex,color,transparent:true,depthWrite:false,
   blending:fire?T.AdditiveBlending:T.NormalBlending,toneMapped:false}));
  fx.add(o);o.renderOrder=fire?5:2;return o;
 }
 const glow=canvasTex(64,64,g=>{const a=g.createRadialGradient(32,32,0,32,32,32);a.addColorStop(0,'#fff');a.addColorStop(1,'#fff0');g.fillStyle=a;g.fillRect(0,0,64,64)});const sensor=sprite(glow,0xff2200);sensor.position.copy(detector);
 const blast=sprite(glow,0xffdfa2);
 const wave=new T.Mesh(new T.RingGeometry(.96,1,90),new T.MeshBasicMaterial({
  color:0xffce83,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 wave.position.copy(origin); wave.rotation.x=-Math.PI/2;fx.add(wave);
 const tex=soot(), puffs=[], flames=[];
 function plume(p,t,n,sz,span,dur){
  for(let i=0;i<n;i++){
   const o=sprite(tex,0x29282a,false),a=R()*tau,r=sz*R()*.88;
   puffs.push({o,p,t:t+R()*span,r:sz*(.58+R()*.7),a,d:dur*(.68+.32*R()),vel:v(r*Math.cos(a),sz*(.5+R()*.72),r*Math.sin(a))});
  }
 }
 plume(fuse,.15,8,2,.45,2.6);plume(resistor,1,15,2.55,3.4,3.6);
 plume(origin,5,36,15,.65,5.3);
 for(const [,m] of sources)plume(m.center,5,3,6,.3,3.8);
 for(let i=0;i<38;i++){
  const o=sprite(tex,0xff8533),a=R()*tau,r=R();
  flames.push({o,a,r,phase:R(),speed:1.5+R(),drift:v(Math.cos(a)*r,.5+R(),Math.sin(a)*r)});
 }
 const fragments=[], dummy=new T.Object3D(), col=new T.Color();
 function burst(p,t,n,sz,color){
  for(let i=0;i<n;i++){
   const spark=i%3!==0,theta=R()*tau,speed=(spark?13:6)*(.28+R())*sz;
   const velocity=v(Math.sin(theta)*speed,(spark?13:8)*(.4+R())*sz,Math.cos(theta)*speed);
   const point=p.clone();point.y=Math.max(point.y,.4);
   if(sz>1){point.x+=sz*(R()-.5);point.z+=sz*(R()-.5)}
   const size=sz*(.3+R()),fall=(velocity.y+Math.sqrt(velocity.y**2+80*(point.y-.24)))/40;
   fragments.push({point,velocity,t:t+R()*.045,spark,fall,spin:6+R()*12,
    color:spark?(R()<.4?0xff6811:0xffe48d):(R()<.6?color:R()<.5?0x25262a:0xb7bbb0),
    scale:spark?v(.032*size,.45*size,.032*size):v(.38*size,.093*size,(.15+R()*.24)*size)});
  }
 }
 burst(fuse,.15,48,.8,0xb9c9ca);burst(resistor,1,42,.75,0xb86d2a);
 for(const [key,m] of sources)burst(m.center,5,42,1.55,key==='breadboard'?0xebe8dd:0x10578c);
 const box=new T.BoxGeometry();
 function batch(mat){
  const o=new T.InstancedMesh(box,mat,fragments.length);
  o.frustumCulled=false;fx.add(o);return o;
 }
 const debris=batch(new T.MeshStandardMaterial({metalness:.45,roughness:.44}));
 const sparks=batch(new T.MeshBasicMaterial({toneMapped:false}));
 const up=v(0,1,0),dir=v();
 function update(t){
  if(!fx.visible)return;
  const age=t-5;
  for(const [k,m] of sources)m.root.visible=saved.get(m.root)&&t<(k==='fuse'?.15:k==='resistor'?1:5);
  const blink=t>=2&&t<5?(.5+.5*Math.cos((t-2)*tau/.48)):0;
  beacon.intensity=8*blink;sensor.scale.setScalar(2*blink);sensor.visible=blink>0;
  const flash=age>=0?Math.exp(-age*4.6):t>=1?.11*Math.exp(-(t-1)*10):t>=.15?.1*Math.exp(-10*(t-.15)):0;
  const at=age>=0?origin:t>=1?resistor:fuse;
  lamp.position.copy(at);lamp.position.y+=1;lamp.intensity=flash*1200+(t>=1&&age<0?12+4*Math.sin(28*t):0);
  blast.position.copy(lamp.position);blast.scale.setScalar(54*flash);blast.visible=flash>.001;
  wave.visible=age>=0&&age<.52;wave.scale.setScalar(Math.max(.1,age*68));wave.material.opacity=clamp(.86-age*1.8);
  for(const {o,p,t:start,d,r,a,vel} of puffs){
   const f=(t-start)/d;o.visible=f>=0&&f<1;if(!o.visible)continue;
   o.position.copy(p).addScaledVector(vel,Math.sqrt(f));o.position.x+=Math.sin(f*4+a)*r*f*.23;
   o.material.rotation=a+f*Math.cos(a)*1.5;o.scale.setScalar(r*(.28+Math.sqrt(f)*1.22));
   o.material.opacity=clamp(f*18)*clamp((1-f)*1.85)*.87;
  }
  for(const {o,a,r,phase,speed,drift} of flames){
   const f=age>=0?(age+phase*.08)*(.8+r):(phase+speed*t)%1;
   o.visible=t>=.15&&f<1;if(!o.visible)continue;
   const size=age>=0?16:t>=1?1.4:.62;
   o.position.copy(at).addScaledVector(drift,size*f);
   o.material.rotation=a+t;o.material.opacity=Math.sin(f*Math.PI)*.98;
   o.material.color.setRGB(5,2.6*(1-f)**2,.18*(1-f));o.scale.setScalar(size*(1.18-f));
  }
  sparks.count=debris.count=0;
  for(const q of fragments){
   const f=t-q.t;if(f<0||(q.spark&&f>q.fall))continue;
   const b=Math.min(Math.max(f-q.fall,0),.26),dt=Math.min(q.fall,f);
   dummy.position.copy(q.point).addScaledVector(q.velocity,dt+b*.25);
   dummy.position.y=b>0?.24+14*b*(.26-b):dummy.position.y-20*dt*dt;
   dummy.scale.copy(q.scale);
   if(Math.abs(dummy.position.x)>26.4||Math.abs(dummy.position.z)>16.4){if(b>0)continue}
   if(q.spark){
    dir.copy(q.velocity);dir.y-=40*dt;dummy.quaternion.setFromUnitVectors(up,dir.normalize());
    dummy.scale.multiplyScalar(1-.8*f/q.fall);
   }else dummy.rotation.set((dt+b)*q.spin,(dt+b)*q.spin*.83,b>0?0:f*8);
   dummy.updateMatrix();const pool=q.spark?sparks:debris;
   pool.setColorAt(pool.count,col.setHex(q.color));pool.setMatrixAt(pool.count++,dummy.matrix);
  }
  for(const pool of [debris,sparks]){pool.instanceMatrix.needsUpdate=true;if(pool.instanceColor)pool.instanceColor.needsUpdate=true}
 }
 function reset(){
  audio.stop();fx.visible=false;
  for(const [o,visible] of saved)o.visible=visible;
  saved.clear();
 }
 function start(){
  reset();for(const [,m] of sources)saved.set(m.root,m.root.visible);
  fx.visible=true;update(0);audio.start();
 }
 return {start,update,reset,unlock:audio.unlock};
}
