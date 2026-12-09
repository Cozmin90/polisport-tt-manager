"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabaseClient";

const control = { border: "1px solid #444", borderRadius: 8, padding: "6px 10px", cursor: "pointer" } as const;

export function normalizeContactPhone(raw: string): string | null {
 const p=raw.trim().replace(/[\s().-]/g,"");
 if(/^0\d{9}$/.test(p))return "+40"+p.slice(1);
 if(/^00[1-9]\d{6,14}$/.test(p))return "+"+p.slice(2);
 return /^\+[1-9]\d{6,14}$/.test(p)?p:null;
}

export default function AccountPhone({userId}:{userId:string}){
 const [phone,setPhone]=useState<string|null>(null),[draft,setDraft]=useState(""),[loading,setLoading]=useState(true),[editing,setEditing]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[reload,setReload]=useState(0);
 useEffect(()=>{
  let alive=true;
  setLoading(true);setError("");setNotice("");setPhone(null);setEditing(false);
  async function load(){
   try{
    const {data,error}=await supabase.rpc("player_contact",{p_action:"view",p_player:userId});
    if(error)throw new Error(error.message);
    if(alive)setPhone(typeof data?.phone==="string"?data.phone:null);
   }catch(e){if(alive)setError(e instanceof Error?e.message:String(e));}
   finally{if(alive)setLoading(false);}
  }
  void load();return()=>{alive=false};
 },[userId,reload]);
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(saving)return;
  const normalized=normalizeContactPhone(draft);
  if(draft.trim()&&!normalized){setError("Introdu un număr de telefon valid (07… sau +40…).");return;}
  if(!draft.trim()&&phone&&!window.confirm("Elimini numărul de telefon din profil? Rezervările existente își păstrează datele de contact."))return;
  setSaving(true);setError("");setNotice("");
  try{
   const {data,error}=await supabase.rpc("player_contact",{p_action:"save",p_phone:normalized??"",p_player:userId});
   if(error)throw new Error(error.message);
   setPhone(typeof data?.phone==="string"?data.phone:null);setEditing(false);setNotice("Telefonul a fost actualizat.");
  }catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setSaving(false);}
 }
 return <div style={{display:"grid",gap:6}}>
  {loading?<span>Se încarcă telefonul…</span>:!editing&&error?<div><span role="alert">{error}</span>{" "}<button type="button" style={control} onClick={()=>setReload(n=>n+1)}>Reîncearcă</button></div>:editing?
  <form onSubmit={save} style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
   <input aria-label="Număr de telefon" type="tel" autoComplete="tel" maxLength={40} value={draft} disabled={saving} onChange={e=>setDraft(e.target.value)} placeholder="07… sau +40…" style={{border:"1px solid #444",borderRadius:8,padding:"6px 8px",width:170,maxWidth:"100%"}}/>
   <button type="submit" disabled={saving} style={control}>{saving?"Se salvează…":"Salvează"}</button>
   <button type="button" disabled={saving} style={control} onClick={()=>{setEditing(false);setError("");setDraft(phone??"")}}>Renunță</button>
  </form>:<div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}><b>{phone??"Necompletat"}</b><button type="button" style={control} onClick={()=>{setDraft(phone??"");setEditing(true);setNotice("");setError("")}}>{phone?"Editează":"Adaugă"}</button></div>}
  {editing&&error&&<small role="alert" style={{color:"#b91c1c"}}>{error}</small>}
  {notice&&<small role="status">{notice}</small>}
  <small style={{opacity:0.75}}>Numărul nu este public. Este folosit pentru contact și precompletarea solicitărilor noi de antrenament.</small>
 </div>;
}
