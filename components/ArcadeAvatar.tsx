import type {ArcadeProfile} from "../lib/arcade";
import {defaultProfile} from "../lib/arcade";
const hairColors={black:"#28242a",brown:"#69432d",blond:"#dbac52",red:"#a34e32",silver:"#c4c6cf"};
const skinColors={light:"#f1c7a6",medium:"#c99569",dark:"#805139"};
// Reusable layered sprite. The paddle is anchored to the same point as the ball in the game.
export function AvatarSprite({profile=defaultProfile,lean=0,release=0,sick=false}:{profile?:ArcadeProfile;lean?:number;release?:number;sick?:boolean}){
 const a=profile.avatar,skin=sick?"#88af71":skinColors[a.skin],hair=hairColors[a.hairColor],shirt=profile.clothes==="hoodie"?"#334c83":profile.clothes==="jersey"?"#287957":a.sex==="female"?"#785c9e":"#466b91";
 const paddle=profile.wood==="control"?"#318d71":profile.wood==="speed"?"#c84a35":"#b32c37";
 return <g transform={"rotate("+lean+" 54 28)"} strokeLinejoin="round" strokeLinecap="round">
 <ellipse cx="70" cy="93" rx="32" ry="5" fill="#192b30" opacity=".22"/>
 <path d="M50 47 L45 87 58 89 70 60 78 89 92 88 86 43Z" fill="#273c53" stroke="#1b2c3f" strokeWidth="2"/>
 <path d="M45 87 35 93 58 94 60 87M78 88 75 94 99 94 91 87" fill="#e6ebdf" stroke="#334154" strokeWidth="1.6"/>
 {a.hair==="long"&&<path d="M40 -61 Q52 -85 82 -72 Q100 -62 92 -22 L89 7 47 4 Q37 -21 40 -61" fill={hair} stroke="#342e32" strokeWidth="1.4"/>}
 <path d="M48 -14 Q35 -7 33 14 L42 47 Q68 55 88 46 L95 2 Q88 -13 77 -15Z" fill={shirt} stroke="#263b4b" strokeWidth="2"/>
 {profile.clothes==="hoodie"&&<><path d="M49 -16 Q66 -27 83 -16 L75 1 61 -6 49 -16" fill="#253b68" stroke="#152943"/><path d="M57 25 Q68 17 80 25L81 35H55Z" fill="#263e6c"/><path d="M62 -2v15m10-15v15" stroke="#c9d4df" strokeWidth="1.5"/></>}
 {profile.clothes==="jersey"&&<><path d="M44 -7 59 6 90 -2M43 40H88" stroke="#a9dfba" strokeWidth="3" fill="none"/><text x="64" y="19" fontSize="10" fontWeight="bold" fill="#f3f5e9">PS</text></>}
 <path d="M87 1 Q99 8 94 24 L86 44" fill="none" stroke={skin} strokeWidth="13"/><path d="M87 0 Q98 5 97 14" fill="none" stroke={shirt} strokeWidth="14"/>
 <path d="M58 -26 L58 -11 Q68 -3 77 -12L77 -26" fill={skin} stroke="#6b4c39" strokeWidth="1.4"/>
 <ellipse cx="66" cy="-47" rx={a.sex==="female"?24:26} ry="30" fill={skin} stroke="#75543e" strokeWidth="1.5"/>
 <path d="M44 -48 Q38 -43 43 -36L48 -36" fill={skin} stroke="#75543e" strokeWidth="1.3"/>
 {a.hair==="short"&&<path d="M41 -50Q35 -79 62 -80Q92 -80 92 -50L82 -60 65 -64 51 -57 46 -43Z" fill={hair}/>}
 {a.hair==="long"&&<path d="M42 -49Q35 -76 66 -79Q90 -80 91 -51L82 -61 64 -69 51 -56Z" fill={hair}/>}
 {a.hair==="curly"&&<g fill={hair}>{[[-1,-1],[0,0],[1,0],[2,1],[3,0],[4,2]].map(([x,y],i)=><circle key={i} cx={45+x*9} cy={-69+y*5} r={13}/>)}</g>}
 {a.hair==="bun"&&<><circle cx="87" cy="-78" r="13" fill={hair}/><path d="M41 -49Q33 -80 66 -80Q91 -80 92 -52L75 -66 54 -63Z" fill={hair}/></>}
 {a.sex==="male"&&a.beard!=="none"&&<path d={a.beard==="full"?"M45 -35Q49 -15 66 -15Q85 -15 90 -36L77 -31 66 -27 55 -32Z":"M47 -33Q54 -18 66 -19Q79 -18 86 -33L78 -28 66 -25 55 -29Z"} fill={hair} opacity={a.beard==="stubble"?.45:.9}/>}
 <path d="M51 -48h8m12 0h8" stroke={hair} strokeWidth="2.2"/>
 <circle cx="56" cy="-44" r="2.3" fill="#20303b"/><circle cx="75" cy="-44" r="2.3" fill="#20303b"/>
 <path d="M65 -43l-3 8h5M59 -29q7 5 14 0" fill="none" stroke="#795342" strokeWidth="1.6"/>
 {profile.glasses&&<g fill="#e6f4f3" fillOpacity=".25" stroke="#202e3d" strokeWidth="2.8"><rect x="45" y="-52" width="18" height="14" rx="5"/><rect x="68" y="-52" width="18" height="14" rx="5"/><path d="M63 -46h5"/></g>}
 {profile.cap&&<g fill="#234f42" stroke="#173b32" strokeWidth="1.3"><path d="M40 -60Q40 -85 67 -85Q91 -84 95 -61Z"/><path d="M40 -61L21 -56Q41 -49 63 -57L95 -61Z" fill="#326e58"/></g>}
 <g transform={"rotate("+(-release*45)+" 37 7)"}>
 <path d="M40 1Q34 16 22 20L3 10" fill="none" stroke="#805842" strokeWidth="15"/><path d="M40 1Q34 16 22 20L3 10" fill="none" stroke={skin} strokeWidth="12"/>
 <path d="M40 1L35 11" stroke={shirt} strokeWidth="16"/>
 <path d="M4 13L-4 -1" stroke="#825634" strokeWidth="7"/>
 <ellipse cx="-5" cy="-13" rx="14" ry="19" transform="rotate(-24 -5 -13)" fill={paddle} stroke="#f4d0a2" strokeWidth="3"/>
 <ellipse cx="-5" cy="-13" rx="10" ry="15" transform="rotate(-24 -5 -13)" fill="none" stroke={profile.rubber==="grip"?"#d0e9ce":profile.rubber==="fast"?"#ffe09a":"#ffffff"} strokeOpacity=".33"/>
 <circle cx="3" cy="10" r="6" fill={skin} stroke="#805842" strokeWidth="1.3"/>
 </g></g>;
}
export default function ArcadeAvatar({profile}:{profile:ArcadeProfile}){return <svg viewBox="-35 -100 150 210" role="img" aria-label="Previzualizare avatar" style={{width:"100%",height:"100%",maxHeight:240}}><AvatarSprite profile={profile}/></svg>}
