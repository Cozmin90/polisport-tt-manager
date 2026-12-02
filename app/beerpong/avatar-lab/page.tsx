"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import styles from "./lab.module.css";
import CompareGallery from "./CompareGallery";
import ModularWardrobe from "./ModularWardrobe";
type Sex="male"|"female";
type State={hair:string;color:string;rotation:number};
type Status="loading"|"ready"|"error";
type Engine={update:(s:State)=>void;dispose:()=>void};
const options={male:[["SimpleParted","Scurt, cu cărare"],["Buzzed","Tuns scurt"],["none","Fără păr"]],female:[["Long","Păr lung"],["Buns","Cocuri"],["none","Fără păr"]]};
const colors=[["Șaten","#58392b"],["Negru","#25232a"],["Blond","#b89154"],["Roșcat","#984a2f"],["Argintiu","#9a9ca5"]];
function Portrait({sex}:{sex:Sex}){
 const [hair,setHair]=useState(options[sex][0][0]),[color,setColor]=useState(colors[0][1]),[rotation,setRotation]=useState(12),[status,setStatus]=useState<Status>("loading"),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 const host=useRef<HTMLDivElement>(null),engine=useRef<Engine|null>(null),latest=useRef<State>({hair,color,rotation});
 latest.current={hair,color,rotation};
 useEffect(()=>{let active=true;setStatus("loading");setError("");void import("../../../components/arcade3d/quaternius-preview").then(({createQuaterniusPortrait})=>{if(!active||!host.current)return;const e=createQuaterniusPortrait(host.current,sex,(s:Status,m:string)=>{if(active){setStatus(s);setError(m)}}) as Engine;engine.current=e;e.update(latest.current)}).catch(e=>{if(active){setError(String(e));setStatus("error")}});return()=>{active=false;engine.current?.dispose();engine.current=null}},[sex,retry]);
 useEffect(()=>{engine.current?.update({hair,color,rotation})},[hair,color,rotation]);
 return <article className={styles.card}>
 <div className={styles.cardTop}><div><small>QUATERNIUS · SUPERHERO</small><h2>{sex==="male"?"Masculin":"Feminin"}</h2></div><span className={styles.state} data-ready={status==="ready"}>{status==="ready"?"Model real 3D":status==="loading"?"Se încarcă":"Eroare"}</span></div>
 <div className={styles.stage} data-quaternius={status}><div className={styles.canvas} ref={host}/>{status!=="ready"&&<div className={styles.overlay} role={status==="error"?"alert":"status"}>{status==="loading"?"Se încarcă asset-urile originale…":<><span>{error}</span><button type="button" onClick={()=>setRetry(x=>x+1)}>Reîncearcă</button></>}</div>}</div>
 <div className={styles.controls}><label>Coafură<select value={hair} onChange={e=>setHair(e.target.value)}>{options[sex].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <div><span className={styles.label}>Culoare păr</span><div className={styles.colors}>{colors.map(([label,c])=><button type="button" key={c} title={label} aria-label={label} aria-pressed={c===color} onClick={()=>setColor(c)}><span style={{background:c}}/></button>)}</div></div>
 <label>Rotire <span>{rotation}°</span><input type="range" min="-180" max="180" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label>
 </div></article>
}
export default function AvatarLab(){const [baseline,setBaseline]=useState(false);return <main className={styles.lab}>
 <Link className={styles.back} href="/beerpong#arcade">← Înapoi la PoliSport Arcade</Link>
 <header className={styles.hero}><span>POLISPORT ARCADE / LABORATOR 3D</span><h1>Galerie de avatare</h1><p>Compară familii de personaje în aceeași scenă, rotește modelele și testează animațiile înainte de a alege stilul final al jocului.</p></header>
 <ModularWardrobe/>
 <h2 className={styles.sectionTitle}>Compară personaje originale</h2><CompareGallery/>
 <button className={styles.baselineButton} type="button" aria-expanded={baseline} onClick={()=>setBaseline(v=>!v)}>{baseline?"Ascunde":"Arată"} portretele Quaternius Superhero (referință veche)</button>
 {baseline&&<div className={styles.grid}><Portrait sex="male"/><Portrait sex="female"/></div>}
 <p className={styles.note}><strong>Laborator de test:</strong> selecția nu modifică profilul, inventarul, punctele sau personajul din BeerPong. Modelele importate local nu sunt trimise pe server.</p>
 <footer className={styles.credit}>Asset-uri incluse: <a href="https://quaternius.com/packs/ultimatemodularcharacters.html" target="_blank" rel="noreferrer">Quaternius Ultimate Modular Characters</a> · <a href="https://quaternius.com/packs/ultimatemodularwomen.html" target="_blank" rel="noreferrer">Ultimate Modular Women</a> · <a href="https://kenney.nl/assets/mini-characters" target="_blank" rel="noreferrer">Kenney Mini Characters</a> · CC0 1.0. Portretele originale Superhero sunt păstrate ca referință.</footer>
 </main>}
