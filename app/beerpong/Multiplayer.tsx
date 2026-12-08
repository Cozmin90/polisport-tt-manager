"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {supabase} from "../../lib/supabaseClient";
import type {ArcadeFlight,ArcadeProfile,ArcadeTable,Special} from "../../lib/arcade";
import TargetGame from "./TargetGame";
import styles from "./arcade.module.css";

type Summary={id:string;title:string;kind:"duel"|"league";state:"lobby"|"playing"|"finished"|"cancelled"};
type Match={id:string;a:string;b:string;ga:number;gb:number;ta:number;tb:number;mine:boolean;myTurn:boolean;turnName:string;done:boolean};
type Room=Summary&{code:string;host:boolean;standings:{rank:number;name:string;mine:boolean;played:number;points:number;difference:number;goals:number}[];matches:Match[]};
const states={lobby:"Înscrieri",playing:"În joc",finished:"Încheiat",cancelled:"Anulat"};
async function request<T>(action:string,payload:Record<string,unknown>={}):Promise<T>{
 const {data,error}=await supabase.rpc("beerpong_lab_rooms",{action,payload});if(error)throw new Error(error.message);return data as T;
}
export default function Multiplayer({signedIn,profile,onProfile}:{signedIn:boolean;profile:ArcadeProfile;onProfile:(p:ArcadeProfile)=>void}){
 const [list,setList]=useState<Summary[]>([]),[room,setRoom]=useState<Room|null>(null),[match,setMatch]=useState<string|null>(null);
 const [kind,setKind]=useState<"duel"|"league">("duel"),[title,setTitle]=useState(""),[code,setCode]=useState("");
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const epoch=useRef(0), locked=useRef(false),createId=useRef("");
 const roomId=room?.id;
 const refresh=useCallback(async()=>{
   if(!signedIn||locked.current)return;const seq=++epoch.current;
   try{if(roomId){const next=await request<Room>("view",{id:roomId});if(seq===epoch.current)setRoom(next);}
   else{const next=await request<Summary[]>("list");if(seq===epoch.current)setList(next);}
   if(seq===epoch.current)setError("");}catch(e){if(seq===epoch.current)setError(e instanceof Error?e.message:String(e));}
 },[signedIn,roomId]);
 useEffect(()=>{const generation=epoch;void refresh();const update=()=>{if(document.visibilityState==="visible")void refresh();};
   const timer=window.setInterval(update,5000);document.addEventListener("visibilitychange",update);
   return()=>{++generation.current;window.clearInterval(timer);document.removeEventListener("visibilitychange",update);};
 },[refresh]);
 async function open(action:string,data:Record<string,unknown>){
   if(locked.current)return;locked.current=true;epoch.current++;setBusy(true);setError("");
   try{const next=await request<Room|null>(action,data);setMatch(null);setRoom(next);if(action==="create"){setTitle("");createId.current="";}}
   catch(e){setError(e instanceof Error?e.message:String(e));}finally{locked.current=false;setBusy(false);}
 }
 const complete=useCallback(()=>{setMatch(null);void refresh();},[refresh]);
 async function game<T extends ArcadeTable|ArcadeFlight>(action:string,data:Record<string,unknown>={}){
   const next=await request<T>(action,{id:roomId,match,...data});if(next.profile)onProfile(next.profile);return next;
 }
 return <section id="multiplayer" className={styles.studio}><h2>Dueluri și turnee</h2>
   <p>Adversarii aruncă pe rând, de câte cinci ori, la aceleași poziții de bază ale halbei. În turneu, fiecare pereche joacă o dată. Victoria valorează 3 puncte, iar egalul 1.</p>
   {!signedIn?<p><Link href="/login?mode=login&beerpong=1">Intră în cont</Link> pentru a crea o cameră sau a intra cu un cod.</p>:<>
   {error&&<p role="alert" className={styles.error}>{error}</p>}
   {!room?<>
     <form className={styles.roomForm} onSubmit={e=>{e.preventDefault();createId.current||=crypto.randomUUID();void open("create",{kind,title:title.trim(),request:createId.current});}}>
       <label>Format<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);createId.current="";}}><option value="duel">Duel între doi jucători</option><option value="league">Turneu fiecare cu fiecare</option></select></label>
       <label>Nume cameră<input required maxLength={70} value={title} onChange={e=>{setTitle(e.target.value);createId.current="";}}/></label><button disabled={busy||!title.trim()}>Creează cameră</button>
     </form>
     <form className={styles.roomForm} onSubmit={e=>{e.preventDefault();void open("join",{code:code.trim()});}}>
       <label>Codul camerei<input required maxLength={10} value={code} autoCapitalize="characters" onChange={e=>setCode(e.target.value.toUpperCase())}/></label>
       <button disabled={busy||code.trim().length!==10}>Intră în cameră</button></form>
     {list.length>0&&<><h3>Camerele mele</h3><ul className={styles.roomList}>{list.map(r=><li key={r.id}><span>{r.title} · {states[r.state]}</span><button disabled={busy} onClick={()=>void open("view",{id:r.id})}>Deschide</button></li>)}</ul></>}
   </>:<>
     <div className={styles.top}><h3>{room.title}</h3><button onClick={()=>{++epoch.current;setRoom(null);setMatch(null);}}>Camerele mele</button></div>
     <p>{states[room.state]} · {room.kind==="duel"?"Duel":"Fiecare cu fiecare"} · {room.standings.length} jucători</p>
     {room.state==="lobby"&&<><p>Trimite adversarilor codul <strong>{room.code}</strong>.</p>
       {room.kind==="duel"?<p>Duelul începe când intră al doilea jucător.</p>:room.host&&<button disabled={busy||room.standings.length<3} onClick={()=>void open("start",{id:room.id})}>Pornește turneul</button>}
       <button disabled={busy} onClick={()=>{if(window.confirm(room.host?"Anulezi camera?":"Părăsești camera?"))void open("leave",{id:room.id});}}>{room.host?"Anulează camera":"Părăsește camera"}</button></>}
     <div className={styles.roomBoard}><table><caption>{room.state==="lobby"?"Participanți":"Clasament"}</caption><thead><tr><th>Loc</th><th>Jucător</th><th>Meciuri</th><th>Dif.</th><th>Puncte</th></tr></thead>
       <tbody>{room.standings.map((p,i)=><tr key={i}><td>{p.rank}</td><td>{p.name}{p.mine?" (tu)":""}</td><td>{p.played}</td><td>{p.difference}</td><td>{p.points}</td></tr>)}</tbody></table></div>
     {room.matches.length>0&&<><h3>Meciuri</h3><ul className={styles.roomList}>{room.matches.map(m=><li key={m.id}><span>{m.a} – {m.b} <strong>{m.ga} – {m.gb}</strong><br/><small>{m.done?"Încheiat":`Aruncări ${m.ta}/5 și ${m.tb}/5 · Rândul lui ${m.turnName}`}</small></span>
       {m.myTurn&&!match&&<button onClick={()=>setMatch(m.id)}>Joacă lovitura</button>}</li>)}</ul></>}
     {match&&<TargetGame key={match} initialScore={0} profile={profile} official={room.kind==="league"} onRoundComplete={complete}
       serve={()=>game<ArcadeTable>("serve")} finish={(token,angle,power)=>game<ArcadeFlight>("throw",{token,angle,power})}
       activate={room.kind==="league"?(special:Special)=>game<ArcadeTable>("activate",{special}):undefined}/>}
   </>}</>}
 </section>;
}
