"use client";

import {useId} from "react";
import {defaultProfile,type ArcadeProfile} from "../lib/arcade";

// Original, modular Social Modern illustrations. All materials and accessories
// are parametric; no photographic template or remote avatar service is needed.
const hairPalette={
 black:["#100e14","#282732","#57525c"],
 brown:["#261812","#69412b","#b67a4c"],
 blond:["#704821","#bd8d43","#ffe1a1"],
 red:["#502119","#9d442d","#e78c55"],
 silver:["#4c515b","#a9adb9","#f4f3f5"]
} as const;
const skinPalette={
 light:["#ffe1c9","#eab191","#b77a61","#884b3e"],
 medium:["#f3c6a0","#cf946c","#9e6045","#65392e"],
 dark:["#c99670","#996042","#60392d","#3d241f"]
} as const;
const sickPalette=["#c3d6a2","#91b478","#577d4d","#3d5940"] as const;
const hairShapes={
 short:"M39 -50 C34 -62 36 -77 45 -83 C49 -91 62 -94 69 -89 C80 -95 94 -89 98 -79 C104 -69 97 -53 91 -48 L87 -65 C82 -73 74 -75 67 -72 C59 -68 51 -62 44 -62 L43 -50Z",
 long:"M38 -48 C29 -63 33 -83 47 -90 C61 -99 81 -97 93 -84 C106 -72 103 -55 94 -42 L88 -61 C77 -65 69 -75 65 -83 C56 -69 46 -65 44 -51Z",
 curly:"M39 -47 C33 -51 29 -62 35 -68 C28 -76 38 -83 44 -82 C42 -94 55 -98 62 -92 C68 -101 82 -96 85 -90 C96 -95 106 -84 101 -76 C111 -69 103 -57 97 -57 L92 -48 L87 -64 C82 -62 78 -65 74 -69 C65 -63 59 -70 55 -66 L45 -59Z",
 bun:"M38 -49 C29 -67 37 -87 52 -91 C67 -98 86 -93 94 -82 C101 -74 101 -59 94 -48 L88 -61 C83 -72 71 -76 66 -84 C57 -75 46 -67 43 -53Z",
 bald:""
} as const;
const curlMarks=[
 "M41 -69C35 -78 48 -84 53 -76S47 -65 42 -71",
 "M48 -84C45 -92 61 -96 64 -85S55 -77 51 -83",
 "M64 -86C67 -99 81 -93 80 -83S70 -76 67 -80",
 "M83 -85C92 -94 103 -81 94 -76S84 -78 86 -83",
 "M61 -73C51 -80 62 -87 71 -79S72 -67 65 -69",
 "M80 -71C76 -80 92 -84 94 -74S87 -65 82 -68",
 "M37 -58C32 -68 43 -73 48 -65",
 "M97 -69C105 -66 103 -57 97 -56"
];
const hairWaves=[
 "M36 -58C40 -80 56 -88 74 -89",
 "M40 -61C43 -76 60 -80 72 -87",
 "M44 -62C55 -73 66 -71 75 -83",
 "M48 -64C55 -68 71 -70 81 -82",
 "M53 -64C70 -67 81 -77 85 -88",
 "M67 -74C82 -76 87 -68 90 -55",
 "M76 -86C89 -85 98 -71 94 -55",
 "M82 -90C98 -86 104 -76 97 -65",
 "M39 -72C49 -93 66 -91 70 -91",
 "M56 -88C67 -93 83 -92 90 -86"
];
const backStrands=[
 "M41 -78C26 -51 37 -30 32 -2",
 "M45 -70C39 -42 50 -18 40 2",
 "M91 -78C110 -52 94 -31 103 8",
 "M87 -70C101 -44 86 -17 94 13",
 "M100 -57C107 -30 104 -5 109 1"
];
type SpriteProps={profile?:ArcadeProfile;lean?:number;release?:number;sick?:boolean};

// The paddle centre stays at (-5,-13) in the ready pose; MugCourt maps that
// exact point to the existing simulation origin (548,238). Arm motion is visual.
export function AvatarSprite({profile=defaultProfile,lean=0,release=0,sick=false}:SpriteProps){
 const uid="psa"+useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const id=(part:string)=>uid+"-"+part;
 const paint=(part:string)=>"url(#"+id(part)+")";
 const a=profile.avatar;
 const female=a.sex==="female";
 const [skinLight,skinMid,skinShade,skinDeep]=sick?sickPalette:skinPalette[a.skin];
 const [hairDark,hairMid,hairLight]=hairPalette[a.hairColor];
 const hoodie=profile.clothes==="hoodie",jersey=profile.clothes==="jersey";
 const [fabricLight,fabricMid,fabricDark]=hoodie?["#526a97","#273e66","#13243e"]:jersey?["#489b78","#1f6149","#10392d"]:female?["#9780b4","#65517f","#382d52"]:["#668eab","#3d6080","#1c354e"];
 const [paddleLight,paddleMid,paddleDark]=profile.wood==="control"?["#59af91","#258565","#164c3b"]:profile.wood==="speed"?["#ee8760","#cc4935","#8b2624"]:["#ee6d70","#bc313f","#721e2d"];
 const face=female
  ?"M41 -63C40 -82 54 -91 68 -89C86 -88 96 -77 96 -57C96 -42 88 -24 74 -17C67 -13 61 -16 54 -22C43 -32 38 -44 41 -63Z"
  :"M40 -63C39 -83 53 -90 68 -89C85 -89 97 -76 97 -58L94 -40C91 -28 81 -19 73 -15Q66 -12 59 -16L48 -26Q38 -40 40 -63Z";
 const fringe=a.hair==="bald"?"":hairShapes[a.hair];
 const shoulder=female
  ?"M55 -13Q44 -9 36 -1Q30 11 35 25L43 38Q48 45 45 52Q66 59 89 51L85 37Q97 17 95 5Q91 -8 78 -13Z"
  :"M54 -13Q40 -11 31 0Q27 11 34 27L41 40L42 52Q65 59 93 51L91 35Q101 14 95 1Q88 -10 78 -13Z";
 return <g transform={"rotate("+lean*.72+" -5 -13)"} strokeLinecap="round" strokeLinejoin="round">
 <defs>
  <radialGradient id={id("skin")} cx=".34" cy=".29" r=".82"><stop stopColor={skinLight}/><stop offset=".48" stopColor={skinMid}/><stop offset=".83" stopColor={skinShade}/><stop offset="1" stopColor={skinDeep}/></radialGradient>
  <linearGradient id={id("arm")} x1="0" x2="1" y1=".15" y2=".75"><stop stopColor={skinLight}/><stop offset=".45" stopColor={skinMid}/><stop offset="1" stopColor={skinShade}/></linearGradient>
  <linearGradient id={id("neck")} x1="0" y1="0" x2=".8" y2="1"><stop stopColor={skinDeep}/><stop offset=".44" stopColor={skinShade}/><stop offset=".85" stopColor={skinMid}/><stop offset="1" stopColor={skinLight}/></linearGradient>
  <radialGradient id={id("cheek")} cx=".5" cy=".5" r=".5"><stop stopColor={sick?"#b7d29a":"#d97963"} stopOpacity=".25"/><stop offset="1" stopColor={skinMid} stopOpacity="0"/></radialGradient>
  <linearGradient id={id("hair")} x1=".2" y1="0" x2=".8" y2="1"><stop stopColor={hairLight}/><stop offset=".27" stopColor={hairMid}/><stop offset=".6" stopColor={hairDark}/><stop offset="1" stopColor={hairMid}/></linearGradient>
  <linearGradient id={id("backHair")} x2="1" y2="1"><stop stopColor={hairDark}/><stop offset=".5" stopColor={hairMid}/><stop offset="1" stopColor={hairDark}/></linearGradient>
  <linearGradient id={id("shirt")} x1="0" x2="1" y1="0" y2=".65"><stop stopColor={fabricLight}/><stop offset=".46" stopColor={fabricMid}/><stop offset="1" stopColor={fabricDark}/></linearGradient>
  <linearGradient id={id("sleeve")} x1=".1" y1=".1" x2=".8" y2=".9"><stop stopColor={fabricLight}/><stop offset=".62" stopColor={fabricMid}/><stop offset="1" stopColor={fabricDark}/></linearGradient>
  <linearGradient id={id("pants")} x2="1" y2=".4"><stop stopColor="#56616f"/><stop offset=".37" stopColor="#2c3b4e"/><stop offset="1" stopColor="#162331"/></linearGradient>
  <linearGradient id={id("shoe")} x1="0" x2="0" y2="1"><stop stopColor="#f4f5ef"/><stop offset=".68" stopColor="#aebac2"/><stop offset="1" stopColor="#778896"/></linearGradient>
  <radialGradient id={id("paddle")} cx=".25" cy=".22" r=".9"><stop stopColor={paddleLight}/><stop offset=".5" stopColor={paddleMid}/><stop offset="1" stopColor={paddleDark}/></radialGradient>
  <linearGradient id={id("wood")} x1="0" x2="1"><stop stopColor="#b47e46"/><stop offset=".35" stopColor="#f0c58c"/><stop offset=".68" stopColor="#c89157"/><stop offset="1" stopColor="#81502d"/></linearGradient>
  <linearGradient id={id("cap")} x1=".15" y1="0" x2=".85" y2="1"><stop stopColor="#658f83"/><stop offset=".42" stopColor="#285b4c"/><stop offset="1" stopColor="#102d29"/></linearGradient>
  <linearGradient id={id("lens")} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#e9fcff" stopOpacity=".47"/><stop offset=".45" stopColor="#e2f5ff" stopOpacity=".04"/><stop offset="1" stopColor="#a6c1d9" stopOpacity=".21"/></linearGradient>
  <pattern id={id("rubber")} width="2.3" height="2.3" patternUnits="userSpaceOnUse"><circle cx=".8" cy=".8" r=".25" fill="#fff" opacity=".17"/><circle cx="1.8" cy="1.8" r=".23" fill="#000" opacity=".16"/></pattern>
  <pattern id={id("stubble")} width="2.8" height="3.1" patternUnits="userSpaceOnUse"><path d="M.8 .8l.35 1.1M2.1 2.2l.15 .5" stroke={hairDark} strokeWidth=".5" opacity=".8"/></pattern>
  <clipPath id={id("faceClip")}><path d={face}/></clipPath>
  <clipPath id={id("hairClip")}><path d={fringe||"M0 0Z"}/></clipPath>
  <clipPath id={id("bodyClip")}><path d={shoulder}/></clipPath>
  <clipPath id={id("paddleClip")}><ellipse cx="-5" cy="-13" rx="14" ry="19" transform="rotate(-24 -5 -13)"/></clipPath>
 </defs>
 {/* Lower body. The editor uses a portrait crop, but the full sprite works in other games. */}
 <ellipse cx="70" cy="113" rx="39" ry="4.8" fill="#172b30" opacity=".18"/>
 <path d="M44 48Q64 53 89 48L95 72L92 105L77 106L70 68L64 68L56 105L40 104L41 76Z" fill={paint("pants")} stroke="#203041" strokeWidth="1.2"/>
 <path d="M45 56L45 81L42 100M86 56L89 76L87 101M62 64L58 85M75 66L79 90" fill="none" stroke="#9eafbf" strokeWidth=".8" opacity=".22"/>
 <path d="M41 103L55 103L59 110Q60 115 51 115H31Q25 114 28 110Z" fill={paint("shoe")} stroke="#53616f" strokeWidth="1"/>
 <path d="M77 104L92 104L100 110Q103 115 94 115H74Q70 115 72 111Z" fill={paint("shoe")} stroke="#53616f" strokeWidth="1"/>
 <path d="M28 112H58M73 112H101M39 107l10 0M81 107h10" stroke="#f7f7f1" strokeWidth="1.5"/>
 {/* Back hair layers and tied bun. */}
 {a.hair==="long"&&<g><path d="M42 -79C23 -61 31 -43 30 -25C29 -12 34 3 26 15Q43 19 53 7L83 9Q100 19 111 8C99 -11 111 -32 104 -58C100 -79 87 -93 67 -94Z" fill={paint("backHair")}/>{backStrands.map((d,i)=><path key={i} d={d} stroke={i%2?hairDark:hairLight} strokeWidth={i%2?1.7:1.15} opacity={i%2?.6:.43} fill="none"/>)}</g>}
 {a.hair==="bun"&&<g><ellipse cx="90" cy="-89" rx="17" ry="15" fill={paint("backHair")} stroke={hairDark} strokeWidth="1"/><path d="M79 -93Q89 -102 100 -90M81 -85Q91 -95 102 -85M85 -80Q93 -87 99 -81" stroke={hairLight} opacity=".53" fill="none" strokeWidth="1.2"/><path d="M83 -79Q90 -83 97 -78" stroke="#343843" strokeWidth="2.3"/></g>}
 {/* Far arm, neck and garment. */}
 <path d="M87 3Q105 8 103 23L95 42L88 49Q84 50 83 46L90 31L93 20Z" fill={paint("arm")} stroke={skinShade} strokeWidth=".8"/>
 <path d="M88 46L92 40M90 47L95 42" stroke={skinShade} strokeWidth=".8" opacity=".8"/>
 <path d="M56 -29L55 -13Q64 0 77 -11L78 -30Z" fill={paint("neck")} stroke={skinShade} strokeWidth=".7"/>
 <path d={shoulder} fill={paint("shirt")} stroke={fabricDark} strokeWidth="1"/>
 <g clipPath={paint("bodyClip")}>
  <path d="M32 1Q54 3 61 19L57 43L46 55L33 32Z" fill={fabricLight} opacity=".17"/>
  <path d="M96 -1Q80 13 83 29L90 54L104 55V-1Z" fill={fabricDark} opacity=".45"/>
  <path d="M46 17Q52 32 46 45M87 15Q80 29 86 41M50 49Q69 43 90 49M58 31Q68 35 78 30" stroke={fabricDark} strokeWidth="1.8" opacity=".35" fill="none"/>
  <path d="M49 18Q55 27 52 35M84 14Q77 24 82 32M51 51Q64 48 80 51" stroke={fabricLight} strokeWidth="1.2" opacity=".58" fill="none"/>
  {jersey&&<><path d="M34 -6L49 4L43 12L27 3M85 -10L98 -2L93 7L81 -2" fill="#d0edcd"/><path d="M39 43L94 35V41L42 49Z" fill="#b9e3b9" opacity=".85"/><path d="M43 40L92 33" stroke="#f5f6df" strokeWidth="1.1"/></>}
 </g>
 {hoodie?<g>
  <path d="M48 -12Q53 -22 60 -20L66 -9L77 -19Q85 -19 89 -9L78 3L65 -1L55 3Z" fill={paint("sleeve")} stroke={fabricDark} strokeWidth="1.2"/>
  <path d="M54 -10L64 -1L79 -12" stroke={fabricDark} strokeWidth="1.8" fill="none"/>
  <path d="M56 30Q65 25 78 30L83 43Q68 46 52 42Z" fill={fabricDark} opacity=".44" stroke={fabricLight} strokeOpacity=".4"/>
  <path d="M54 33L59 30M80 33L76 30M43 49Q66 55 92 49" stroke={fabricLight} strokeWidth="1" opacity=".8" fill="none"/>
  <path d="M59 -2Q57 8 60 17M73 -3Q76 8 73 18" stroke="#e5e9e7" strokeWidth="1.65" fill="none"/>
  <path d="M59 16L60 20M73 17L72 21" stroke="#b3c2ca" strokeWidth="2"/>
 </g>:<g><path d={female?"M51 -13Q64 4 80 -13L83 -9Q66 13 48 -9Z":"M51 -13Q65 -1 81 -13L84 -9Q66 9 48 -9Z"} fill={fabricDark}/><path d="M50 -9Q66 5 82 -9" stroke={fabricLight} strokeWidth="1.1" fill="none"/></g>}
 <path d="M91 -1Q100 -2 103 12L102 18L91 18L85 8Z" fill={paint("sleeve")} stroke={fabricDark} strokeWidth="1"/>
 <path d="M91 15L103 16" stroke={fabricLight} opacity=".8" strokeWidth="1.2"/>
 {jersey&&<g fill="#e6f4e7"><path d="M72 12L80 12L80 20L76 24L72 20Z" opacity=".92"/><text x="76" y="19" fontSize="5.6" fontWeight="800" textAnchor="middle" fill="#22644b">PS</text></g>}
 {/* Facial planes, ears, eyes and expression. */}
 <path d="M40 -55C31 -61 29 -48 35 -42Q39 -37 44 -41L45 -53Z" fill={paint("arm")} stroke={skinShade} strokeWidth=".8"/>
 <path d="M37 -51Q32 -54 35 -47L40 -44" fill="none" stroke={skinShade} strokeWidth="1.1"/>
 <path d="M93 -53Q104 -58 101 -45Q99 -39 93 -40" fill={paint("arm")} stroke={skinShade} strokeWidth=".8"/>
 <path d="M96 -50Q101 -53 98 -46L95 -43" fill="none" stroke={skinShade} strokeWidth=".9"/>
 <path d={face} fill={paint("skin")} stroke={skinShade} strokeWidth=".85"/>
 <g clipPath={paint("faceClip")}>
  <path d="M44 -73Q57 -83 68 -78Q72 -71 67 -63L55 -55L43 -56Z" fill={skinLight} opacity=".24"/>
  <path d="M83 -78Q99 -65 95 -45L86 -25L77 -18Q88 -43 83 -78Z" fill={skinShade} opacity=".27"/>
  <ellipse cx="51" cy="-41" rx="13" ry="10" fill={paint("cheek")}/>
  <ellipse cx="84" cy="-38" rx="12" ry="10" fill={paint("cheek")}/>
  <path d="M43 -54Q52 -58 61 -52L58 -48Q50 -51 43 -49ZM70 -52Q80 -58 90 -53L89 -47Q80 -52 72 -48Z" fill={skinShade} opacity=".24"/>
  <path d="M64 -55Q61 -44 56 -39Q56 -35 61 -34L68 -33Q72 -34 72 -38L68 -41Q69 -48 67 -55Z" fill={skinShade} opacity=".38"/>
  <path d="M65 -54Q63 -43 61 -39Q60 -36 66 -36L68 -40Z" fill={skinLight} opacity=".62"/>
  <path d="M59 -26Q67 -20 77 -25L73 -19Q64 -17 59 -22Z" fill={skinLight} opacity=".26"/>
 </g>
 {a.hair==="bald"&&<path d="M44 -70Q50 -86 66 -86Q83 -87 92 -71" fill="none" stroke={skinLight} strokeWidth="2.2" opacity=".33"/>}
 {/* Sculpted brows and almond eyes, looking toward the table. */}
 <path d={female?"M45 -57Q53 -63 61 -57M70 -57Q80 -63 89 -57":"M44 -57Q52 -62 62 -57M70 -57Q79 -61 90 -56"} fill="none" stroke={hairDark} strokeWidth={female?1.5:2.05}/>
 <path d="M45 -51Q52 -56 60 -51Q53 -47 45 -51Z" fill="#f3e7d9" stroke={skinShade} strokeWidth=".65"/>
 <path d="M71 -51Q79 -56 88 -51Q80 -46 71 -51Z" fill="#f3e7d9" stroke={skinShade} strokeWidth=".65"/>
 <ellipse cx="51.8" cy="-51" rx="3.35" ry="3.1" fill="#77604b"/><ellipse cx="77.6" cy="-51" rx="3.4" ry="3.15" fill="#77604b"/>
 <circle cx="51.6" cy="-51.1" r="1.9" fill="#252127"/><circle cx="77.4" cy="-51.1" r="1.9" fill="#252127"/>
 <circle cx="50.7" cy="-52.2" r=".9" fill="#fff"/><circle cx="76.5" cy="-52.2" r=".9" fill="#fff"/>
 <path d="M44 -51Q51 -56 60 -51M70 -51Q79 -56 89 -51" stroke="#392c2b" strokeWidth={female?1.6:1.1} fill="none"/>
 {female&&<path d="M45 -51l-2 -2M46 -52l-1 -2M88 -51l2 -2M87 -52l1 -2" fill="none" stroke="#392c2b" strokeWidth=".8"/>}
 <path d="M59 -36Q61 -34 63 -36M68 -36Q71 -34 72 -37" fill="none" stroke={skinDeep} opacity=".7" strokeWidth=".9"/>
 {/* Beard is a shaped and textured layer rather than a flat mouth overlay. */}
 {!female&&a.beard!=="none"&&<g>
  <path d={a.beard==="full"?"M41 -43Q46 -37 48 -29L54 -23Q63 -19 69 -20Q81 -20 87 -30L92 -43L93 -34Q87 -21 76 -16Q64 -9 53 -20Q45 -27 41 -43Z":"M42 -42Q48 -36 51 -27Q62 -21 70 -21Q84 -24 91 -41L92 -33Q87 -23 77 -18Q67 -13 56 -20Q47 -27 42 -42Z"} fill={a.beard==="full"?paint("backHair"):hairMid} opacity={a.beard==="full"?.92:.26}/>
  <path d="M42 -42Q48 -33 53 -25Q68 -15 83 -25L92 -42L92 -32Q87 -21 75 -15Q62 -13 53 -21Q45 -28 42 -42Z" fill={paint("stubble")} opacity={a.beard==="full"?.58:.8}/>
  <path d="M55 -31Q61 -35 66 -31Q71 -35 78 -31L74 -29Q68 -31 66 -29Q60 -31 57 -29Z" fill={hairDark} opacity={a.beard==="full"?.95:.65}/>
 </g>}
 <path d={female?"M55 -30Q62 -32 66 -30Q72 -32 78 -29Q70 -25 65 -25Q59 -26 55 -30Z":"M56 -29Q62 -31 67 -29Q72 -31 78 -29Q71 -26 66 -26Q60 -26 56 -29Z"} fill={female?"#b7655c":skinShade} opacity=".9"/>
 <path d="M55 -30Q65 -27 78 -29" stroke={skinDeep} strokeWidth=".95" fill="none"/>
 <path d="M62 -27Q68 -26 73 -27" stroke={skinLight} opacity=".65" strokeWidth=".8" fill="none"/>
 {/* Sculpted hairstyles, individually recolourable. */}
 {a.hair!=="bald"&&<g>
  <path d={fringe} fill={paint("hair")} stroke={hairDark} strokeWidth=".85"/>
  <g clipPath={paint("hairClip")}>
   {(a.hair==="curly"?curlMarks:hairWaves).map((d,i)=><g key={i}><path d={d} stroke={hairDark} strokeWidth={a.hair==="curly"?3:2.1} opacity=".53" fill="none"/><path d={d} transform="translate(-.6 -.8)" stroke={hairLight} strokeWidth={a.hair==="curly"?1.4:1.05} opacity=".64" fill="none"/></g>)}
   {a.hair!=="curly"&&[0,1,2,3,4,5].map(i=><path key={i} d={"M"+(35+i*6)+" -60Q"+(39+i*5)+" -79 "+(55+i*6)+" -88"} stroke={hairLight} strokeWidth=".6" opacity=".35" fill="none"/>)}
  </g>
 </g>}
 {a.hair==="long"&&<path d="M44 -65Q36 -43 42 -21Q46 -6 39 5Q52 -2 51 -24Q44 -48 50 -69Z" fill={paint("hair")} stroke={hairDark} strokeWidth=".7"/>}
 {female&&<><circle cx="39" cy="-40" r="1.8" fill="#d9b879"/><circle cx="98" cy="-40" r="1.7" fill="#d9b879"/></>}
 {/* Accessories follow the same head geometry at every animation frame. */}
 {profile.glasses&&<g>
  <path d="M41 -54Q37 -54 35 -51M91 -53L99 -51" stroke="#252d38" strokeWidth="2"/>
  <path d="M43 -55Q52 -57 61 -54L62 -47Q61 -41 53 -41Q43 -41 42 -49Z" fill={paint("lens")} stroke="#242b35" strokeWidth="1.9"/>
  <path d="M70 -54Q80 -57 89 -54L91 -48Q90 -41 81 -41Q71 -41 69 -48Z" fill={paint("lens")} stroke="#242b35" strokeWidth="1.9"/>
  <path d="M62 -51Q66 -54 70 -51" fill="none" stroke="#242b35" strokeWidth="1.7"/>
  <path d="M45 -52L52 -54M73 -52L80 -54" stroke="#e2edf0" strokeWidth=".7" opacity=".7"/>
 </g>}
 {profile.cap&&<g>
  <path d="M37 -66Q34 -92 63 -98Q90 -101 99 -80L99 -66Q68 -59 37 -66Z" fill={paint("cap")} stroke="#17352f" strokeWidth="1"/>
  <path d="M63 -97Q47 -89 45 -69M66 -97Q87 -92 90 -69" fill="none" stroke="#a1c0ae" strokeWidth=".7" opacity=".5"/>
  <path d="M37 -67Q19 -66 20 -61Q24 -55 43 -55Q55 -55 67 -61L99 -66Q74 -71 37 -67Z" fill={paint("cap")} stroke="#16382d" strokeWidth=".9"/>
  <path d="M22 -61Q40 -58 57 -63L95 -67" fill="none" stroke="#91b4a0" strokeWidth=".8" opacity=".65"/>
  <path d="M61 -83L72 -83L72 -76L66.5 -71L61 -76Z" fill="#e4ede3" opacity=".95"/><text x="66.5" y="-76.5" textAnchor="middle" fontSize="5" fontWeight="900" fill="#255a44">PS</text>
 </g>}
 {/* Near arm and paddle; moving as one articulated part. */}
 <g transform={"rotate("+(-release*45)+" 37 7)"}>
  <path d="M36 5Q30 16 24 20Q18 20 9 13L3 9Q-2 8 -4 13Q-5 18 2 22L17 31Q29 36 39 22L46 11Z" fill={paint("arm")} stroke={skinShade} strokeWidth="1"/>
  <path d="M5 18Q16 25 22 27Q30 26 35 18" fill="none" stroke={skinLight} strokeWidth="1.7" opacity=".52"/>
  <path d="M39 -2Q47 0 47 9L40 19Q35 18 29 12L32 2Z" fill={paint("sleeve")} stroke={fabricDark} strokeWidth=".9"/>
  <path d="M30 11Q35 17 40 18" stroke={fabricLight} strokeWidth="1.2" opacity=".8" fill="none"/>
  <g transform="rotate(-24 -5 -13)">
   <rect x="-9" y="3" width="8" height="24" rx="3.1" fill={paint("wood")} stroke="#81502d" strokeWidth=".9"/>
   <path d="M-7 6V23M-3 7V22" stroke="#8f603c" opacity=".58" strokeWidth=".65"/>
   <ellipse cx="-5" cy="-13" rx="15.3" ry="20.2" fill={paint("wood")} stroke="#764c32" strokeWidth=".9"/>
   <ellipse cx="-5" cy="-13" rx="14" ry="19" fill={paint("paddle")} stroke={paddleDark} strokeWidth=".7"/>
   <ellipse cx="-5" cy="-13" rx="13.4" ry="18.2" fill={paint("rubber")}/>
   <path d="M-17 -12Q-14 -28 -6 -30" fill="none" stroke="#fff" opacity=".38" strokeWidth="1.1"/>
   <path d="M-11 0Q-5 3 1 -1" stroke={profile.rubber==="grip"?"#c5f1cf":profile.rubber==="fast"?"#ffdb8d":"#f2d3d0"} strokeWidth=".95" opacity=".85" fill="none"/>
  </g>
  <path d="M5 7Q10 10 8 15Q7 19 1 19Q-3 16 -1 11Q0 7 5 7Z" fill={paint("skin")} stroke={skinShade} strokeWidth=".75"/>
  <path d="M1 10Q5 10 6 13M0 13Q4 14 5 16M0 16L3 17" stroke={skinShade} strokeWidth=".65" opacity=".86" fill="none"/>
 </g>
 </g>;
}

export default function ArcadeAvatar({profile,fullBody=false}:{profile:ArcadeProfile;fullBody?:boolean}){
 return <svg viewBox={fullBody?"-35 -112 160 239":"-27 -110 145 171"} role="img" aria-label="Previzualizarea avatarului personalizat" preserveAspectRatio="xMidYMid meet" style={{width:"100%",height:"100%",display:"block"}}>
  <AvatarSprite profile={profile}/>
 </svg>;
}
