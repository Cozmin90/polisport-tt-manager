import type {Dye} from "../../lib/beerpongDye";
import PaddleOverlay from "./PaddleOverlay";
import { memo } from "react";
import {avatarImage, type Avatar} from "../../lib/beerpongAvatar";
export {avatarImage};
export type {Avatar};
import type {ActiveCue} from "../../lib/beerpongEffects";
import styles from "./raffle.module.css";
import {spriteStroke,STROKE_CONTACT_MS,STROKE_DURATION_MS} from "../../lib/beerpongStroke";

export type Point = [number, number];


type SceneProps = {
  avatar: Avatar;
  hits: number;
  lean: number;
  release: number;
  strokeVariant?: number;
  paddle?: string;
  paddleColor?: Dye;
  mug?: number;
  ball: Point;
  trail: Point[];
  guide?: string;
  wallImpactY?: number;
  landed: boolean;
  idle?: boolean;
  reaction?: "success"|"miss";
  reactionMs?: number;
  effects?: ActiveCue[];
  moving?: boolean;
  appearanceFrames?: Record<Avatar,string[]>;
};

const Room = memo(function Room() {
  return <>
    <rect width="810" height="440" fill="#b28b66"/>
    <image href="/tombola/sala-rectorat.webp" width="810" height="367" preserveAspectRatio="xMidYMin slice"/>
    <g fill="#524c3f" opacity=".58" fontSize="11" fontFamily="'Segoe Print', 'Bradley Hand', Georgia, serif" fontStyle="italic">
      <text transform="translate(63 266) rotate(-7)">U = R·I</text>
      <text transform="translate(369 238) rotate(5)">∫ cafea dt</text>
    </g>
    <rect x="16" y="365" width="794" height="75" fill="url(#mug-floor)"/>
    <path d="M16 365H810" stroke="#75543e" strokeWidth="5"/>
    <g stroke="#795136" strokeOpacity=".35" strokeWidth=".8"><path d="M16 385H810M16 410H810M75 366L18 440M230 366L205 440M385 366L389 440M540 366L568 440M695 366L746 440"/></g>
    <rect x="16" width="14" height="440" fill="url(#mug-wall-shadow)"/>
    <rect width="16" height="440" fill="url(#mug-masonry)"/>
    <path d="M14.5 0V440" stroke="#cab6a2" strokeWidth="2"/>
    <path d="M16 0V440" stroke="#5e5349" strokeWidth="1.2"/>
  </>;
});

// Full-body cells share a fixed ground plane and preserve the original ball origin.
const maleStrokeFrames=[
  {x:519,y:146.65}, {x:540.45,y:147.2}, {x:519.35,y:147.43},
  {x:533.85,y:147.75}, {x:531.65,y:146.1}, {x:548.7,y:147.2},
];
// Match the visible standing height, not the transparent 512px canvas.
// Male ready pose: ~481 * .55 = 265 units; female: 461 * .574 = 265 units.
// Each female pose is anchored at the sole line y=420; contact is aligned
// with the upper part of the racket at the existing ball origin (548,238).
const femaleStrokeFrames=[
  {x:516.56,y:141.04}, {x:535.21,y:139.89}, {x:519,y:138.17},
  {x:512.25,y:135.3}, {x:532.06,y:135.87}, {x:539.52,y:135.3},
];
const spriteSize={male:281.6,female:293.888} as const;
function Student({avatar,hits,lean,release,strokeVariant=0,paddle,paddleColor,idle,reaction,reactionMs=0,appearanceFrames}:Pick<SceneProps,"avatar"|"hits"|"lean"|"release"|"paddle"|"paddleColor"|"strokeVariant"|"idle"|"reaction"|"reactionMs"|"appearanceFrames">){
  const ms=release*STROKE_DURATION_MS;
  const pose=spriteStroke(ms,strokeVariant);
  const reacting=Boolean(reaction)&&reactionMs<640;
  // Use existing raised-paddle / recovery poses, with feet anchored.
  const frame=reacting&&reactionMs>=90&&reactionMs<340?(reaction==="success"?3:4):pose.frame;
  const {shiftX,shiftY,tilt}=pose;
  const sway=lean*.12*(release===0?1:Math.min(1,Math.abs(ms-STROKE_CONTACT_MS)/90));
  return <g data-player="full-body" data-avatar={avatar} data-stroke-frame={frame}>
    <ellipse cx="695" cy="420" rx="91" ry="7" fill="#4a2d21" opacity=".19"/>
    <g transform={`translate(${shiftX} ${shiftY}) rotate(${sway+tilt} 695 420)`}>
      <g className={reacting?(reaction==="success"?styles.avatarCheer:styles.avatarMiss):idle?styles.avatarIdle:undefined}>
      {(["male","female"] as const).flatMap(sex=>(sex==="female"?femaleStrokeFrames:maleStrokeFrames).map((f,i)=><image key={sex+i} href={appearanceFrames?.[sex]?.[i]??avatarImage(sex,i)} x={f.x} y={f.y} width={spriteSize[sex]} height={spriteSize[sex]} preserveAspectRatio="none" opacity={avatar===sex&&frame===i?1:0} style={hits>5?{filter:"saturate(.77) sepia(.13) hue-rotate(12deg)"} :undefined}/>))}
        <PaddleOverlay sex={avatar} wood={paddle} color={paddleColor} frame={frame} {...(avatar==="female"?femaleStrokeFrames:maleStrokeFrames)[frame]} size={spriteSize[avatar]}/>

      </g>
    </g>
  </g>;
}

function BeerMug({ x }: { x: number }) {
  return <g transform={`translate(${x} 250)`}>
    <ellipse cx="5" cy="50" rx="25" ry="2.6" fill="#4b3524" opacity=".29"/>
    <image href="/tombola/halba.webp" x="-20.4" y="-1.8" width="58" height="52" preserveAspectRatio="none"/>
  </g>;
}

// Transient effects are driven by the existing playback clock, not a second simulation.
function ImpactEffects({effects}:{effects:ActiveCue[]}){
 return <g pointerEvents="none" aria-hidden="true">
 {effects.map((e,i)=>{
  if(e.kind==="success"){
   const t=e.age/1000,fade=Math.max(0,1-t/.9);
   return <g key={e.ms+"-"+i} transform={`translate(${e.x} ${e.y})`}>
     <ellipse rx={8+t*28} ry={2+t*5} fill="none" stroke="#fff4be" strokeWidth="1.8" opacity={fade}/>
     {Array.from({length:11},(_,j)=>{
      const vx=(j-5)*10,vy=-(52+(j%4)*19);
      const x=vx*t,y=vy*t+105*t*t;
      return <ellipse key={j} cx={x} cy={y} rx={1.5+(j%3)*.65} ry={2+(j%2)} fill={j%3===0?"#fff6dc":"#e6b24a"} opacity={y<8?fade:0}/>;
     })}
     <text x="0" y={-30-t*34} textAnchor="middle" fill="#fff5bf" stroke="#376445" strokeWidth="3" paintOrder="stroke" fontWeight="800" fontSize="22" opacity={fade}>+1</text>
   </g>;
  }
  const t=e.age/210,alpha=(1-t)*.9;
  return <g key={e.ms+"-"+i} transform={`translate(${e.x} ${e.y})`} opacity={alpha} strokeLinecap="round" fill="none" stroke={e.kind==="rim"?"#f7e6ac":"#fff2c4"} strokeWidth="1.7">
    {e.kind==="table"?<><ellipse rx={5+14*t} ry={1+3*t}/><path d="M-5 -3l-5 -6M5 -3l5 -6"/></>:
    e.kind==="wall"?<><path d={`M2 0L${8+10*t} -5M2 -1L${5+7*t} -10M2 1L${7+8*t} 6`}/></>:
    <><circle r={5+12*t}/><path d="M-7 -7l-4 -4M7 7l4 4M-7 7l-4 4"/></>}
  </g>;
 })}
 </g>;
}

export default function MugCourt({ avatar, hits, lean, release, strokeVariant, paddle, paddleColor, mug, ball, trail, guide, wallImpactY, landed, idle, reaction, reactionMs, effects=[], moving, appearanceFrames }: SceneProps) {
  return <svg viewBox="0 0 810 440" role="img" aria-label={`Joc văzut din lateral. În stânga este peretele de ricoșeu. Pe peretele din spate sunt un tablou cu Rectoratul și o bibliotecă. Personajul are ${hits > 5 ? "fața înverzită" : "tenul natural"}.`}>
    <defs>
      <linearGradient id="mug-floor" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#967053"/><stop offset="1" stopColor="#c3976d"/></linearGradient>
      <linearGradient id="mug-wall-shadow"><stop stopColor="#33271c" stopOpacity=".3"/><stop offset="1" stopColor="#49392b" stopOpacity="0"/></linearGradient>
      <pattern id="mug-masonry" width="16" height="48" patternUnits="userSpaceOnUse">
        <rect width="16" height="48" fill="#948575"/><path d="M0 1 16 5v19L0 21ZM0 23l16 3v20L0 43Z" fill="#ad9e8d"/>
        <path d="M0 1l16 4M0 23l16 3" stroke="#d1c3ae" strokeWidth="1.2"/><path d="M2 8v7m8 18 2 3" opacity=".45" stroke="#837465"/>
      </pattern>
      <linearGradient id="mug-desk" x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#a47344"/><stop offset=".22" stopColor="#976840"/><stop offset=".55" stopColor="#725033"/><stop offset=".78" stopColor="#845a35"/><stop offset="1" stopColor="#513c2a"/>
      </linearGradient>
      <radialGradient id="mug-ball" cx=".32" cy=".24" r=".85"><stop stopColor="#fff8ca"/><stop offset=".56" stopColor="#ffca4d"/><stop offset="1" stopColor="#ce821b"/></radialGradient>
    </defs>
    <Room/>
    <g>
      <path d="M34 310v110m550-110v110" stroke="#413d36" strokeWidth="9"/>
      <path d="M32 312v108m550-108v108" stroke="#817565" strokeWidth="2"/>
      <rect x="16" y="300" width="590" height="13" rx="1.2" fill="url(#mug-desk)" stroke="#705239" strokeWidth="1"/>
      <path d="M16 300h589" stroke="#e2bf8a" strokeWidth="2"/>
      <path d="M20 304q130 1.5 230 0t349 1m-574 3q144-1 238 .4t330-.6" fill="none" stroke="#54351e" strokeWidth=".8" opacity=".48"/>
    </g>
    <Student avatar={avatar} hits={hits} lean={lean} release={release} strokeVariant={strokeVariant} paddle={paddle} paddleColor={paddleColor} idle={idle} reaction={reaction} reactionMs={reactionMs} appearanceFrames={appearanceFrames}/>
    {mug !== undefined && <BeerMug x={mug}/>}
    {wallImpactY !== undefined && <path d={`M18 ${wallImpactY-5}l6-4m-6 10 8 2m-7 2 4 5`} fill="none" stroke="#fff0bf" strokeWidth="1.6" strokeLinecap="round"/>}
    {guide && <polyline fill="none" stroke="#514332" opacity=".8" points={guide} strokeWidth="1.8" strokeDasharray="3 5" strokeLinecap="round"/>}
    {trail.length > 1 && <polyline fill="none" points={trail.map(p=>p.join(",")).join(" ")} stroke="#fff4d1" opacity=".75" strokeWidth="1.8" strokeDasharray="3 5" strokeLinecap="round"/>}
    {!landed&&ball[0]>=22&&ball[0]<=606&&ball[1]<=294&&<ellipse cx={ball[0]} cy="299.5" rx={5+Math.min(90,294-ball[1])*.045} ry="2.1" fill="#46301c" opacity={Math.max(.07,.27-(294-ball[1])*.0016)}/>}
    {moving&&!landed&&trail.length>1&&<line x1={trail[Math.max(0,trail.length-3)][0]} y1={trail[Math.max(0,trail.length-3)][1]} x2={ball[0]} y2={ball[1]} stroke="#fff2b6" strokeWidth="5" strokeLinecap="round" opacity=".34"/>}
    {!landed&&<circle cx={ball[0]} cy={ball[1]} r="6" fill="url(#mug-ball)" stroke="#795015" strokeWidth=".85"/>}
    <ImpactEffects effects={effects}/>
  </svg>;
}
