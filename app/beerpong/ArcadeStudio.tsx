"use client";
import {useState} from "react";
import Link from "next/link";
import {arcade,catalog,type ArcadeProfile} from "../../lib/arcade";
import styles from "./arcade.module.css";
export default function ArcadeStudio({profile,signedIn,onProfile}:{profile:ArcadeProfile;signedIn:boolean;onProfile:(p:ArcadeProfile)=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 async function mutate(action:"buy"|"equip",item:string){if(busy||!signedIn)return;setBusy(true);setError("");setMessage("");try{onProfile(await arcade<ArcadeProfile>(action,action==="buy"?{item}:{kind:"wood",item}));setMessage(action==="buy"?"Paletă cumpărată. O poți echipa acum.":"Paletă selectată pentru următoarea minge.")}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
 return <section id="arcade" className={styles.studio}><div className={styles.top}><div><span className={styles.kicker}>POLISPORT ARCADE</span><h2>Palete și puncte</h2><p className={styles.details}>Alege una dintre cele trei palete. Specialele sunt disponibile în joc.</p></div><div className={styles.wallet}>★ {profile.coins} puncte Arcade</div></div>
 {!signedIn&&<p><Link href="/login?mode=login&beerpong=1">Intră în cont</Link> pentru a cumpăra și echipa palete.</p>}
 {error&&<p role="alert" className={styles.error}>{error}</p>}{message&&<p role="status" className={styles.success}>{message}</p>}
 <div className={styles.catalog}>{catalog.map(i=>{const owned=i.price===0||profile.inventory.includes(i.id),equipped=profile.wood===i.id;return <article key={i.id} className={styles.item} data-equipped={equipped}><h4>{i.name}</h4><p>{i.description}</p><strong>{equipped?"Echipată":owned?"Deținută":i.price+" ★"}</strong><button type="button" disabled={busy||!signedIn||equipped||(!owned&&profile.coins<i.price)} onClick={()=>{if(owned)void mutate("equip",i.id);else if(window.confirm("Cumperi "+i.name+" pentru "+i.price+" puncte Arcade?"))void mutate("buy",i.id)}}>{equipped?"Echipată":owned?"Echipează":"Cumpără"}</button></article>})}</div></section>
}
