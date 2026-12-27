// Capture begins only on explicit request. The analyser never feeds speakers.
export function microphone(onChange=()=>{}){
 let epoch=0,stream,ctx,analyser,recognizer;
 const samples=new Float32Array(2048), spectrum=new Float32Array(samples.length/2);
 const mic={active:false,pending:false,captioning:false,message:'Microphone off',transcript:'',start,stop,captions,frequency(){
   if(!mic.active||!analyser||!ctx)return null;
   analyser.getFloatFrequencyData(spectrum);
   return dominantFrequency(spectrum,ctx.sampleRate,samples.length);
 },sample(){
   if(mic.active&&analyser)analyser.getFloatTimeDomainData(samples);
   else samples.fill(0);
   return samples;
 }};
 function notify(message){mic.message=message;onChange()}
 function endSpeech(){
   const old=recognizer;recognizer=null;mic.captioning=false;
   try{old?.abort()}catch{}
 }
 function stop(){
   ++epoch;endSpeech();
   stream?.getTracks().forEach(t=>t.stop());stream=null;
   analyser=null;ctx?.close().catch(()=>{});ctx=null;
   mic.pending=mic.active=false;mic.transcript='';notify('Microphone off');
 }
 async function start(){
   if(mic.pending||mic.active)return;
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!navigator.mediaDevices?.getUserMedia||!Audio)return notify('Microphone unavailable. Open in a secure browser window.');
   const id=++epoch;
   mic.pending=true;notify('Waiting for microphone access');
   try{
     ctx=new Audio();
     const ready=ctx.resume().catch(()=>false);
     const s=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
     if(id!==epoch){s.getTracks().forEach(t=>t.stop());return}
     stream=s;
     for(const track of s.getAudioTracks())track.onended=()=>{if(id===epoch)stop()};
     const ok=await ready;
     if(id!==epoch)return;
     if(ok===false)throw new Error('Audio suspended');
     analyser=ctx.createAnalyser();analyser.fftSize=samples.length;
     ctx.createMediaStreamSource(s).connect(analyser);
     mic.pending=false;mic.active=true;notify('Microphone live');
   }catch(e){
     if(id!==epoch)return;
     stop();notify(e.name==='NotAllowedError'?'Microphone access denied':'Microphone unavailable. Check your input device.');
   }
 }
 function captions(){
   if(mic.captioning){endSpeech();mic.transcript='';return notify('Captions off')}
   if(!mic.active)return notify('Turn on the microphone first');
   const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
   if(!Speech)return notify('Captions unavailable in this browser');
   try{
     const r=recognizer=new Speech();
     r.continuous=true;r.interimResults=true;r.lang='en-IN';
     r.onresult=e=>{
       if(r!==recognizer)return;
       mic.transcript=Array.from(e.results).slice(-5).map(item=>item[0].transcript).join(' ').trim().slice(-180);
       onChange();
     };
     r.onerror=e=>{
       if(r!==recognizer)return;
       endSpeech();notify('Captions stopped • '+e.error);
     };
     r.onend=()=>{
       if(r!==recognizer)return;
       recognizer=null;mic.captioning=false;notify('Captions ended');
     };
     mic.transcript='';mic.captioning=true;r.start();
     if(r===recognizer)notify('Listening for speech');
   }catch{endSpeech();notify('Captions unavailable')}
 }
 window.addEventListener('pagehide',stop);
 return mic;
}

// The analyser supplies digital samples, not calibrated sound pressure.
export function levels(wave) {
 let peak=0, energy=0
 for (const sample of wave) {
  peak=Math.max(peak,Math.abs(sample))
  energy+=sample*sample
 }
 const rms=Math.sqrt(energy/Math.max(1,wave.length))
 return {clipping:peak>=.999, db:rms===0?null:Math.round(20*Math.log10(rms))}
}

// Dominant spectral peak (not a calibrated pitch or ultrasonic echo reading).
export function dominantFrequency(spectrum, sampleRate, fftSize) {
 if(!Number.isFinite(sampleRate)||fftSize<2)return null;
 const step=sampleRate/fftSize;
 let best=-1;
 for(let i=Math.max(1,Math.ceil(50/step));i<Math.min(spectrum.length-1,Math.floor(20000/step));i++){
   if(Number.isFinite(spectrum[i])&&spectrum[i]>-75&&(best<0||spectrum[i]>spectrum[best]))best=i;
 }
 if(best<0)return null;
 const [a,b,c]=[spectrum[best-1],spectrum[best],spectrum[best+1]];
 const d=a-2*b+c;
 const correction=Number.isFinite(d)&&d!==0?Math.max(-.5,Math.min(.5,.5*(a-c)/d)):0;
 return Math.round((best+correction)*step);
}
