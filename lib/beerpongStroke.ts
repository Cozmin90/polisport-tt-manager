// Visual-only timing and two-link arm geometry. Scoring stays on the server.
export const STROKE_DURATION_MS=680;
export const STROKE_CONTACT_MS=220;
export type XY=[number,number];
const frames=[
 {ms:0,x:593,y:260,racket:-119,body:0},
 {ms:105,x:613,y:265,racket:-91,body:5},
 {ms:STROKE_CONTACT_MS,x:575,y:250,racket:-145,body:0},
 {ms:345,x:567,y:216,racket:-151,body:-6},
 {ms:440,x:575,y:223,racket:-139,body:-3},
 {ms:STROKE_DURATION_MS,x:593,y:260,racket:-119,body:0},
];
type Frame=typeof frames[number];
const keys=["x","y","racket","body"] as const;
export function strokePose(ms:number){
 const time=Math.max(0,Math.min(STROKE_DURATION_MS,ms));
 const i=frames.findIndex(f=>f.ms>=time);
 if(i<=0)return frames[0];
 const a=frames[i-1],b=frames[i],before=frames[i-2]??a,after=frames[i+1]??b;
 const dt=b.ms-a.ms,t=(time-a.ms)/dt,t2=t*t,t3=t2*t;
 const out={ms:time,x:0,y:0,racket:0,body:0};
 for(const k of keys){
  const m0=i===1?0:(b[k]-before[k])/(b.ms-before.ms);
  const m1=i===frames.length-1?0:(after[k]-a[k])/(after.ms-a.ms);
  out[k]=(2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*dt*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*dt*m1;
 }
 return out;
}
export function rotatePoint([x,y]:XY,[cx,cy]:XY,degrees:number):XY{
 const r=degrees*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 return [cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c];
}
export function armPose(shoulder:XY,target:XY,upper=35,lower=39){
 const dx=target[0]-shoulder[0],dy=target[1]-shoulder[1],distance=Math.hypot(dx,dy)||.001;
 const d=Math.min(upper+lower-.05,Math.max(Math.abs(upper-lower)+.05,distance)),ux=dx/distance,uy=dy/distance;
 const wrist:XY=[shoulder[0]+ux*d,shoulder[1]+uy*d];
 const along=(upper*upper-lower*lower+d*d)/(2*d),height=Math.sqrt(Math.max(0,upper*upper-along*along));
 const elbow:XY=[shoulder[0]+along*ux+height*uy,shoulder[1]+along*uy-height*ux];
 return {elbow,wrist};
}
