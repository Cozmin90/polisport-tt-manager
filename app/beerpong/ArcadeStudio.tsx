"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import ArcadeAvatar from "../../components/ArcadeAvatar";
import {arcade,catalog,specials,type ArcadeProfile,type AvatarConfig,type Special} from "../../lib/arcade";
import styles from "./arcade.module.css";
const hairOptions=[["short","Scurt"],["long","Lung"],["curly","Creț"],["bun","Prins"],["bald","Ras"]];
const colors=[["black","Negru"],["brown","Șaten"],["blond","Blond"],["red","Roșcat"],["silver","Argintiu"]];
function Field({label,value,options,change}:{label:string;value:string;options:string[][];change:(v:string)=>void}){return <label>{label}<select value={value} onChange={e=>change(e.target.value)}>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
export default function ArcadeStudio({profile,signedIn,onProfile}:{profile:ArcadeProfile;signedIn:boolean;onProfile:(p:ArcadeProfile)=>void}){
 const [tab,setTab]=useState<"avatar"|"shop"|"specials">("avatar"),[draft,setDraft]=useState(profile.avatar),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const avatarKey=JSON.stringify(profile.avatar);
 useEffect(()=>setDraft(JSON.parse(avatarKey) as AvatarConfig),[avatarKey]);
 function edit<K extends keyof AvatarConfig>(k:K,v:AvatarConfig[K]){setDraft(a=>({...a,[k]:v,...(k==="sex"&&v==="female"?{beard:"none" as const}:{})}))}
 async function mutate(action:string,payload:Record<string,unknown>,message:string){if(busy)return;setBusy(true);setError("");setMessage("");try{const p=await arcade<ArcadeProfile>(action,payload);onProfile(p);setMessage(message)}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
 function save(){if(!signedIn){try{localStorage.setItem("polisport-guest-avatar",JSON.stringify(draft));onProfile({...profile,avatar:draft});setMessage("Avatar salvat în acest browser.")}catch{setError("Nu s-a putut salva avatarul.")}}else void mutate("avatar",{avatar:draft},"Avatar salvat în cont.")}
 const count=Object.values(profile.specials).reduce((a,b)=>a+b,0);
 return <section id="arcade" className={styles.studio}>
 <div className={styles.top}><div><span className={styles.kicker}>POLISPORT ARCADE · PROFIL COMUN</span><h2>Avatar și echipament</h2><p className={styles.details}>Joacă demo, strânge puncte, deblochează echipamente și pregătește-te pentru competiție.</p></div><div className={styles.wallet}>★ {profile.coins} puncte Arcade <small> · {profile.earned} câștigate</small></div></div>
 {!signedIn&&<p className={styles.details}>Poți personaliza avatarul local. <Link href="/login?mode=login&beerpong=1">Intră în cont</Link> pentru puncte, echipamente și speciale salvate.</p>}
 <div className={styles.tabs}>{([["avatar","Avatar"],["shop","Magazin & inventar"],["specials","Speciale "+count+"/3"]] as const).map(([v,label])=><button type="button" aria-pressed={tab===v} key={v} onClick={()=>{setTab(v);setMessage("");setError("")}}>{label}</button>)}</div>
 {error&&<p role="alert" className={styles.error}>{error}</p>}{message&&<p role="status" className={styles.success}>{message}</p>}
 {tab==="avatar"&&<div className={styles.editor}><div className={styles.portrait}><ArcadeAvatar profile={{...profile,avatar:draft}}/><small>Avatarul tău · echipament actual</small></div><div className={styles.fields}>
 <Field label="Personaj" value={draft.sex} options={[["male","Băiat"],["female","Fată"]]} change={v=>edit("sex",v as AvatarConfig["sex"])}/>
 <Field label="Tipul părului" value={draft.hair} options={hairOptions} change={v=>edit("hair",v as AvatarConfig["hair"])}/>
 <Field label="Culoarea părului" value={draft.hairColor} options={colors} change={v=>edit("hairColor",v as AvatarConfig["hairColor"])}/>
 <Field label="Nuanța pielii" value={draft.skin} options={[["light","Deschisă"],["medium","Medie"],["dark","Închisă"]]} change={v=>edit("skin",v as AvatarConfig["skin"])}/>
 {draft.sex==="male"&&<Field label="Barbă" value={draft.beard} options={[["none","Fără"],["stubble","Scurtă"],["full","Plină"]]} change={v=>edit("beard",v as AvatarConfig["beard"])}/>}
 <button type="button" className={styles.save} disabled={busy} onClick={save}>Salvează avatarul</button></div></div>}
 {tab==="shop"&&<>{(["wood","rubber","clothes","glasses","cap"] as const).map(kind=><div key={kind}><h3>{({wood:"Lemn / paletă",rubber:"Fețe",clothes:"Îmbrăcăminte",glasses:"Ochelari",cap:"Șapcă"})[kind]}</h3><div className={styles.catalog}>{catalog.filter(item=>item.kind===kind).map(item=>{const owned=item.price===0||profile.inventory.includes(item.id);const equipped=kind==="glasses"?profile.glasses:kind==="cap"?profile.cap:profile[kind]===item.id;return <article className={styles.item} key={item.id} data-equipped={equipped}><h4>{item.name}</h4><p>{item.description}</p><strong>{equipped?"Echipat":owned?"În inventar":item.price+" ★"}</strong>{equipped&&(kind==="glasses"||kind==="cap")?<button disabled={busy||!signedIn} onClick={()=>void mutate("equip",{kind,item:"off"},"Accesoriu scos.")}>Scoate</button>:equipped?<button disabled>Echipat</button>:owned?<button disabled={busy||!signedIn} onClick={()=>void mutate("equip",{kind,item:item.id},"Echipament selectat. Se aplică la următoarea minge.")}>Echipează</button>:<button disabled={busy||!signedIn||profile.coins<item.price} onClick={()=>void mutate("buy",{item:item.id},"Articol cumpărat. Îl poți echipa din inventar.")}>Cumpără · {item.price} ★</button>}</article>})}</div></div>)}</>}
 {tab==="specials"&&<><p className={styles.details}>Maximum 3 speciale în inventar. Se obțin aleatoriu după reușite în demo. Testarea în demo nu consumă stocul; fiecare activare oficială consumă o specială, maximum 3 într-o ediție.</p><div className={styles.specialGrid}>{(Object.keys(specials) as Special[]).map(id=><article key={id} className={styles.special}><b>{specials[id].icon} {specials[id].name} · {profile.specials[id]}</b><p>{specials[id].description}</p></article>)}</div></>}
 </section>
}
