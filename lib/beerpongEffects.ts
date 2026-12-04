// Presentation-only cues inferred from the authoritative flight frames.
import {STROKE_CONTACT_MS} from "./beerpongStroke";
export type CueKind="paddle"|"table"|"wall"|"rim"|"success"|"miss";
export type ShotCue={kind:CueKind;ms:number;x:number;y:number};
export type ActiveCue=ShotCue&{age:number};
type Flight={frames:[number,number][];score:number;bounces:number;wall_bounces?:number};
export function shotCues(flight:Flight,mug?:number):ShotCue[]{
 const points=flight.frames;
 if(!points.length)return [];
 const cues:ShotCue[]=[{kind:"paddle",ms:STROKE_CONTACT_MS,x:548,y:238}];
 let tables=0,walls=0,lastRim=-10,lastWall=-10;
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i], [px,py]=points[i-1];
  const next=points[i+1],before=points[i-2];
  const ms=STROKE_CONTACT_MS+i*1000/60;
  if(flight.score&&i===points.length-1)break;
  if(tables<flight.bounces&&y>=293.9&&py<293.9){cues.push({kind:"table",ms,x,y:300});tables++}
  if(walls<(flight.wall_bounces??0)&&i-lastWall>2&&before&&px<before[0]&&x>=px&&px<=38){
   cues.push({kind:"wall",ms:ms-1000/60,x:17,y:py});walls++;lastWall=i;
  }
  if(mug!==undefined&&i-lastRim>3&&Math.abs(x-mug)<=30){
   const rim=Math.abs(y-249)<=.15&&py<250&&(!next||next[1]<y);
   const side=y>250&&y<294&&before&&next&&(px-before[0])*(next[0]-x)<0&&Math.abs(Math.abs(x-mug)-22)<1;
   if(rim||side){cues.push({kind:"rim",ms,x,y});lastRim=i}
  }
 }
 const last=points[points.length-1];
 cues.push({kind:flight.score?"success":"miss",ms:STROKE_CONTACT_MS+(points.length-1)*1000/60,x:flight.score?(mug??last[0]):last[0],y:flight.score?250:last[1]});
 return cues.sort((a,b)=>a.ms-b.ms);
}
export function activeCues(cues:ShotCue[],ms:number):ActiveCue[]{
 return cues.filter(c=>ms>=c.ms&&ms-c.ms<(c.kind==="success"?900:c.kind==="miss"?0:210)).map(c=>({...c,age:ms-c.ms}));
}
// Web Audio synthesis: short filtered transients, not downloaded recordings.
// Created/resumed only in a user gesture; no sound on page load.
export function createShotAudio(){
 const Ctor=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
 if(!Ctor)return null;
 const ctx=new Ctor();
 const master=ctx.createGain();master.gain.value=.55;master.connect(ctx.destination);
 const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.25),ctx.sampleRate);
 const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 function tone(freq:number,duration:number,amp:number,delay=0,end=freq,type:OscillatorType="sine"){
  const t=ctx.currentTime+delay,osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(amp,t+.004);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(gain);gain.connect(master);osc.onended=()=>{osc.disconnect();gain.disconnect()};osc.start(t);osc.stop(t+duration+.01);
 }
 function burst(freq:number,duration:number,amp:number,delay=0){
  const t=ctx.currentTime+delay,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  src.buffer=noise;filter.type="bandpass";filter.frequency.value=freq;filter.Q.value=.85;
  gain.gain.setValueAtTime(amp,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  src.connect(filter);filter.connect(gain);gain.connect(master);src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect()};src.start(t);src.stop(t+duration+.005);
 }
 return {
  unlock(){if(ctx.state==="suspended")void ctx.resume().catch(()=>{})},
  mute(value:boolean){if(ctx.state!=="closed")master.gain.setTargetAtTime(value?0:.55,ctx.currentTime,.015)},
  close(){if(ctx.state!=="closed")void ctx.close().catch(()=>{})},
  play(kind:CueKind){
   if(ctx.state!=="running")return;
   if(kind==="paddle"){burst(2400,.035,.23);tone(950,.055,.12,0,410,"triangle")}
   else if(kind==="table"){burst(1600,.035,.16);tone(630,.055,.13,0,360,"triangle")}
   else if(kind==="wall"){burst(520,.07,.19);tone(180,.09,.11,0,90)}
   else if(kind==="rim"){tone(2300,.19,.075,0,1700);tone(3450,.13,.035)}
   else if(kind==="success"){burst(850,.18,.19);tone(490,.12,.06,0,290);tone(880,.17,.075,.09);tone(1174,.22,.07,.18)}
   else{tone(350,.14,.045,0,240);tone(230,.17,.04,.11,165)}
  }
 };
}
