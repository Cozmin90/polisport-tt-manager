// Shared visual timing. The server still owns the trajectory and score.
export const STROKE_DURATION_MS=520;
export const STROKE_CONTACT_MS=156;
const smooth=(t:number)=>t*t*(3-2*t);
const frames=[
 {ms:0,arm:-6,body:0},
 {ms:72,arm:-18,body:3},
 {ms:STROKE_CONTACT_MS,arm:0,body:0},
 {ms:252,arm:19,body:-5},
 {ms:STROKE_DURATION_MS,arm:-6,body:0},
];
export function strokePose(ms:number){
 const time=Math.max(0,Math.min(STROKE_DURATION_MS,ms));
 const i=frames.findIndex(f=>f.ms>=time);
 if(i<=0)return frames[0];
 const a=frames[i-1],b=frames[i],t=smooth((time-a.ms)/(b.ms-a.ms));
 return {arm:a.arm+(b.arm-a.arm)*t,body:a.body+(b.body-a.body)*t};
}
