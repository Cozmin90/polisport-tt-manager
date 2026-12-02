"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import catalog from "../../../components/arcade3d/modular-catalog";
import styles from "./lab.module.css";
type Sex="male"|"female";
type Slot="head"|"body"|"legs"|"feet";
type Parts=Record<Slot,string>;
type Meta={status:"loading"|"ready"|"error";error:string;clips:string[];bones:number;triangles:number};
type Engine={load:(source:{parts:Parts})=>Promise<void>;update:(s:{rotation:number;portrait:boolean})=>void;play:(index:number)=>void;dispose:()=>void};
const slots:Slot[]=["head","body","legs","feet"];
const labels:Record<Slot,string>={head:"Cap și coafură",body:"Trunchi / haine",legs:"Pantaloni / picioare",feet:"Încălțăminte"};
const initial=(id:string):Parts=>({head:id,body:id,legs:id,feet:id});
const loading:Meta={status:"loading",error:"",clips:[],bones:0,triangles:0};
export default function ModularWardrobe(){
 const [sex,setSex]=useState<Sex>("male"),[parts,setParts]=useState<Parts>(initial("modular-male")),[rotation,setRotation]=useState(12),[portrait,setPortrait]=useState(false),[meta,setMeta]=useState<Meta>(loading),[clip,setClip]=useState(-1),[retry,setRetry]=useState(0),[message,setMessage]=useState("");
 const host=useRef<HTMLDivElement>(null),engine=useRef<Engine|null>(null);
 const latest=useRef({rotation,portrait});latest.current={rotation,portrait};
 const available=useMemo(()=>catalog.filter(r=>r.sex===sex),[sex]);
 useEffect(()=>{let active=true;setMeta(loading);void import("../../../components/arcade3d/gallery-viewer").then(({createGalleryViewer})=>{if(!active||!host.current)return;const e=createGalleryViewer(host.current,(m:Meta)=>{if(active)setMeta(m)}) as Engine;engine.current=e;e.update(latest.current);void e.load({parts})}).catch(e=>{if(active)setMeta({...loading,status:"error",error:String(e)})});return()=>{active=false;engine.current?.dispose();engine.current=null}},[parts,retry]);
 useEffect(()=>{engine.current?.update({rotation,portrait})},[rotation,portrait]);
 useEffect(()=>{engine.current?.play(clip)},[clip]);
 function changeSex(s:Sex){setSex(s);setParts(initial(s==="male"?"modular-male":"modular-female"));setClip(-1);setMessage("")}
 function changePart(slot:Slot,id:string){setParts(p=>({...p,[slot]:id}));setClip(-1);setMessage("")}
 function preset(id:string){setParts(initial(id));setClip(-1);setMessage("")}
 function save(){try{localStorage.setItem("polisport-modular-fitting",JSON.stringify({sex,parts}));setMessage("Combinația a fost salvată în acest browser.")}catch{setMessage("Nu s-a putut salva combinația.")}}
 function restore(){try{const v=JSON.parse(localStorage.getItem("polisport-modular-fitting")??"null");if(!v||!["male","female"].includes(v.sex)||!slots.every(s=>catalog.some(r=>r.sex===v.sex&&r.id===v.parts?.[s]))){setMessage("Nu există o combinație validă salvată.");return}setSex(v.sex);setParts(v.parts);setClip(-1);setMessage("Combinația salvată a fost încărcată.")}catch{setMessage("Nu există o combinație validă salvată.")}}
 return <section id="modular-wardrobe" className={styles.wardrobe}>
 <header><span>QUATERNIUS · ULTIMATE MODULAR</span><h2>Cabină de probă 3D</h2><p>21 personaje originale · 84 componente de bază. Alege o ținută completă sau combină piesele separat.</p></header>
 <div className={styles.wardrobeLayout}>
 <article className={styles.card}><div className={styles.cardTop}><div><small>AVATAR COMBINAT</small><h2>{sex==="male"?"Masculin":"Feminin"}</h2></div><span className={styles.state} data-ready={meta.status==="ready"}>{meta.status==="ready"?"3D real":meta.status==="loading"?"Se încarcă":"Eroare"}</span></div>
 <div className={styles.wardrobeStage}><div className={styles.canvas} ref={host}/>{meta.status!=="ready"&&<div className={styles.overlay} role={meta.status==="error"?"alert":"status"}>{meta.status==="loading"?"Se asamblează componentele originale…":<><span>{meta.error}</span><button type="button" onClick={()=>setRetry(x=>x+1)}>Reîncearcă</button></>}</div>}</div>
 <div className={styles.controls}><div className={styles.compareButtons}><button type="button" aria-pressed={!portrait} onClick={()=>setPortrait(false)}>Corp întreg</button><button type="button" aria-pressed={portrait} onClick={()=>setPortrait(true)}>Portret</button></div><label>Rotire <span>{rotation}°</span><input type="range" min="-180" max="180" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label>
 {meta.status==="ready"&&<><div className={styles.metrics}><span><b>{meta.bones}</b> articulații</span><span><b>{meta.triangles.toLocaleString("ro-RO")}</b> triunghiuri</span><span><b>{meta.clips.length}</b> animații</span></div><label>Animație<select value={clip} onChange={e=>setClip(Number(e.target.value))}><option value={-1}>Repaus</option>{meta.clips.map((c,i)=>({c,i})).filter(({c})=>/^(idle|walk|run|wave|interact|roll)/i.test(c)&&!/(gun|sword|shoot)/i.test(c)).map(({c,i})=><option key={i} value={i}>{c}</option>)}</select></label></>}</div></article>
 <div className={styles.wardrobeOptions}><div className={styles.compareButtons}><button type="button" aria-pressed={sex==="male"} onClick={()=>changeSex("male")}>Masculin · 11</button><button type="button" aria-pressed={sex==="female"} onClick={()=>changeSex("female")}>Feminin · 10</button></div><div className={styles.controls}><label>Ținută originală<select value={slots.every(s=>parts[s]===parts.body)?parts.body:""} onChange={e=>{if(e.target.value)preset(e.target.value)}}><option value="">Combinație personalizată</option>{available.map(r=><option key={r.id} value={r.id}>{r.label} · {r.name.replaceAll("_"," ")}</option>)}</select></label>
 <div className={styles.partGrid}>{slots.map((slot,i)=><label key={slot}><small>0{i+1}</small> {labels[slot]}<select value={parts[slot]} onChange={e=>changePart(slot,e.target.value)}>{available.map(r=><option key={r.id} value={r.id}>{r.label} · {r.name.replaceAll("_"," ")}</option>)}</select></label>)}</div>
 <div className={styles.compareButtons}><button type="button" onClick={()=>{setParts(Object.fromEntries(slots.map(s=>[s,available[Math.floor(Math.random()*available.length)].id])) as Parts);setClip(-1);setMessage("")}}>Combinație aleatorie</button><button type="button" onClick={()=>preset(parts.body)}>Set complet</button></div><button className={styles.favorite} type="button" disabled={meta.status!=="ready"} onClick={save}>Salvează combinația local</button><button type="button" onClick={restore}>Încarcă combinația salvată</button>{message&&<small role="status">{message}</small>}</div>
 <p className={styles.note}>Piesele păstrează culorile originale. Poți observa eventuale suprapuneri între haine înainte de a le introduce în magazin. Nicio achiziție, fără modificarea contului sau a personajului din joc.</p></div></div></section>
}
