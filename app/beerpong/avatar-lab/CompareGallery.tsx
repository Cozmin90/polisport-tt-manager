"use client";
import {useEffect,useRef,useState} from "react";
import styles from "./lab.module.css";
import catalog from "../../../components/arcade3d/modular-catalog";
const sources=[
 ...catalog.map(r=>({id:r.id,family:"Quaternius Modular",label:(r.sex==="male"?"Masculin":"Feminin")+" · "+r.label,file:r.id+".glb"})),
 {id:"kenney-male",family:"Kenney Mini",label:"Masculin · A",file:"kenney-male.glb"},
 {id:"kenney-female",family:"Kenney Mini",label:"Feminin · A",file:"kenney-female.glb"}
] as const;
type Meta={status:"loading"|"ready"|"error";error:string;clips:string[];bones:number;triangles:number};
type Engine={load:(source:string|File)=>Promise<void>;update:(s:{rotation:number;portrait:boolean})=>void;play:(index:number)=>void;dispose:()=>void};
const loading:Meta={status:"loading",error:"",clips:[],bones:0,triangles:0};
function CompareSlot({label,id,setId,rotation,portrait,onFavorite}:{label:string;id:string;setId:(id:string)=>void;rotation:number;portrait:boolean;onFavorite:(label:string)=>void}){
 const host=useRef<HTMLDivElement>(null),engine=useRef<Engine|null>(null),[file,setFile]=useState<File|null>(null),[meta,setMeta]=useState<Meta>(loading),[clip,setClip]=useState(-1),[retry,setRetry]=useState(0);
 const src=sources.find(s=>s.id===id);
 const source:string|File|null=id==="local"?file:src?"/arcade3d/gallery-v1/"+src.file:null;
 const latest=useRef({rotation,portrait});latest.current={rotation,portrait};
 useEffect(()=>{if(!source)return;let active=true;setMeta(loading);setClip(-1);
 void import("../../../components/arcade3d/gallery-viewer").then(({createGalleryViewer})=>{if(!active||!host.current)return;const e=createGalleryViewer(host.current,(m:Meta)=>{if(active)setMeta(m)}) as Engine;engine.current=e;e.update(latest.current);void e.load(source)}).catch(e=>{if(active)setMeta({...loading,status:"error",error:String(e)})});
 return()=>{active=false;engine.current?.dispose();engine.current=null}},[source,retry]);
 useEffect(()=>{engine.current?.update({rotation,portrait})},[rotation,portrait]);
 useEffect(()=>{engine.current?.play(clip)},[clip]);
 return <article className={styles.card}>
 <div className={styles.cardTop}><div><small>{label}</small><h2>{src?.family??"Model local"}</h2></div><span className={styles.state} data-ready={!!source&&meta.status==="ready"}>{!source?"Alege fișierul":meta.status==="ready"?"3D real":meta.status==="loading"?"Se încarcă":"Eroare"}</span></div>
 <div className={styles.controls}><label>Familie / personaj<select value={id} onChange={e=>setId(e.target.value)}>{sources.map(s=><option key={s.id} value={s.id}>{s.family} — {s.label}</option>)}<option value="local">Import local GLB</option></select></label>
 {id==="local"&&<label>Fișier GLB (max. 50 MB)<input type="file" accept=".glb,model/gltf-binary" onChange={e=>{const f=e.target.files?.[0];if(f){if(f.size>50*1024*1024){setFile(null);setMeta({...loading,status:"error",error:"Fișierul depășește 50 MB."});return}setFile(f)}}}/><small>Rămâne în browser, nu este încărcat pe server.</small></label>}</div>
 <div className={styles.stage} data-gallery={source?meta.status:"empty"}><div className={styles.canvas} ref={host}/>{(!source||meta.status!=="ready")&&<div className={styles.overlay} role={meta.status==="error"?"alert":"status"}>{!source?(meta.error||"Alege un fișier GLB local."):meta.status==="loading"?"Se încarcă modelul 3D…":<><span>{meta.error}</span><button type="button" onClick={()=>setRetry(x=>x+1)}>Reîncearcă</button></>}</div>}</div>
 <div className={styles.controls}>{source&&meta.status==="ready"&&<><div className={styles.metrics}><span><b>{meta.bones}</b> articulații</span><span><b>{meta.triangles.toLocaleString("ro-RO")}</b> triunghiuri</span><span><b>{meta.clips.length}</b> animații</span></div><label>Animație<select value={clip} onChange={e=>setClip(Number(e.target.value))}><option value={-1}>Poziție de repaus</option>{meta.clips.map((c,i)=><option key={i} value={i}>{c}</option>)}</select></label><button className={styles.favorite} type="button" onClick={()=>onFavorite(src?src.family+" — "+src.label:file?.name??"Model local")}>Prefer acest model</button></>}<small>{src?"CC0 · model original al bibliotecii, nemodificat":"Licența modelului importat trebuie verificată înainte de integrare."}</small></div>
 </article>
}
export default function CompareGallery(){
 const [a,setA]=useState<string>("modular-male"),[b,setB]=useState<string>("modular-female"),[rotation,setRotation]=useState(12),[portrait,setPortrait]=useState(false),[favorite,setFavorite]=useState("");
 useEffect(()=>{try{setFavorite(localStorage.getItem("polisport-avatar-gallery-favorite")??"")}catch{}},[]);
 function choose(label:string){setFavorite(label);try{localStorage.setItem("polisport-avatar-gallery-favorite",label)}catch{}}
 return <section><div className={styles.compareTools}><div><b>Compară două modele 3D reale</b><small>Același fundal, lumină, unghi și înălțime normalizată.</small></div><div className={styles.compareButtons}><button type="button" aria-pressed={!portrait} onClick={()=>setPortrait(false)}>Corp întreg</button><button type="button" aria-pressed={portrait} onClick={()=>setPortrait(true)}>Portret</button></div><label>Rotire comună · {rotation}°<input type="range" min="-180" max="180" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label></div>
 <div className={styles.grid}><CompareSlot label="MODEL A" id={a} setId={setA} rotation={rotation} portrait={portrait} onFavorite={choose}/><CompareSlot label="MODEL B" id={b} setId={setB} rotation={rotation} portrait={portrait} onFavorite={choose}/></div>
 {favorite&&<p role="status" className={styles.note}><strong>Preferința ta:</strong> {favorite} · salvată local. <button type="button" onClick={()=>{setFavorite("");try{localStorage.removeItem("polisport-avatar-gallery-favorite")}catch{}}}>Șterge</button></p>}
 <h2 className={styles.sectionTitle}>Alte familii de explorat</h2><p className={styles.subtext}>Descarcă un GLB dacă pachetul îl oferă și importă-l în Model A sau B. Aceste pachete nu sunt incluse pe server.</p>
 <div className={styles.sources}>
 {[
 ["ITHappy Creative Characters FREE","Modular · glTF · verificare licență","https://ithappystudios.com/free/creative-characters-free/"],
 ["ThreeDee Chibiz","Chibi sport · pachet comercial","https://threedeeshop.gumroad.com/l/chibiz?layout=profile"],
 ["IZIGAMES Casual Characters FREE","Personaje articulate · GLB","https://www.fab.com/listings/41894633-7d07-4279-8303-d462f5da91db"],
 ["Stylized Casual Characters","Referința vizuală aleasă · preț neconfirmat","https://www.fab.com/listings/44923d1b-b26e-4ba0-94e8-7d498653b63c"]
 ].map(([name,desc,url])=><article key={name}><b>{name}</b><small>{desc}</small><a href={url} target="_blank" rel="noreferrer">Vezi pachetul ↗</a></article>)}</div>
 </section>
}
