import { memo, useId } from "react";
import {strokePose,rotatePoint,armPose,STROKE_CONTACT_MS,STROKE_DURATION_MS} from "../../lib/beerpongStroke";

export type Point = [number, number];
export type Avatar = "male" | "female";

type SceneProps = {
  avatar: Avatar;
  hits: number;
  lean: number;
  release: number;
  paddle?: string;
  mug?: number;
  ball: Point;
  trail: Point[];
  guide?: string;
  wallImpactY?: number;
  landed: boolean;
};

const Room = memo(function Room() {
  return <>
    <image href="/tombola/sala-rectorat.webp" width="680" height="340" preserveAspectRatio="xMidYMin slice"/>
    <g fill="#524c3f" opacity=".58" fontSize="11" fontFamily="'Segoe Print', 'Bradley Hand', Georgia, serif" fontStyle="italic">
      <text transform="translate(63 266) rotate(-7)">U = R·I</text>
      <text transform="translate(369 238) rotate(5)">∫ cafea dt</text>
    </g>
    <rect x="16" width="14" height="340" fill="url(#mug-wall-shadow)"/>
    <rect width="16" height="340" fill="url(#mug-masonry)"/>
    <path d="M14.5 0V340" stroke="#cab6a2" strokeWidth="2"/>
    <path d="M16 0V340" stroke="#5e5349" strokeWidth="1.2"/>
  </>;
});

// Illustrated side-view athlete: no photographic cutouts or rotating sprite masks.
// Both links have constant length. The closed hand and racket share one transform.
function Student({avatar,hits,lean,release,paddle}:Pick<SceneProps,"avatar"|"hits"|"lean"|"release"|"paddle">){
 const uid=useId().replace(/:/g,"");
 const fill=(name:string)=>"url(#"+uid+"-"+name+")";
 const sick=hits>5,female=avatar==="female";
 const ms=release*STROKE_DURATION_MS,pose=strokePose(ms);
 const sway=lean*.25*(release===0?1:Math.min(1,Math.abs(ms-STROKE_CONTACT_MS)/90));
 const pivot:Point=[633,311];
 const shoulder=rotatePoint([621,225],pivot,pose.body);
 const {elbow,wrist}=armPose(shoulder,[pose.x,pose.y]);
 const [sx,sy]=shoulder,[ex,ey]=elbow,[wx,wy]=wrist;
 const sleeveEnd:Point=[sx+(ex-sx)*.58,sy+(ey-sy)*.58];
 const skin=sick?"#a4a77b":"#d4a080",skinLight=sick?"#d2d2a2":"#efbd98",skinDark=sick?"#747e55":"#a86d50";
 const rubber=paddle==="control"?"#287957":paddle==="speed"?"#c96632":"#b9313b";
 return <g transform={`rotate(${sway} ${pivot.join(" ")})`} data-complexion={sick?"green":"normal"} data-player="articulated-2d">
  <defs>
   <linearGradient id={uid+"-shirt"} x1="0" y1="0" x2="1" y2=".8"><stop stopColor="#507b72"/><stop offset=".46" stopColor="#335c55"/><stop offset="1" stopColor="#20413f"/></linearGradient>
   <linearGradient id={uid+"-sleeve"} x1="0" x2="1" y2="1"><stop stopColor="#63877a"/><stop offset="1" stopColor="#2b514d"/></linearGradient>
   <linearGradient id={uid+"-skin"} x1="0" y1="0" x2="1" y2=".7"><stop stopColor={skinLight}/><stop offset=".63" stopColor={skin}/><stop offset="1" stopColor={skinDark}/></linearGradient>
   <linearGradient id={uid+"-hair"} x1="0" y1="0" x2=".7" y2="1"><stop stopColor="#594133"/><stop offset=".5" stopColor="#352820"/><stop offset="1" stopColor="#201b19"/></linearGradient>
   <linearGradient id={uid+"-pants"} x1="0" y1="0" x2="1" y2=".6"><stop stopColor="#4a5050"/><stop offset="1" stopColor="#282e30"/></linearGradient>
  </defs>
  <g transform={`rotate(${pose.body} ${pivot.join(" ")})`}>
   {/* Back arm, relaxed but flexed in athletic stance. */}
   <path d="M644 225Q658 242 655 264L644 283 632 278 643 259 636 237Z" fill={fill("skin")} stroke="#815f4c" strokeWidth=".8"/>
   <path d="M638 214Q651 216 657 232L654 248 640 245 631 228Z" fill={fill("shirt")} stroke="#284b46" strokeWidth="1"/>
   <path d="M644 279Q642 285 636 286L629 282 631 277 638 275Z" fill={fill("skin")} stroke={skinDark} strokeWidth=".8"/>
   {/* Bent hips and neutral sports clothing. */}
   <path d="M615 303Q635 296 654 307L657 339H610L610 326Z" fill={fill("pants")} stroke="#262f30" strokeWidth="1.2"/>
   <path d="M635 311L631 340M617 324Q624 319 628 320" stroke="#69716d" strokeWidth="1" fill="none" opacity=".55"/>
   <path d="M618 208Q630 202 643 210Q654 217 653 237L651 268 658 306Q637 315 613 306L616 269 610 238Q608 217 618 208Z" fill={fill("shirt")} stroke="#294b46" strokeWidth="1.3"/>
   <path d="M624 211L631 219 639 211M632 221L635 259M619 266Q629 270 636 266M640 286L650 281" fill="none" stroke="#7d9a8b" strokeOpacity=".57" strokeWidth="1.1" strokeLinecap="round"/>
   <path d="M619 298Q638 303 654 298" stroke="#183e3a" strokeOpacity=".55" fill="none" strokeWidth="1.3"/>
   <path d="M627 196L639 194 641 211 631 218 621 209Z" fill={fill("skin")} stroke={skinDark} strokeWidth=".8"/>
   {/* Head, facing left toward the target. */}
   {female&&<path d="M637 163Q656 164 654 188Q663 208 648 216L639 199Z" fill={fill("hair")}/>}
   <path d="M636 160Q650 165 649 182L644 195Q640 204 632 205L620 201 615 196 613 189 607 187Q605 185 609 181L613 174Q613 161 628 158Z" fill={fill("skin")} stroke={skinDark} strokeWidth=".9" strokeLinejoin="round"/>
   <path d="M612 175Q606 162 617 155Q626 148 639 154Q652 154 655 168L651 185 644 188 643 174Q635 174 629 167Q622 173 612 175Z" fill={fill("hair")} stroke="#2b211b" strokeWidth=".9"/>
   <path d="M614 162Q623 154 635 159M621 166Q632 157 644 165M643 168Q650 173 648 179" fill="none" stroke="#795948" strokeWidth="1" opacity=".64" strokeLinecap="round"/>
   <path d="M642 182Q649 179 649 186Q647 192 642 192Z" fill={skin} stroke={skinDark} strokeWidth=".8"/>
   <path d="M615 176Q619 174 623 177M615 180L620 180" stroke="#4a3428" strokeWidth="1.15" strokeLinecap="round" fill="none"/>
   <circle cx="617" cy="180" r="1.05" fill="#242622"/>
   <path d="M613 193Q618 195 622 192" stroke="#8e5147" strokeWidth=".9" fill="none" strokeLinecap="round"/>
   <path d="M620 198Q628 202 635 200" stroke={skinDark} strokeWidth=".7" fill="none" opacity=".7"/>
   <path d="M621 209L630 218 625 224 616 213M640 208L631 218 639 221 645 213" fill="#477169" stroke="#294c47" strokeWidth=".8" strokeLinejoin="round"/>
  </g>
  {/* Racket arm: fixed-length shoulder-elbow-wrist chain. Draw the sleeve over the joint. */}
  <path d={`M${sx} ${sy}L${ex} ${ey}L${wx} ${wy}`} fill="none" stroke={skinDark} strokeWidth="13.5" strokeLinecap="round" strokeLinejoin="round"/>
  <path d={`M${sx} ${sy}L${ex} ${ey}L${wx} ${wy}`} fill="none" stroke={fill("skin")} strokeWidth="11.5" strokeLinecap="round" strokeLinejoin="round"/>
  <path d={`M${sx} ${sy}L${sleeveEnd.join(" ")}`} fill="none" stroke="#264a43" strokeWidth="19" strokeLinecap="round"/>
  <path d={`M${sx} ${sy}L${sleeveEnd.join(" ")}`} fill="none" stroke={fill("sleeve")} strokeWidth="16.5" strokeLinecap="round"/>
  <path d={`M${ex} ${ey-3}L${wx} ${wy-3}`} stroke={skinLight} strokeWidth="2" fill="none" opacity=".45" strokeLinecap="round"/>
  {/* Local +X is the handle-to-blade axis. Fingers are drawn ON TOP of handle. */}
  <g transform={`translate(${wx} ${wy}) rotate(${pose.racket})`} data-paddle="held">
   <path d="M-5 0H12" stroke="#67472f" strokeWidth="7" strokeLinecap="round"/>
   <path d="M-5 -.4H12" stroke="#c89c64" strokeWidth="5.2" strokeLinecap="round"/>
   <ellipse cx="20" cy="0" rx="12" ry="10" fill="#242628" transform="translate(1 1.1)"/>
   <ellipse cx="20" cy="0" rx="12" ry="10" fill="#d0a570" stroke="#805733" strokeWidth=".9"/>
   <ellipse cx="20" cy="-.3" rx="10.7" ry="8.7" fill={rubber}/>
   <path d="M15 -6Q21 -9 26 -5" fill="none" stroke="#f8d5bf" strokeWidth=".9" strokeLinecap="round" opacity=".45"/>
   <path d="M-6 -5Q-1 -7 4 -4L6 0Q6 5 1 6L-5 4Q-9 2 -6 -5Z" fill={fill("skin")} stroke={skinDark} strokeWidth=".8"/>
   <path d="M1 -4Q5 -3 5 -1M1 -1Q6 0 5 2M0 2Q4 3 3 4" fill="none" stroke={skinDark} strokeWidth=".8" strokeLinecap="round"/>
   <path d="M-4 -5Q1 -7 4 -4" stroke={skinLight} strokeWidth="1.5" fill="none" strokeLinecap="round"/>
  </g>
 </g>;
}

function BeerMug({ x }: { x: number }) {
  return <g transform={`translate(${x} 250)`}>
    <ellipse cx="5" cy="50" rx="25" ry="2.6" fill="#4b3524" opacity=".29"/>
    <image href="/tombola/halba.webp" x="-20.4" y="-1.8" width="58" height="52" preserveAspectRatio="none"/>
  </g>;
}

export default function MugCourt({ avatar, hits, lean, release, paddle, mug, ball, trail, guide, wallImpactY, landed }: SceneProps) {
  return <svg viewBox="0 0 680 340" role="img" aria-label={`Joc văzut din lateral. În stânga este peretele de ricoșeu. Pe peretele din spate sunt un tablou cu Rectoratul și o bibliotecă. Personajul are ${hits > 5 ? "fața înverzită" : "tenul natural"}.`}>
    <defs>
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
    <Student avatar={avatar} hits={hits} lean={lean} release={release} paddle={paddle}/>
    <g>
      <path d="M34 310v30m550-30v30" stroke="#413d36" strokeWidth="9"/>
      <path d="M32 312v28m550-28v28" stroke="#817565" strokeWidth="2"/>
      <rect x="16" y="300" width="590" height="13" rx="1.2" fill="url(#mug-desk)" stroke="#705239" strokeWidth="1"/>
      <path d="M16 300h589" stroke="#e2bf8a" strokeWidth="2"/>
      <path d="M20 304q130 1.5 230 0t349 1m-574 3q144-1 238 .4t330-.6" fill="none" stroke="#54351e" strokeWidth=".8" opacity=".48"/>
    </g>
    {mug !== undefined && <BeerMug x={mug}/>}
    {wallImpactY !== undefined && <path d={`M18 ${wallImpactY-5}l6-4m-6 10 8 2m-7 2 4 5`} fill="none" stroke="#fff0bf" strokeWidth="1.6" strokeLinecap="round"/>}
    {guide && <polyline fill="none" stroke="#514332" opacity=".8" points={guide} strokeWidth="1.8" strokeDasharray="3 5" strokeLinecap="round"/>}
    {trail.length > 1 && <polyline fill="none" points={trail.map(p=>p.join(",")).join(" ")} stroke="#fff4d1" opacity=".75" strokeWidth="1.8" strokeDasharray="3 5" strokeLinecap="round"/>}
    <circle cx={ball[0]} cy={ball[1]} r="6" fill="url(#mug-ball)" stroke="#795015" strokeWidth=".85" opacity={landed ? .6 : 1}/>
  </svg>;
}
