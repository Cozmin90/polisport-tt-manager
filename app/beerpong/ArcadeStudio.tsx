"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import Avatar3D from "../../components/Avatar3D";
import {arcade,specials,avatarSlots,presetAvatar,type ArcadeProfile,type AvatarConfig,type Special} from "../../lib/arcade";
import styles from "./arcade.module.css";
import GearLocker from "./GearLocker";
import modularCatalog from "../../components/arcade3d/modular-catalog";
const slotNames={head:"Cap / coafură",body:"Trunchi / îmbrăcăminte",legs:"Pantaloni / picioare",feet:"Încălțăminte"};
const colors=[["black","Negru","#282732"],["brown","Șaten","#69412b"],["blond","Blond","#d9ae61"],["red","Roșcat","#9d442d"],["silver","Argintiu","#a9adb9"]] as const;
function Field({label,value,options,change}:{label:string;value:string;options:string[][];change:(v:string)=>void}){return <label>{label}<select value={value} onChange={e=>change(e.target.value)}>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
export default function ArcadeStudio({profile,signedIn,onProfile}:{profile:ArcadeProfile;signedIn:boolean;onProfile:(p:ArcadeProfile)=>void}){
 const [tab,setTab]=useState<"avatar"|"inventory"|"shop"|"specials">("avatar"),[draft,setDraft]=useState(profile.avatar),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [fullBody,setFullBody]=useState(true);
 const [rotation,setRotation]=useState(0);
 const avatarKey=JSON.stringify(profile.avatar);
 useEffect(()=>setDraft(JSON.parse(avatarKey) as AvatarConfig),[avatarKey]);
 function edit<K extends keyof AvatarConfig>(k:K,v:AvatarConfig[K]){setDraft(a=>({...a,[k]:v,...(k==="sex"?{parts:{},...(v==="female"?{beard:"none" as const}:{})}:{})}))}
 async function mutate(action:string,payload:Record<string,unknown>,message:string){if(busy)return;setBusy(true);setError("");setMessage("");try{const p=await arcade<ArcadeProfile>(action,payload);onProfile(p);setMessage(message)}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
 async function saveAvatar(a:AvatarConfig){if(busy)return;setBusy(true);setError("");setMessage("");try{if(!signedIn){localStorage.setItem("polisport-guest-avatar",JSON.stringify(a));onProfile({...profile,avatar:a});}else{const result=await arcade<ArcadeProfile>("avatar",{avatar:a});onProfile({...result,avatar:{...result.avatar,parts:a.parts??{}}});}setMessage("Avatar salvat. Piesele noi sunt memorate în acest browser, pentru test.")}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
 function save(){void saveAvatar({...draft,parts:draft.parts??{}})}
 const available=modularCatalog.filter(r=>r.sex===draft.sex);
 const preset=avatarSlots.every(s=>draft.parts?.[s]&&draft.parts[s]===draft.parts.body)?draft.parts?.body??"":"";
 const count=Object.values(profile.specials).reduce((a,b)=>a+b,0);
 return <section id="arcade" className={styles.studio}>
 <div className={styles.top}><div><span className={styles.kicker}>POLISPORT ARCADE · PROFIL COMUN</span><h2>Avatar și echipament</h2><p className={styles.details}>Joacă demo, strânge puncte, deblochează echipamente și pregătește-te pentru competiție.</p></div><div className={styles.wallet}>★ {profile.coins} puncte Arcade <small> · {profile.earned} câștigate</small></div></div>
 {!signedIn&&<p className={styles.details}>Poți personaliza avatarul local. <Link href="/login?mode=login&beerpong=1">Intră în cont</Link> pentru puncte, echipamente și speciale salvate.</p>}
 <div className={styles.tabs}>{([["avatar","Avatar"],["inventory","Inventar"],["shop","Magazin"],["specials","Speciale "+count+"/3"]] as const).map(([v,label])=><button type="button" aria-pressed={tab===v} key={v} onClick={()=>{setTab(v);setMessage("");setError("")}}>{label}</button>)}</div>
 <p className={styles.details}><Link href="/beerpong/avatar-lab">Compară familiile de avatare 3D →</Link> · laborator vizual, fără schimbarea profilului.</p>
 {error&&<p role="alert" className={styles.error}>{error}</p>}{message&&<p role="status" className={styles.success}>{message}</p>}
 {tab==="avatar"&&<div className={styles.editor}><div className={styles.portrait}><div className={styles.portraitHeader}><span>POLISPORT<br/>ARCADE</span><small>QUATERNIUS MODULAR · 3D</small></div><div className={styles.avatarStage}><Avatar3D profile={{...profile,avatar:draft}} fullBody={fullBody} rotation={rotation}/></div><div className={styles.avatarRotation}><label>Rotire 3D <span>{rotation}°</span><input aria-label="Rotire avatar 3D" type="range" min="-180" max="180" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label></div><div className={styles.portraitFooter}><div><strong>Avatarul tău</strong><small>Componente 3D originale · echipament actual</small></div><button type="button" className={styles.viewToggle} aria-pressed={fullBody} onClick={()=>setFullBody(v=>!v)}>{fullBody?"Portret":"Corp întreg"}</button></div></div><div className={styles.fields}>
 <div className={styles.choiceField}><span>Personaj</span><div className={styles.choices}>{([["male","Masculin"],["female","Feminin"]] as const).map(([id,label])=><button type="button" key={id} aria-pressed={draft.sex===id} onClick={()=>edit("sex",id)}>{label}</button>)}</div></div>
 <Field label="Personaj complet" value={preset} options={[["","Personalizat / implicit"],...available.map(r=>[r.id,r.label])]} change={id=>setDraft(a=>id?presetAvatar(a,id):{...a,parts:{}})}/>
 {avatarSlots.map(slot=><Field key={slot} label={slotNames[slot]} value={draft.parts?.[slot]??""} options={[["","Implicit"],...available.map(r=>[r.id,r.label])]} change={id=>setDraft(a=>({...a,parts:{...a.parts,[slot]:id||undefined}}))}/>)}
 {!draft.parts?.head&&<Field label="Tip de păr (cap implicit)" value={draft.hair} options={[["short","Casual 1"],["long","Casual 2"],["curly","Punk"]]} change={id=>edit("hair",id as AvatarConfig["hair"])}/>}
 {draft.sex==="male"&&<Field label="Barbă suplimentară" value={draft.beard} options={[["none","Fără"],["stubble","Scurtă"],["full","Plină"]]} change={id=>edit("beard",id as AvatarConfig["beard"])}/>}

 <div className={styles.colorField}><span id="arcade-hair-color">Culoarea părului · {colors.find(([id])=>id===draft.hairColor)?.[1]}</span><div className={styles.swatches} role="group" aria-labelledby="arcade-hair-color">{colors.map(([id,name,color])=><button type="button" key={id} aria-label={name} title={name} aria-pressed={draft.hairColor===id} className={styles.swatch} onClick={()=>edit("hairColor",id)}><span style={{background:color}}/></button>)}</div></div>
 <div className={styles.colorField}><span id="arcade-skin">Nuanța pielii</span><div className={styles.swatches} role="group" aria-labelledby="arcade-skin">{([["light","Deschisă","#f4d0b4"],["medium","Medie","#bd8969"],["dark","Închisă","#79513a"]] as const).map(([id,label,color])=><button type="button" className={styles.swatch} key={id} aria-label={label} title={label} aria-pressed={draft.skin===id} onClick={()=>edit("skin",id)}><span style={{background:color}}/></button>)}</div></div>
 <p className={styles.details}>Coafura originală se schimbă prin alegerea capului. Modelele cu cască, mască sau materiale integrate pot să nu afișeze schimbarea culorii pielii ori părului. Barba suplimentară este experimentală; detaliile integrate în capul original rămân. Piesele noi se salvează local în această versiune de test.</p>
 <div className={styles.editorActions}><button type="button" className={styles.resetAvatar} disabled={busy} onClick={()=>setDraft(profile.avatar)}>Resetează</button><button type="button" disabled={busy} onClick={save}>Salvează avatarul</button></div></div></div>}
 {(tab==="shop"||tab==="inventory")&&<GearLocker key={tab} mode={tab} profile={profile} signedIn={signedIn} busy={busy} mutate={mutate} saveAvatar={saveAvatar}/>}
 {tab==="specials"&&<><p className={styles.details}>Maximum 3 speciale în inventar. Se obțin aleatoriu după reușite în demo. Testarea în demo nu consumă stocul; fiecare activare oficială consumă o specială, maximum 3 într-o ediție.</p><div className={styles.specialGrid}>{(Object.keys(specials) as Special[]).map(id=><article key={id} className={styles.special}><b>{specials[id].icon} {specials[id].name} · {profile.specials[id]}</b><p>{specials[id].description}</p></article>)}</div></>}
 </section>
}
