"use client";
import { memo,useState } from "react";
import Avatar3D,{type Avatar3DStatus} from "../../components/Avatar3D";
import arcadeStyles from "./arcade.module.css";
import { AvatarSprite } from "../../components/ArcadeAvatar";
import { defaultProfile,type ArcadeProfile } from "../../lib/arcade";

export type Point = [number, number];
export type Avatar = "male" | "female";

type SceneProps = {
  profile?: ArcadeProfile;
  precision?: boolean;
  hits: number;
  lean: number;
  release: number;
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

function BeerMug({ x }: { x: number }) {
  return <g transform={`translate(${x} 250)`}>
    <ellipse cx="5" cy="50" rx="25" ry="2.6" fill="#4b3524" opacity=".29"/>
    <image href="/tombola/halba.webp" x="-20.4" y="-1.8" width="58" height="52" preserveAspectRatio="none"/>
  </g>;
}

export default function MugCourt({ profile=defaultProfile, precision, hits, lean, release, mug, ball, trail, guide, wallImpactY, landed }: SceneProps) {
  const [avatarStatus,setAvatarStatus]=useState<Avatar3DStatus>("loading");
  return <div className={arcadeStyles.gameScene}><svg viewBox="0 0 680 340" role="img" aria-label={`Joc văzut din lateral. În stânga este peretele de ricoșeu. Pe peretele din spate sunt un tablou cu Rectoratul și o bibliotecă. Personajul are ${hits > 5 ? "fața înverzită" : "tenul natural"}.`}>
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
      <filter id="mug-soft-edge"><feGaussianBlur stdDeviation="3.5"/></filter>
      <filter id="mug-green-skin" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values=".29 .53 .08 0 0  .32 .60 .08 0 .035  .14 .40 .14 0 0  0 0 0 1 0"/>
      </filter>
    </defs>
    <Room/>
    {avatarStatus==="error"&&<g transform="translate(553.25 251.65) scale(1.05)"><AvatarSprite profile={profile} sick={hits>5} lean={lean} release={release}/></g>}
    </svg>
    <div className={arcadeStyles.gameActor}><Avatar3D mode="game" profile={profile} lean={lean} release={release} sick={hits>5} onStatus={setAvatarStatus}/></div>
    <svg viewBox="0 0 680 340" aria-hidden="true" className={arcadeStyles.gameForeground}>
    <g>
      <path d="M34 310v30m550-30v30" stroke="#413d36" strokeWidth="9"/>
      <path d="M32 312v28m550-28v28" stroke="#817565" strokeWidth="2"/>
      <rect x="16" y="300" width="590" height="13" rx="1.2" fill="url(#mug-desk)" stroke="#705239" strokeWidth="1"/>
      <path d="M16 300h589" stroke="#e2bf8a" strokeWidth="2"/>
      <path d="M20 304q130 1.5 230 0t349 1m-574 3q144-1 238 .4t330-.6" fill="none" stroke="#54351e" strokeWidth=".8" opacity=".48"/>
    </g>
    {mug !== undefined && <BeerMug x={mug}/>}
    {wallImpactY !== undefined && <path d={`M18 ${wallImpactY-5}l6-4m-6 10 8 2m-7 2 4 5`} fill="none" stroke="#fff0bf" strokeWidth="1.6" strokeLinecap="round"/>}
    {guide && <polyline fill="none" stroke={precision?"#137a54":"#514332"} opacity=".9" points={guide} strokeWidth={precision?"2.5":"1.8"} strokeDasharray="3 5" strokeLinecap="round"/>}
    {trail.length > 1 && <polyline fill="none" points={trail.map(p=>p.join(",")).join(" ")} stroke="#fff4d1" opacity=".75" strokeWidth="1.8" strokeDasharray="3 5" strokeLinecap="round"/>}
    <circle cx={ball[0]} cy={ball[1]} r="6" fill="url(#mug-ball)" stroke="#795015" strokeWidth=".85" opacity={landed ? .6 : 1}/>
  </svg>{avatarStatus==="loading"&&<span className={arcadeStyles.gameAvatarNotice}>Avatar 3D…</span>}{avatarStatus==="error"&&<span className={arcadeStyles.gameAvatarNotice}>Mod 2D · WebGL indisponibil</span>}</div>;
}
