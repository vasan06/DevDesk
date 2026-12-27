import {levels} from './mic.js'
import * as T from "three";
import {add,box,cyl,mat,M,canvasTex,label,led} from "./components/kit.js";
import {categories} from "./data.js";
import ascii from "./portrait.txt?raw";

// Rasterise the complete 300-column original once, keeping the glyphs at full resolution.
function portrait(source=ascii){
 const rows=source.trimEnd().split(/\r?\n/), c=document.createElement('canvas');
 c.width=1800;c.height=12*rows.length;
 const g=c.getContext('2d');g.font='10px monospace';
 const shades=['#010810','#021018','#053a40','#0a6767','#14a385','#48dcac','#68ffbf','#8effc8','#88ffce','#c3ffd9'];
 for(let y=0;y<rows.length;y++)for(let x=0;x<rows[y].length;x++){
   const ch=rows[y][x], i=Math.max(0,' .:-=+*#%@'.indexOf(ch));
   g.fillStyle=shades[i];g.fillText(ch,6*x,12*y+10);
 }
 return c;
}

export function panel(scene,portraitSource){
 const root=new T.Group();root.position.set(12,2.69,4);root.rotation.x=-1;scene.add(root);
 const pcb=mat(0x053950,.43), frame=mat(0x19242e,.36,.65), ports={};
 box(root,14,8.65,.19,pcb,0,0,-.18,.09);
 box(root,12.62,6.94,.21,frame,0,.47,.02,.1);
 box(root,12.33,6.69,.15,M.black,0,.47,.16,.06);
 const W=1440,H=768, map=canvasTex(W,H,()=>{}),g=map.image.getContext('2d');
 map.anisotropy=2;
 const screen=add(root,new T.PlaneGeometry(12,6.4),new T.MeshBasicMaterial({map,toneMapped:false}),0,.47,.245);
 screen.castShadow=false;
 const center=screen.getWorldPosition(new T.Vector3());
 function stamp(text,w,h,x,y,z=-.067,color='#e4fffc'){
   const o=label(root,text,w,h,x,y,z,color);o.rotation.x=0;return o;
 }
 const disk=(p,r,h,m,x,y,z)=>{const obj=cyl(p,r,h,m,x,y,z);obj.rotation.x=Math.PI/2;return obj};
 for(const x of [-6.58,6.58])for(const y of [-3.88,3.88]){
   disk(root,.233,.06,M.gold,x,y,-.07);
   disk(root,.175,.12,M.alu,x,y,.008);
   box(root,.225,.044,.011,M.black,x,y,.071).rotation.z=.63;
   const a=root.localToWorld(new T.Vector3(x,y,-.23));
   const post=cyl(root,.145,Math.max(.05,a.y-.13),M.alu,x,y,0);
   post.rotation.x=1;
   post.position.copy(root.worldToLocal(a.setY((a.y+.13)/2)));
 }
 ['VCC','GND','SDA','SCL'].forEach((k,i)=>{
  const y=1.26-.52*i;
  box(root,.43,.49,.28,M.black,-6.69,y,.04);
  box(root,.16,.16,.23,M.gold,-6.69,y,.22);
  ports[k]=root.localToWorld(new T.Vector3(-6.69,y,.33));
 });
 stamp('V G D C',.85,.2,-6.62,1.78);
 stamp('DEV DESK    /    I²C',3,.4,-4.35,-3.58);
 stamp('ECHO   •   04',2.4,.35,-1,-3.58,-.067,'#7beaca');
 const status=led(root,0x18ffac,.63,-3.57,.005,.115);
 function button(x,title,color){
  box(root,1.05,.97,.25,M.alu,x,-3.59,.03);
  disk(root,.443,.17,M.black,x,-3.59,.19);
  const cap=disk(root,.371,.24,mat(color,.35),x,-3.59,.346);
  stamp(title,1.15,.38,x-1.22,-3.59);
  return cap;
 }
 const prev=button(2.95,'PREV',0x21cbe6),next=button(5.68,'NEXT',0xffac16);
 g.imageSmoothingQuality='high';
 let photo,mint='#44ffc3',blue='#47dafa',gold='#ffbd4e',white='#e7fff6',red='#ff5343', tau=Math.PI*2;
 const text=(s,x,y,size,color=white,max=W-x-38)=>{
   g.fillStyle=color;g.font='bold '+size+'px monospace';g.fillText(s,x,y,max)
 };
 const stroke=(x,y,u,v,c,w=2)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()};
 function sonar(t,mic){
   const sweep=(t*1.52)%tau;
   g.save();g.translate(375,413);
   const radial=g.createRadialGradient(0,0,4,0,0,302);
   radial.addColorStop(0,'#00453e');radial.addColorStop(1,'#012329');g.fillStyle=radial;
   for(let i=1;i<=5;i++){
    g.beginPath();g.arc(0,0,i*59,0,tau);g.strokeStyle=i===5?mint:'#17796d';g.lineWidth=i===5?4:2;if(i===5)g.fill();g.stroke();
   }
   for(let i=1;i<5;i++){g.beginPath();g.arc(0,0,i*59,0,tau);g.strokeStyle='#17796d';g.lineWidth=2;g.stroke()}
   for(let i=0;i<120;i++){
    g.rotate(tau/120); stroke(0,i%15?299:0,0,i%5?305:316,i%15?'#52bbab':'#2c8a82',i%5?2:4)
   }
   g.rotate(sweep);
   for(let i=0;i<75;i++){
    g.fillStyle='rgba(35,255,147,'+(.64*(1-i/75)**2)+')';g.beginPath();g.moveTo(0,0);g.arc(0,0,293,-.016*(i+1),-.016*i);g.fill()
   }
   stroke(0,0,294,0,'#afffd2',5);g.rotate(-sweep);
   for(const [angle,r] of [[.63,217],[2.9,188],[4.98,150],[4.4,94]]){
    const k=(tau+sweep-angle)%tau;
    g.globalAlpha=.3+.7*Math.exp(-k);g.fillStyle=k<.6?gold:mint;g.shadowBlur=24;g.shadowColor=g.fillStyle;
    g.beginPath();g.arc(Math.cos(angle)*r,Math.sin(angle)*r,10,0,tau);g.fill()
   }
   g.restore();
   text('ULTRASONIC',770,211,70,white);
   text('HC-SR04    /    ECHO',778,277,39,blue);
   const distance=32+2.1*Math.sin(t);
   text(distance.toFixed(1),767,439,155,mint);text('cm',1175,431,65,mint);
   text('ROUND TRIP   '+(distance*58.3).toFixed(0)+' µs',778,505,36,gold);
   for(let i=0;i<61;i++){
     const a=i-12-5*Math.sin(t),h=7+88*Math.exp(-a*a/13)+42*Math.exp(-((a-29)**2)/25)+12*Math.sin(i+t*5)**2;
     stroke(780+i*10,662,780+i*10,662-h,Math.abs(a)<4?gold:blue,6)
   }
   const freq=mic?.frequency?.();
   text(mic?.active?(freq===null?'MIC: NO CLEAR PEAK':'MIC: '+freq+' Hz'):'SIMULATED RETURN · MIC OFF',778,720,32,'#9dc3d2');
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let key='',start=0,last=-10;
 function audioTrace(mic){
   const wave=mic?.sample?.();
   if(wave && mic.active){
     const {db,clipping}=levels(wave)
     text(clipping?"CLIP":db===null?"SILENT":db+" dBFS",1090,496,38,clipping?gold:mint)
   }
   for(let i=0;i<=16;i++)stroke(48+i*84,121,48+i*84,421,'#10383f');
   for(let i=0;i<=6;i++)stroke(48,121+i*50,1392,121+i*50,'#16454b');
   g.beginPath();g.strokeStyle=mint;g.lineWidth=4;
   if(wave)for(let i=0;i<wave.length;i++){
     const y=271-146*Math.tanh(wave[i]*5);
     g.lineTo(48+1344*i/(wave.length-1),y);
   }
   g.stroke();
   const freq=mic?.frequency?.();
   text(mic?.active?(freq==null?'Mic · no clear peak':'Mic · '+freq+' Hz'):mic?.message||'Microphone off',48,496,41,gold);
   const lines=[];
   for(const word of (mic?.transcript||'').split(/\s+/)){
     if(!lines.length||lines.at(-1).length+word.length>=42)lines.push(word);
     else lines[lines.length-1]+=' '+word;
   }
   lines.slice(-3).forEach((line,i)=>text(line,48,571+69*i,52,white));
 }
 function rain(t){
   g.save();g.beginPath();g.rect(24,104,651,615);g.clip();
   for(let i=0;i<29;i++){
     const top=(t*(73+17*(i%5))+i*233)%904;
     for(let j=0;j<8;j++){
       g.globalAlpha=(1-j/8)*.42;
       text(((i*3+j*7+Math.floor(t*3))%16).toString(16).toUpperCase(),34+22*i,104+top-j*21,18,j?'#22ff86':'#ccffce');
     }
   }
   g.restore();
 }
 function update(t,mode=-1,page=0,alert='',mic){
   const id=[mode,page,alert].join('/');
   if(key!==id){key=id;start=t;last=-10}
   const elapsed=t-start,cat=categories[mode];
   if(t-last<(cat&&mode!==0&&elapsed>1.4&&!alert? .36:.06))return;
   last=t;
   status.set(.75+.2*Math.sin(t*5),alert?0xff3312:0x19ff91);
   g.fillStyle='#020e18';g.fillRect(0,0,W,H);
   g.fillStyle=alert?'#65180f':'#053139';g.fillRect(0,0,W,78);
   text(alert?'!  FAULT':cat?'0x0'+mode+'   /   '+cat.label.toUpperCase():mode===-2?'AUDIO   /   INPUT':'SONAR   /   01',42,55,43,mint);
   text(alert?'ALARM':cat?(page+1)+' / '+cat.pages.length:mode===-2&&!mic?.active?'OFF':'LIVE',1208,55,41,gold);
   if(alert){
     for(let i=-3;i<25;i++)stroke(i*80,120,i*80+40,163,gold,22);
     text('SYSTEM ALERT',57,335,86,red);text(String(alert),55,498,113,white);
     stroke(60,625,1380,625,red,16);
   }else if(mode===-2)audioTrace(mic);
   else if(!cat)sonar(t,mic);
   else{
     const p=cat.pages[page]||cat.pages[0],x=mode===0?719:57;
     if(mode===0){
       photo??=portrait(portraitSource);
       const h=reduced?1:Math.min(1,elapsed*1.2+.02);
       g.drawImage(photo,0,0,photo.width,h*photo.height,24,104,651,615*h);
       if(h===1&&!reduced){rain(t);const scan=(t*115)%615;g.fillStyle="#b4ffcd22";g.fillRect(24,104+scan,651,16);stroke(24,104+scan,675,104+scan,"#7affbd",2);}
       if(h<1)stroke(24,104+615*h,675,104+615*h,mint,5);
     }
     text(p.heading,x,209,mode===0?77:81,white);
     text(p.sub,x,286,46,gold);
     p.lines.forEach((s,i)=>text(s.slice(0,Math.max(0,Math.ceil(elapsed*70-i*10))),x,388+72*i,mode===0?39:50,i%2?white:blue));
     text('> '+cat.code.toLowerCase()+'.exe '+(Math.floor(t*2)%2?'█':''),x,715,38,mint)
   }
   g.fillStyle='rgba(0,0,0,0.09)';for(let y=0;y<H;y+=5)g.fillRect(0,y,W,1);
   map.needsUpdate=true
 }
 update(0);
 return {root,center,screen,next,prev,ports,update};
}
