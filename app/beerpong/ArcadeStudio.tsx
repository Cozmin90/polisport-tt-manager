"use client";
import Image from "next/image";
import Link from "next/link";
import {useState} from "react";
import {arcade,catalog,specials,type ArcadeProfile,type Special} from "../../lib/arcade";
import type {CatalogItem} from "../../lib/beerpongGear";
import styles from "./arcade.module.css";

type Props={profile:ArcadeProfile;signedIn:boolean;onProfile:(p:ArcadeProfile)=>void};
export default function ArcadeStudio({profile,signedIn,onProfile}:Props){
  const [filter,setFilter]=useState("Toate");
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  async function choose(item:CatalogItem,owned:boolean){
    if(busy||!signedIn)return;
    setBusy(true);setError("");setMessage("");
    try{
      const result=await arcade<ArcadeProfile>(owned?"equip":"buy",{item:item.id,kind:item.kind});
      onProfile(result);setMessage(owned?item.name+" se folosește la următoarea minge.":item.name+" a intrat în inventar.");
    }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
  }
  const filters=["Toate","Palete","Îmbrăcăminte","Accesorii"];
  const group=(i:CatalogItem)=>i.kind==="wood"?"Palete":["head","eyes"].includes(i.kind)?"Accesorii":"Îmbrăcăminte";
  const stock=Object.values(profile.specials).reduce((n,x)=>n+x,0);
  return <section id="arcade" className={styles.studio}><div className={styles.top}>
    <div><h2>Magazin Arcade</h2><p className={styles.details}>Câștigi un punct pentru fiecare reușită în demo. Poți echipa articolele cumpărate pe ambele personaje.</p></div>
    <div className={styles.wallet}>★ {profile.coins} puncte Arcade</div></div>
    {!signedIn&&<p><Link href="/login?mode=login&beerpong=1">Intră în cont</Link> pentru a păstra punctele și a cumpăra articole.</p>}
    <div className={styles.marketFilters} role="group" aria-label="Categorii magazin">{filters.map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>
    {error&&<p role="alert" className={styles.error}>{error}</p>}{message&&<p role="status" className={styles.success}>{message}</p>}
    <div className={styles.catalog}>{catalog.filter(i=>filter==="Toate"||group(i)===filter).map(i=>{
      const owned=i.price===0||profile.inventory.includes(i.id);
      const equipped=i.kind==="wood"?profile.wood===i.id:profile.gear[i.kind]===i.id;
      return <article key={i.id} className={styles.item} data-equipped={equipped}>
        <Image unoptimized src={`/tombola/gear/item-${i.id}.webp`} alt="" width={144} height={96} className={styles.marketPhoto}/>
        <h3>{i.name}</h3><p>{i.description}</p><strong>{equipped?"Echipat":owned?"În inventar":i.price+" ★"}</strong>
        <button type="button" disabled={busy||!signedIn||equipped||(!owned&&profile.coins<i.price)} onClick={()=>void choose(i,owned)}>{equipped?"Echipat":owned?"Echipează":"Cumpără"}</button>
      </article>})}</div>
    <h3>Speciale pentru concurs</h3><p>{stock===3?"Ai toate cele trei speciale.":`Următoarea specială se câștigă peste ${50-profile.earned%50} puncte de demo.`} Total câștigat în demo: {profile.earned} puncte.</p>
    <div className={styles.specialGrid}>{(Object.keys(specials) as Special[]).map(id=><div key={id} className={styles.special}>
      <b>{specials[id].icon} {specials[id].name}</b><p>{specials[id].description}</p><strong>{profile.specials[id]?"În inventar":"De obținut"}</strong>
    </div>)}</div>
  </section>;
}
