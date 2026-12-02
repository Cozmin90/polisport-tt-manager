"use client";
import {useId,useState} from "react";
import Link from "next/link";
import Avatar3D from "../../components/Avatar3D";
import modularCatalog from "../../components/arcade3d/modular-catalog";
import {catalog,presetAvatar,type AvatarConfig,type ArcadeProfile} from "../../lib/arcade";
import styles from "./arcade.module.css";

type Item=(typeof catalog)[number];
type Kind=Item["kind"];
type Mutate=(action:string,payload:Record<string,unknown>,message:string)=>Promise<void>;
const kinds:Kind[]=["wood","clothes","glasses","cap"];
const titles:Record<Kind,string>={wood:"Palete",clothes:"Haine",glasses:"Ochelari",cap:"Șepci"};
const colors:Record<string,string>={classic:"#bd493b",control:"#228e68",speed:"#e46e36",standard:"#bf3346",grip:"#2b9c84",fast:"#db723a",shirt:"#658eb7",jersey:"#238358",hoodie:"#526caa",glasses:"#334153",cap:"#246b55"};
function owned(p:ArcadeProfile,i:Item){return i.price===0||p.inventory.includes(i.id)}
function equipped(p:ArcadeProfile,i:Item){return i.kind==="glasses"?p.glasses:i.kind==="cap"?p.cap:p[i.kind]===i.id}
function preview(p:ArcadeProfile,i:Item|null):ArcadeProfile{
 if(!i)return p;
 switch(i.kind){case "glasses":return {...p,glasses:true};case "cap":return {...p,cap:true};case "wood":return {...p,wood:i.id};case "clothes":return {...p,clothes:i.id}}
}
function GearArt({item}:{item:Item}){
 const uid=useId().replace(/:/g,""),c=colors[item.id]??"#45876c";
 return <svg viewBox="0 0 160 112" aria-hidden="true" className={styles.gearArt}>
 <defs><linearGradient id={uid+"a"} x1="0" y1="0" x2="1" y2="1"><stop stopColor={c}/><stop offset="1" stopColor="#172c35"/></linearGradient><linearGradient id={uid+"w"} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#936443"/><stop offset=".45" stopColor="#f0c995"/><stop offset="1" stopColor="#925b38"/></linearGradient></defs>
 <ellipse cx="80" cy="99" rx="45" ry="7" fill="#102b31" opacity=".14"/>
 {item.kind==="wood"&&<g transform="rotate(-24 80 57)"><rect x="72" y="61" width="17" height="43" rx="5" fill={"url(#"+uid+"w)"}/><path d="M78 77v23" stroke="#674b35" strokeWidth="2"/><ellipse cx="80" cy="45" rx="32" ry="37" fill="#e1bb86" stroke="#79593e" strokeWidth="2"/><ellipse cx="80" cy="43" rx="29" ry="34" fill={"url(#"+uid+"a)"}/><path d="M58 31Q68 13 87 15" stroke="#fff" opacity=".35" strokeWidth="2" fill="none"/></g>}
 {item.kind==="clothes"&&<g><path d={item.id==="hoodie"?"M65 15Q80 2 95 15L99 25 119 35 133 80 112 86 103 58 105 99H55L57 58 48 86 27 80 41 35 61 25Z":"M63 16L80 25 97 16 127 32 115 56 103 50 106 98H54L57 50 45 56 33 32Z"} fill={"url(#"+uid+"a)"} stroke={c} strokeWidth="2"/><path d="M64 17Q80 38 96 17" stroke="#e9f4f4" strokeWidth="3" fill="none"/>{item.id==="hoodie"&&<><path d="M70 31V49M90 31V49" stroke="#e2ecf6" strokeWidth="2"/><path d="M64 76H96L102 89H58Z" fill="#172c35" opacity=".25"/></>}{item.id==="jersey"&&<path d="M62 65L101 38M63 78L103 51" stroke="#d7e9be" strokeWidth="4" opacity=".55"/>}</g>}
 {item.kind==="glasses"&&<g><path d="M29 45L18 33M131 45L142 33M71 49Q80 41 89 49" stroke="#263b46" strokeWidth="5" fill="none" strokeLinecap="round"/><rect x="28" y="37" width="43" height="32" rx="12" fill="#abc9dc" fillOpacity=".42" stroke="#263b46" strokeWidth="5"/><rect x="89" y="37" width="43" height="32" rx="12" fill="#abc9dc" fillOpacity=".42" stroke="#263b46" strokeWidth="5"/><path d="M36 47L56 42M97 47L117 42" stroke="#fff" opacity=".7" strokeWidth="3" strokeLinecap="round"/></g>}
 {item.kind==="cap"&&<g><path d="M35 66Q34 22 80 19Q126 20 126 67Z" fill={"url(#"+uid+"a)"} stroke="#214b40" strokeWidth="2"/><path d="M79 20Q62 38 65 64M81 20Q100 36 96 65" stroke="#fff" opacity=".2" fill="none"/><path d="M35 66Q54 65 79 66L143 74Q149 86 112 88L58 79Z" fill="#315c49" stroke="#22443b" strokeWidth="2"/><circle cx="80" cy="19" r="4" fill="#2c6e54"/></g>}
 </svg>
}
function stat(item:Item){switch(item.id){case "control":return "Ghid extins";case "speed":return "Putere 120%";case "classic":return "Putere 100%";default:return "Aspect cosmetic"}}

export default function GearLocker({mode,profile,signedIn,busy,mutate,saveAvatar}:{mode:"shop"|"inventory";profile:ArcadeProfile;signedIn:boolean;busy:boolean;mutate:Mutate;saveAvatar:(a:AvatarConfig)=>Promise<void>}){
 const [category,setCategory]=useState<Kind|"all">("all"),[selected,setSelected]=useState<string|null>(null),[rotation,setRotation]=useState(12),[tryOutfit,setTryOutfit]=useState<"punk"|"beach"|null>(null);
 const [character,setCharacter]=useState("");
 const characterAvatar=character?presetAvatar(profile.avatar,character):null;
 const available=catalog.filter(i=>mode==="inventory"?owned(profile,i):true);
 const filtered=available.filter(i=>category==="all"||i.kind===category);
 const focus=available.find(i=>i.id===selected)??null;
 const active={...preview(profile,focus),...(characterAvatar?{avatar:characterAvatar}:{}),previewOutfit:tryOutfit??undefined};
 const total=catalog.filter(i=>owned(profile,i)).length;
 const loadout=catalog.filter(i=>equipped(profile,i));
 return <div className={styles.locker}>
 <div className={styles.lockerTop}><div><span className={styles.kicker}>{mode==="inventory"?"COLECȚIA TA":"POLISPORT GEAR SHOP"}</span><h3>{mode==="inventory"?"Inventar personal":"Magazin de echipamente"}</h3><p className={styles.details}>{mode==="inventory"?"Selectează un articol pentru previzualizare și echipare.":"Încearcă aspectul înainte de cumpărare. Punctele se consumă doar la confirmarea achiziției."}</p></div><div className={styles.collection}><strong>{total}/{catalog.length}</strong><small>articole deținute</small><progress max={catalog.length} value={total}/></div></div>
 <div className={styles.lockerLayout}>
 <aside className={styles.loadout}><div className={styles.loadoutHeader}><span>{focus||tryOutfit||character?"PREVIZUALIZARE":"ECHIPAMENT ACTIV"}</span>{(focus||tryOutfit||character)&&<button type="button" onClick={()=>{setSelected(null);setTryOutfit(null);setCharacter("")}}>Revino</button>}</div><div className={styles.loadoutAvatar}><Avatar3D profile={active} fullBody rotation={rotation}/></div><div className={styles.loadoutRotation}><label>Rotire <span>{rotation}°</span><input aria-label="Rotire echipament pe avatar" type="range" min="-180" max="180" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label></div><div className={styles.loadoutDetails}><strong>{character?modularCatalog.find(r=>r.id===character)?.label:tryOutfit?(tryOutfit==="punk"?"Ținută Punk":"Ținută casual alternativă"):focus?.name??"Jucătorul tău"}</strong><small>{focus||tryOutfit?"Previzualizare locală · nu schimbă inventarul":"Setul echipat în acest moment"}</small><div className={styles.loadoutChips}>{loadout.map(i=><span key={i.id}>{i.name}</span>)}</div></div></aside>
 <div className={styles.lockerItems}>
 {mode==="shop"&&<div className={styles.tryWardrobe}><strong>Personaje · 21 modele</strong><small>Acces gratuit în versiunea de test. Alege individual, rotește și aplică personajul.</small><label>Personaj<select value={character} onChange={e=>{setCharacter(e.target.value);setSelected(null);setTryOutfit(null)}}><option value="">Avatar curent</option>{["male","female"].map(sex=><optgroup key={sex} label={sex==="male"?"Masculin":"Feminin"}>{modularCatalog.filter(r=>r.sex===sex).map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</optgroup>)}</select></label><button type="button" disabled={!characterAvatar||busy} onClick={()=>{if(characterAvatar)void saveAvatar(characterAvatar)}}>Aplică personajul</button><Link href="/beerpong/avatar-lab#modular-wardrobe">Biblioteca 3D →</Link></div>}
 {(profile.rubber!=="standard"||profile.inventory.includes("grip")||profile.inventory.includes("fast"))&&<p className={styles.details}>Fețele vechi nu mai apar în magazin. Bonusurile și achizițiile anterioare sunt păstrate până la migrarea datelor.</p>}
 <div className={styles.filters} role="group" aria-label="Categorii echipament">{(["all",...kinds] as const).map(k=><button key={k} type="button" aria-pressed={category===k} onClick={()=>{setCategory(k);setSelected(null);setTryOutfit(null)}}>{k==="all"?"Toate":titles[k]}</button>)}</div>
 {filtered.length===0&&<div className={styles.emptyGear}>Nu ai încă articole în această categorie. Le poți debloca din magazin.</div>}
 <div className={styles.gearGrid}>{filtered.map(i=>{
 const has=owned(profile,i),on=equipped(profile,i),afford=profile.coins>=i.price;
 return <article className={styles.gearCard} key={i.id} data-selected={focus?.id===i.id} data-equipped={on}>
 <button type="button" className={styles.gearPreview} aria-pressed={focus?.id===i.id} aria-label={"Previzualizează "+i.name} onClick={()=>{setTryOutfit(null);setCharacter("");setSelected(i.id)}}><GearArt item={i}/><span className={styles.gearTag}>{on?"ECHIPAT":has?"DEȚINUT":i.price+" ★"}</span></button>
 <div className={styles.gearInfo}><small>{titles[i.kind]}</small><h4>{i.name}</h4><span className={styles.gearStat}>{stat(i)}</span><p>{i.description}</p></div>
 {on&&(i.kind==="glasses"||i.kind==="cap")?<button type="button" disabled={busy||!signedIn} onClick={()=>{setSelected(null);void mutate("equip",{kind:i.kind,item:"off"},"Accesoriu scos.")}}>Scoate</button>:on?<button type="button" disabled>Echipat</button>:has?<button type="button" disabled={busy||!signedIn} onClick={()=>void mutate("equip",{kind:i.kind,item:i.id},"Echipament selectat. Se aplică la următoarea minge.")}>Echipează</button>:<button type="button" disabled={busy||!signedIn||!afford} onClick={()=>{if(window.confirm("Cumperi "+i.name+" pentru "+i.price+" puncte Arcade?"))void mutate("buy",{item:i.id},"Articol cumpărat. Îl poți echipa din inventar.")}}>{!afford?"Puncte insuficiente":"Cumpără · "+i.price+" ★"}</button>}
 </article>})}</div></div></div></div>
}
