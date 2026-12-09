"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabaseClient";
import styles from "./training.module.css";
import { TrainingInbox } from "../../components/TrainingNotifications";
import { downloadTrainingVoucher, type TrainingVoucherImage } from "./voucherDownload";

type Slot = {id:string; starts:string; ends:string; coach:string; location:string; notes:string; kind:"individual"|"group"; capacity:number; accepts_vouchers:boolean; reserved_vouchers:number; approval:boolean; cancelled:boolean; free:number; standard_free:number; pending:number};
type Booking = {id:string; slot_id:string; status:string; name:string|null; phone?:string|null; voucher_serial:string|null; voucher_source:string|null; mine:boolean};
type Voucher = {id:string; serial:string; source:string; edition_title:string|null; state:string};
type Issued = {serial:string; code:string|null; source:string; recipient?:string|null; claimed:boolean; state:string};
type View = {admin:boolean; profile_phone?:string|null; slots:Slot[]; bookings:Booking[]; vouchers:Voucher[]; issued:Issued[]};
type Player = {id:string; name:string};
const statuses:Record<string,string>={PENDING:"În așteptare",CONFIRMED:"Confirmat",COMPLETED:"Efectuat",CANCELLED:"Anulat",REJECTED:"Respins",AVAILABLE:"Disponibil",RESERVED:"Rezervat",USED:"Utilizat"};
const sources:Record<string,string>={beerpong:"BeerPong",gift:"Cadou",admin:"Acordat de admin"};
const day = (date:string) => new Intl.DateTimeFormat("ro-RO",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Europe/Bucharest"}).format(new Date(date));
const hour = (date:string) => new Intl.DateTimeFormat("ro-RO",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Europe/Bucharest"}).format(new Date(date));
const active = (b:Booking) => ["PENDING","CONFIRMED"].includes(b.status);
async function api<T>(action:string,payload:Record<string,unknown>={}):Promise<T>{
 if(action==="edit_slot"){
  const {data,error}=await supabase.rpc("training_edit_slot",{payload});
  if(error) throw new Error(error.message);
  return data as T;
 }
 if(action==="issue_auto"){
  const {data,error}=await supabase.rpc("training_voucher_auto",{action:"issue",payload});
  if(error) throw new Error(error.message);
  return data as T;
 }
 const {data,error}=await supabase.rpc("training_portal",{action,payload});
 if(error) throw new Error(error.message);
 return data as T;
}
function Status({value}:{value:string}){return <span className={styles.status} data-state={value}>{statuses[value]??value}</span>}
function SlotSummary({slot}:{slot:Slot}){
 return <><div className={styles.eyebrow}>{day(slot.starts)}</div><h3 className={styles.time}>{hour(slot.starts)} – {hour(slot.ends)}</h3><div className={styles.meta}>{slot.kind==="individual"?"Individual":"De grup"} · {slot.location}</div><p className={styles.meta}>Antrenor: <strong>{slot.coach}</strong></p></>;
}
function PublishForm({run,busy}:{run:Run;busy:boolean}){
 const [kind,setKind]=useState("individual"),[capacity,setCapacity]=useState(1),[accept,setAccept]=useState(true),[reserve,setReserve]=useState(0);
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault(); const form=new FormData(e.currentTarget);
  const date=String(form.get("date")), start=String(form.get("start")),end=String(form.get("end"));
  void run("publish",{starts:date+"T"+start,ends:date+"T"+end,coach:form.get("coach"),location:form.get("location"),notes:form.get("notes"),kind,capacity:kind==="individual"?1:capacity,accepts_vouchers:accept,reserved_vouchers:accept?Math.min(reserve,kind==="individual"?1:capacity):0,approval:form.get("approval")==="on",weeks:Number(form.get("weeks"))},"Intervalele au fost publicate.");
 }
 return <form className={styles.form} onSubmit={submit}><h3>Publică intervale de antrenament</h3>
  <div className={styles.fields}><label>Data<input required type="date" name="date"/></label><label>Început<input required type="time" name="start" defaultValue="14:00"/></label><label>Final<input required type="time" name="end" defaultValue="15:00"/></label><label>Tip<select value={kind} onChange={e=>{setKind(e.target.value);setReserve(0);setCapacity(e.target.value==="individual"?1:4)}}><option value="individual">Individual</option><option value="group">De grup</option></select></label><label>Capacitate<input type="number" min="1" max="30" value={capacity} disabled={kind==="individual"} onChange={e=>{setCapacity(Number(e.target.value));setReserve(v=>Math.min(v,Number(e.target.value)))}} required/></label><label>Repetă săptămânal (număr de săptămâni)<input type="number" name="weeks" min="1" max="12" defaultValue="1" required/></label><label>Antrenor<input name="coach" maxLength={100} required/></label><label>Locație<input name="location" maxLength={160} defaultValue="Sala PoliSport-TT" required/></label></div>
  <label>Observații<textarea name="notes" rows={2} maxLength={1000}/></label>
  <label className={styles.check}><input type="checkbox" checked={accept} onChange={e=>{setAccept(e.target.checked);if(!e.target.checked)setReserve(0)}}/> Acceptă vouchere</label>
  {accept&&<label>Locuri exclusiv pentru vouchere<input type="number" min="0" max={kind==="individual"?1:capacity} value={reserve} onChange={e=>setReserve(Number(e.target.value))}/><small>Locurile rezervate nu pot fi ocupate de solicitări standard.</small></label>}
  <label className={styles.check}><input type="checkbox" name="approval" defaultChecked/> Necesită confirmare de către administrator</label><small>Orele sunt interpretate în fusul Europe/Bucharest. Pentru sesiuni recurente se publică același interval în fiecare săptămână.</small>
  <button disabled={busy}>Publică antrenamentul</button>
 </form>;
}
type Run=(action:string,payload:Record<string,unknown>,message:string)=>Promise<boolean>;
function IssueForm({run,busy}:{run:Run;busy:boolean}){
 const [mode,setMode]=useState("gift"),[query,setQuery]=useState(""),[players,setPlayers]=useState<Player[]>([]),[player,setPlayer]=useState(""),[searchError,setSearchError]=useState(""),[searching,setSearching]=useState(false);
 const [nextSerial,setNextSerial]=useState<string|null>(null),[serialError,setSerialError]=useState(""),[serialRevision,setSerialRevision]=useState(0);
 useEffect(()=>{
  let alive=true;
  async function loadNext(){
   try{
    const {data,error}=await supabase.rpc("training_voucher_auto",{action:"next",payload:{}});
    if(error)throw new Error(error.message);
    const serial=(data as {serial?:string}|null)?.serial;
    if(!serial)throw new Error("Nu am putut determina următorul număr.");
    if(alive){setNextSerial(serial);setSerialError("");}
   }catch(e){
    if(alive){setNextSerial(null);setSerialError(e instanceof Error?e.message:String(e));}
   }
  }
  void loadNext();
  return()=>{alive=false};
 },[serialRevision]);
 async function search(){setSearching(true);setSearchError("");setPlayer("");try{setPlayers(await api<Player[]>("find_players",{query}));}catch(e){setSearchError(e instanceof Error?e.message:String(e));}finally{setSearching(false);}}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!nextSerial||(mode==="admin"&&!player))return;
  if(await run("issue_auto",{player:mode==="admin"?player:null},"Voucher emis. Numărul și codul de revendicare au fost generate automat.")){
   setPlayer("");setPlayers([]);setQuery("");setNextSerial(null);setSerialRevision(n=>n+1);
  }
 }
 return <form className={styles.form} onSubmit={submit}>
  <h3>Emite un voucher</h3>
  <label>Numărul următorului voucher (automat)
   <input readOnly value={nextSerial??"Se verifică…"} aria-label="Număr voucher atribuit automat" />
   <small>Numărul este stabilit de sistem la emitere, pornind de la ultimul număr folosit. Nu trebuie completat manual.</small>
  </label>
  {serialError&&<div role="alert" className={styles.error}>Nu am putut verifica numerotarea: {serialError} <button type="button" className={styles.secondary} onClick={()=>setSerialRevision(n=>n+1)}>Reîncearcă</button></div>}
  <label>Tip<select value={mode} onChange={e=>{setMode(e.target.value);setPlayer("")}}><option value="gift">Cadou, cu cod unic</option><option value="admin">Atribuit unui jucător</option></select></label>
  {mode==="admin"&&<>
   <label>Caută jucător<input value={query} onChange={e=>{setQuery(e.target.value);setPlayer("");setPlayers([])}} placeholder="Nume (min. 2 caractere)"/></label>
   <button type="button" className={styles.secondary} disabled={searching||query.trim().length<2} onClick={()=>void search()}>Caută</button>
   {searchError&&<p role="alert">{searchError}</p>}
   {players.length>0&&<label>Jucător<select required value={player} onChange={e=>setPlayer(e.target.value)}><option value="">Alege contul</option>{players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
  </>}
  <button disabled={busy||!nextSerial||(mode==="admin"&&!player)}>Emite voucherul {nextSerial?"nr. "+nextSerial:""}</button>
  <small>La voucherele cadou, codul unic de revendicare va fi afișat în lista voucherelor emise. Acesta este diferit de numărul voucherului.</small>
 </form>;
}
function IssuedVoucherRow({voucher}:{voucher:Issued}){
 const [saving,setSaving]=useState(false);
 const [downloadError,setDownloadError]=useState("");
 async function handleDownload(){
  if(saving)return;
  setSaving(true);
  setDownloadError("");
  try{
   const {data,error}=await supabase.rpc("training_voucher_download_info",{p_serial:voucher.serial});
   if(error)throw new Error(error.message);
   if(!data || typeof (data as TrainingVoucherImage).serial!=="string"){
    throw new Error("Voucherul nu a putut fi încărcat.");
   }
   await downloadTrainingVoucher(data as TrainingVoucherImage);
  }catch(e){setDownloadError(e instanceof Error?e.message:String(e));}
  finally{setSaving(false);}
 }
 return <article className={styles.voucherBooking}>
  <div className={styles.issuedVoucherInfo}>
   <strong>🎟 Voucher nr. {voucher.serial}{voucher.recipient ? ` · ${voucher.recipient}` : ""}</strong>
   <p className={styles.meta}>{sources[voucher.source]} · {voucher.state==="USED"?"Utilizat":voucher.source==="beerpong"?"Câștigat la competiția BeerPong":voucher.source==="admin"?"Atribuit direct unui jucător":voucher.claimed?"Revendicat":"Nerevendicat"}</p>
   {voucher.code&&<><small>Cod privat de transmis beneficiarului</small><code className={styles.code}>{voucher.code}</code></>}
   {(voucher.source==="admin"||voucher.source==="beerpong")&&<small>Voucher nominal: este deja în contul beneficiarului și nu necesită cod de revendicare.</small>}
   {downloadError&&<p role="alert" className={styles.downloadError}>{downloadError}</p>}
  </div>
  <div className={styles.issuedVoucherActions}>
   <Status value={voucher.state}/>
   <button type="button" disabled={saving} onClick={()=>void handleDownload()}>
    {saving?"Se creează imaginea…":voucher.state==="USED"?"Descarcă dovada (PNG)":"Descarcă voucher (PNG)"}
   </button>
  </div>
 </article>;
}

function validContactPhone(value:string){
 const p=value.trim().replace(/[\s().-]/g,"");
 return /^(0\d{9}|\+[1-9]\d{6,14}|00[1-9]\d{6,14})$/.test(p);
}
function BookingContact({booking}:{booking:Booking}){
 if(!booking.phone)return <small>Telefon necompletat</small>;
 const digits=booking.phone.replace(/\D/g,"");
 return <div className={styles.meta}><span>{booking.phone}</span>{" · "}<a href={"https://wa.me/"+digits} target="_blank" rel="noopener noreferrer" aria-label={"Deschide WhatsApp pentru "+(booking.name??"jucător")}>Mesaj WhatsApp ↗</a></div>;
}
function OwnBookingContact({booking,profilePhone,run,busy}:{booking:Booking;profilePhone:string|null;run:Run;busy:boolean}){
 const [phone,setPhone]=useState(booking.phone??profilePhone??"");
 const [editing,setEditing]=useState(!booking.phone);
 return <div>{booking.phone&&<small>Telefon de contact: {booking.phone}</small>}
 {editing?<form className={styles.reserveForm} onSubmit={async e=>{e.preventDefault();if(!validContactPhone(phone))return;if(await run("update_contact",{booking:booking.id,phone},"Telefonul de contact a fost actualizat."))setEditing(false)}}>
 <label>Telefon de contact<input type="tel" autoComplete="tel" required maxLength={40} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="07… sau +40…"/></label>
 <small>Doar administratorii îl pot vedea, pentru organizarea antrenamentului.</small>
 <button type="submit" disabled={busy||!validContactPhone(phone)}>Salvează telefonul</button>
 {booking.phone&&<button type="button" className={styles.secondary} disabled={busy} onClick={()=>{setEditing(false);setPhone(booking.phone??"")}}>Renunță</button>}
 </form>:<div><button type="button" className={styles.secondary} disabled={busy} onClick={()=>{setPhone(booking.phone??profilePhone??"");setEditing(true)}}>Modifică telefonul</button></div>}</div>;
}
function ReserveForm({slot,vouchers,run,busy,profilePhone}:{slot:Slot;vouchers:Voucher[];run:Run;busy:boolean;profilePhone:string|null}){
 const [method,setMethod]=useState("standard"),[selected,setSelected]=useState(""),[code,setCode]=useState("");
 const [phone,setPhone]=useState(profilePhone??"");
 const available=vouchers.filter(v=>v.state==="AVAILABLE");
 const withVoucher=method!=="standard";
 const full=slot.free<=0;
 const voucherOnly=!withVoucher&&slot.standard_free<=0&&!full;
 const blocked=full||!validContactPhone(phone)||(withVoucher?(!slot.accepts_vouchers||(method==="owned"&&!selected)||(method==="code"&&!code.trim())):slot.standard_free<=0);
 const buttonLabel=full?"Toate locurile sunt ocupate":voucherOnly?"Disponibil doar cu voucher":slot.approval?"Solicită rezervare":"Rezervă antrenament";
 async function submit(e:FormEvent){e.preventDefault();if(blocked)return;await run("request",{slot:slot.id,phone,voucher:method==="owned"?selected:null,code:method==="code"?code:""},slot.approval?"Cererea a fost trimisă. Așteaptă confirmarea.":"Rezervarea a fost confirmată.");}
 return <form onSubmit={submit} className={styles.reserveForm}><label>Tip rezervare<select value={method} disabled={full||busy} onChange={e=>setMethod(e.target.value)}><option value="standard">Standard</option>{slot.accepts_vouchers&&available.length>0&&<option value="owned">Cu voucher din cont</option>}{slot.accepts_vouchers&&<option value="code">Cu cod de voucher cadou</option>}</select></label>{method==="owned"&&<label>Voucher<select value={selected} disabled={full||busy} onChange={e=>setSelected(e.target.value)} required><option value="">Alege voucherul</option>{available.map(v=><option key={v.id} value={v.id}>{v.serial} · {sources[v.source]} {v.edition_title??""}</option>)}</select></label>}{method==="code"&&<label>Cod unic<input value={code} disabled={full||busy} onChange={e=>setCode(e.target.value)} required autoComplete="off" maxLength={40}/></label>}<label>Telefon de contact<input type="tel" autoComplete="tel" required maxLength={40} value={phone} disabled={busy||full} placeholder="07… sau +40…" onChange={e=>setPhone(e.target.value)}/><small>Numărul este transmis doar administratorilor pentru organizarea antrenamentului.</small>{phone&&!validContactPhone(phone)&&<small>Introdu un număr românesc de 10 cifre sau un număr cu prefix internațional (+…).</small>}</label><button className={full||voucherOnly?styles.unavailableButton:withVoucher?styles.goldButton:undefined} disabled={busy||blocked}>{buttonLabel}</button>{!full&&!voucherOnly&&!validContactPhone(phone)&&<small>Completează un număr de telefon valid pentru a trimite solicitarea.</small>}{voucherOnly&&<small>Mai sunt disponibile doar locuri dedicate voucherelor. Alege o rezervare cu voucher.</small>}{slot.approval&&!full&&!voucherOnly&&<small>Cererea nu garantează locul până la confirmare. Voucherele au prioritate.</small>}</form>;
}

function AdminAgenda({slots,bookings}:{slots:Slot[];bookings:Booking[]}){
 const rows=slots.map(slot=>({
  slot,
  confirmed:bookings.filter(b=>b.slot_id===slot.id&&b.status==="CONFIRMED"),
  pending:bookings.filter(b=>b.slot_id===slot.id&&b.status==="PENDING")
 })).filter(row=>row.confirmed.length>0||row.pending.length>0);
 return <div className={styles.adminAgenda}>
  <div className={styles.sectionHead}><h3>Agenda antrenamentelor</h3><span>{rows.length} intervale cu programări sau cereri</span></div>
  <p className={styles.meta}>Centralizator cronologic al antrenamentelor în curs și viitoare. Sunt afișate separat rezervările confirmate și cererile care așteaptă aprobarea.</p>
  {!rows.length?<p>Nu ai momentan antrenamente confirmate sau cereri viitoare.</p>:
  <div className={styles.agendaScroll} role="region" aria-label="Tabel centralizator antrenamente" tabIndex={0}>
   <table className={styles.agendaTable}>
    <thead><tr><th scope="col">Data</th><th scope="col">Ora</th><th scope="col">Cu cine (confirmat)</th><th scope="col">Cereri de aprobat</th><th scope="col">Antrenament</th></tr></thead>
    <tbody>{rows.map(({slot,confirmed,pending})=><tr key={slot.id}>
      <td><strong>{day(slot.starts)}</strong></td>
      <td className={styles.agendaTime}>{hour(slot.starts)} – {hour(slot.ends)}</td>
      <td>{confirmed.length?confirmed.map(b=><div key={b.id} className={styles.agendaPerson}>{b.name??"Jucător"}{b.voucher_serial?<span title="Rezervare cu voucher"> 🎟</span>:null}<BookingContact booking={b}/></div>):<span className={styles.mutedCell}>—</span>}</td>
      <td>{pending.length?<><span className={styles.pendingCount}>{pending.length} în așteptare</span>{pending.map(b=><div key={b.id} className={styles.agendaPerson}>{b.name??"Jucător"}<BookingContact booking={b}/></div>)}</>:<span className={styles.mutedCell}>—</span>}</td>
      <td><span className={styles.agendaKind}>{slot.kind==="individual"?"Individual":"De grup"}</span><div className={styles.meta}>{slot.coach} · {slot.location}</div><a className={styles.agendaJump} href={"#admin-slot-"+slot.id}>Vezi detalii</a></td>
    </tr>)}</tbody>
   </table>
  </div>}
 </div>;
}
function localDateTime(date:string){
 const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Bucharest",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(date));
 const part=(type:string)=>parts.find(p=>p.type===type)?.value??"";
 return part("year")+"-"+part("month")+"-"+part("day")+"T"+part("hour")+":"+part("minute");
}
function EditSlotForm({slot,bookings,run,busy,onClose}:{slot:Slot;bookings:Booking[];run:Run;busy:boolean;onClose:()=>void}){
 const [kind,setKind]=useState(slot.kind),[capacity,setCapacity]=useState(slot.capacity),[accept,setAccept]=useState(slot.accepts_vouchers),[reserve,setReserve]=useState(slot.reserved_vouchers);
 const [failed,setFailed]=useState(false);
 const hasBookings=bookings.some(active);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const form=new FormData(e.currentTarget);
  const starts=String(form.get("starts")),ends=String(form.get("ends"));
  const coach=String(form.get("coach")).trim(),location=String(form.get("location")).trim();
  if(hasBookings&&(starts!==localDateTime(slot.starts)||ends!==localDateTime(slot.ends)||coach!==slot.coach||location!==slot.location)){
   if(!window.confirm("Există cereri sau rezervări active. Acestea vor fi păstrate cu noile date. Anunță participanții despre schimbare. Continui?"))return;
  }
  setFailed(false);
  if(await run("edit_slot",{slot:slot.id,starts,ends,coach,location,notes:form.get("notes"),kind,capacity,accepts_vouchers:accept,reserved_vouchers:accept?reserve:0,approval:form.get("approval")==="on"},"Anunțul a fost actualizat. Rezervările existente au fost păstrate."))onClose();
  else setFailed(true);
 }
 return <form className={styles.form} onSubmit={submit}>
  <h3>Editează anunțul</h3>
  {hasBookings&&<p className={styles.meta}>Rezervările și cererile existente se păstrează. Informează participanții dacă modifici data, ora, locația sau antrenorul.</p>}
  <div className={styles.fields}>
   <label>Început<input required type="datetime-local" name="starts" defaultValue={localDateTime(slot.starts)}/></label>
   <label>Final<input required type="datetime-local" name="ends" defaultValue={localDateTime(slot.ends)}/></label>
   <label>Tip<select value={kind} onChange={e=>{const next=e.target.value as Slot["kind"];setKind(next);if(next==="individual"){setCapacity(1);setReserve(v=>Math.min(v,1))}}}><option value="individual">Individual</option><option value="group">De grup</option></select></label>
   <label>Capacitate<input required type="number" min="1" max="30" value={capacity} disabled={kind==="individual"} onChange={e=>{const next=Number(e.target.value);setCapacity(next);setReserve(v=>Math.min(v,next))}}/></label>
   <label>Antrenor<input required name="coach" maxLength={100} defaultValue={slot.coach}/></label>
   <label>Locație<input required name="location" maxLength={160} defaultValue={slot.location}/></label>
  </div>
  <label>Observații<textarea name="notes" rows={2} maxLength={1000} defaultValue={slot.notes}/></label>
  <label className={styles.check}><input type="checkbox" checked={accept} onChange={e=>{setAccept(e.target.checked);if(!e.target.checked)setReserve(0)}}/> Acceptă vouchere</label>
  {accept&&<label>Locuri exclusiv pentru vouchere<input required type="number" min="0" max={capacity} value={reserve} onChange={e=>setReserve(Number(e.target.value))}/></label>}
  <label className={styles.check}><input type="checkbox" name="approval" defaultChecked={slot.approval}/> Necesită confirmare de către administrator</label>
  <small>Orele sunt în fusul Europe/Bucharest. Se modifică doar acest interval, nu întreaga serie.</small>
  {failed&&<p role="alert" className={styles.error}>Modificarea nu a fost salvată. Mesajul detaliat este afișat în partea de sus a paginii.</p>}
  <div className={styles.actions}><button type="submit" disabled={busy}>Salvează modificările</button><button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>Renunță</button></div>
 </form>;
}
function AdminAddBookingForm({slot,run,busy,onClose,voucherWaiting}:{slot:Slot;run:Run;busy:boolean;onClose:()=>void;voucherWaiting:boolean}){
 const [query,setQuery]=useState(""),[players,setPlayers]=useState<Player[]>([]),[player,setPlayer]=useState(""),[phone,setPhone]=useState(""),[searching,setSearching]=useState(false),[searchError,setSearchError]=useState(""),[searched,setSearched]=useState(false);
 const chosen=players.find(p=>p.id===player);
 const [method,setMethod]=useState<"standard"|"owned"|"code">("standard"),[vouchers,setVouchers]=useState<Voucher[]>([]),[voucher,setVoucher]=useState(""),[code,setCode]=useState(""),[voucherLoading,setVoucherLoading]=useState(false),[voucherError,setVoucherError]=useState("");
 const selectedVoucher=vouchers.find(v=>v.id===voucher);
 const standardAllowed=slot.standard_free>0&&!voucherWaiting;
 const blocked=slot.free<=0||(method==="standard"?!standardAllowed:!slot.accepts_vouchers||(method==="owned"?(voucherLoading||!selectedVoucher):!code.trim()));
 useEffect(()=>{
  let alive=true;
  setVouchers([]);setVoucher("");setCode("");setVoucherError("");setVoucherLoading(false);
  setMethod(standardAllowed?"standard":"owned");
  if(player&&slot.accepts_vouchers){
   setVoucherLoading(true);
   api<Voucher[]>("admin_player_vouchers",{player}).then(items=>{if(alive)setVouchers(items)}).catch(e=>{if(alive)setVoucherError(e instanceof Error?e.message:String(e))}).finally(()=>{if(alive)setVoucherLoading(false)});
  }
  return ()=>{alive=false};
 },[player,slot.accepts_vouchers,standardAllowed]);
 async function search(){
  if(query.trim().length<2||searching)return;
  setSearching(true);setSearchError("");setPlayer("");setPlayers([]);setSearched(false);
  try{setPlayers(await api<Player[]>("find_players",{query:query.trim()}));setSearched(true);}
  catch(e){setSearchError(e instanceof Error?e.message:String(e));}
  finally{setSearching(false);}
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!chosen||busy||searching||blocked||(phone.trim()&&!validContactPhone(phone)))return;
  if(!window.confirm("Adaugi rezervarea confirmată pentru "+chosen.name+" la "+day(slot.starts)+", "+hour(slot.starts)+"? Jucătorul va fi notificat în cont."+(method!=="standard"?" Voucherul va fi rezervat și consumat la marcarea antrenamentului ca efectuat.":"")))return;
  if(await run("admin_add_booking",{slot:slot.id,player,phone:phone.trim(),voucher:method==="owned"?voucher:null,code:method==="code"?code:""},"Jucătorul a fost adăugat. Rezervarea este confirmată."))onClose();
 }
 return <form className={styles.form} onSubmit={submit}>
  <h3>Adaugă jucător</h3>
  <p className={styles.meta}>Rezervarea va fi confirmată direct și va apărea în contul jucătorului.</p>
  <label>Caută jucător<input value={query} disabled={searching||busy} onChange={e=>{setQuery(e.target.value);setPlayers([]);setPlayer("");setSearched(false);setSearchError("");}} placeholder="Nume (min. 2 caractere)" onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void search()}}}/></label>
  <button type="button" className={styles.secondary} disabled={searching||busy||query.trim().length<2} onClick={()=>void search()}>{searching?"Se caută…":"Caută"}</button>
  {searchError&&<p role="alert">{searchError}</p>}
  {searched&&!players.length&&<small>Nu a fost găsit niciun jucător cu acest nume.</small>}
  {players.length>0&&<label>Jucător<select required value={player} disabled={busy} onChange={e=>setPlayer(e.target.value)}><option value="">Alege contul</option>{players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
  {chosen&&<><label>Tip rezervare<select value={method} disabled={busy} onChange={e=>{setMethod(e.target.value as "standard"|"owned"|"code");setVoucher("");setCode("")}}><option value="standard" disabled={!standardAllowed}>Standard</option>{slot.accepts_vouchers&&<><option value="owned">Cu voucher din cont</option><option value="code">Cu cod de voucher cadou</option></>}</select></label>
  {method==="owned"&&<>{voucherLoading?<small>Se încarcă voucherele…</small>:voucherError?<p role="alert">{voucherError}</p>:vouchers.length===0?<small>Jucătorul nu are vouchere disponibile.</small>:<label>Voucher<select required value={voucher} disabled={busy} onChange={e=>setVoucher(e.target.value)}><option value="">Alege voucherul</option>{vouchers.map(v=><option key={v.id} value={v.id}>Nr. {v.serial} · {sources[v.source]} {v.edition_title??""}</option>)}</select></label>}</>}
  {method==="code"&&<label>Cod unic voucher cadou<input required value={code} disabled={busy} maxLength={100} autoComplete="off" onChange={e=>setCode(e.target.value)} placeholder="Introdu codul unic"/></label>}
  {method!=="standard"&&<small>Voucherul este rezervat acum și consumat când antrenamentul este marcat efectuat. La anulare devine disponibil din nou.</small>}
  </>}
  {chosen&&<label>Telefon de contact (opțional)<input type="tel" value={phone} disabled={busy} maxLength={40} onChange={e=>setPhone(e.target.value)} placeholder="07… sau +40…"/><small>Dacă nu completezi, se folosește telefonul din profil, dacă există. Jucătorul îl poate completa ulterior.</small></label>}
  <div className={styles.actions}><button type="submit" disabled={busy||searching||!chosen||blocked||Boolean(phone.trim()&&!validContactPhone(phone))}>Adaugă și confirmă</button><button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>Renunță</button></div>
 </form>;
}
function AdminSlotList({slots,bookings,busy,run}:{slots:Slot[];bookings:Booking[];busy:boolean;run:Run}){
 const [editing,setEditing]=useState<string|null>(null),[adding,setAdding]=useState<string|null>(null);
 return <div className={styles.list}>{slots.map(s=>{const requests=bookings.filter(b=>b.slot_id===s.id);const voucherWaiting=requests.some(b=>b.status==="PENDING"&&b.voucher_serial);return <article className={styles.card} key={s.id} id={"admin-slot-"+s.id}><SlotSummary slot={s}/><p className={styles.meta}>{s.cancelled?"Interval anulat":"Locuri libere: "+s.free+" din "+s.capacity+" · "+s.pending+" cereri în așteptare"}</p>{!s.cancelled&&Date.parse(s.starts)>Date.now()&&<div className={styles.actions}><button type="button" disabled={busy||editing===s.id} onClick={()=>{setAdding(null);setEditing(s.id)}}>Editează anunțul</button><button type="button" disabled={busy||adding===s.id||s.free<=0||(!s.accepts_vouchers&&(s.standard_free<=0||voucherWaiting))} onClick={()=>{setEditing(null);setAdding(s.id)}}>Adaugă jucător</button><button type="button" className={styles.secondary} disabled={busy} onClick={()=>{if(window.confirm(`Sigur vrei să anulezi intervalul din ${day(s.starts)}, ${hour(s.starts)} – ${hour(s.ends)}?\n\nToate rezervările și cererile active pentru acest interval vor fi anulate, iar voucherele eliberate.\n\nApasă OK pentru a confirma.`))void run("cancel_slot",{slot:s.id},"Interval anulat; voucherele au fost eliberate.")}}>Anulează intervalul</button></div>}{editing===s.id&&!s.cancelled&&Date.parse(s.starts)>Date.now()&&<EditSlotForm key={s.id} slot={s} bookings={requests} run={run} busy={busy} onClose={()=>setEditing(null)}/>} {adding===s.id&&!s.cancelled&&Date.parse(s.starts)>Date.now()&&<AdminAddBookingForm key={s.id} slot={s} run={run} busy={busy} voucherWaiting={voucherWaiting} onClose={()=>setAdding(null)}/>}<div className={styles.list}>{requests.length===0?<small>Nicio rezervare.</small>:requests.map(b=><div key={b.id} className={b.voucher_serial?styles.voucherBooking:styles.booking}><div><strong>{b.name??"Jucător"}</strong>{active(b)&&!s.cancelled&&Date.parse(s.starts)>Date.now()&&<BookingContact booking={b}/>} {b.voucher_serial&&<p className={styles.voucherTag}>🎟 VOUCHER {b.voucher_serial} · {sources[b.voucher_source??""]}</p>}<Status value={b.status}/></div><div className={styles.actions}>{b.status==="PENDING"&&<><button disabled={busy||s.cancelled||s.free===0||(!b.voucher_serial&&(voucherWaiting||s.standard_free===0))||Date.parse(s.starts)<=Date.now()} onClick={()=>void run("manage",{booking:b.id,status:"CONFIRMED"},"Rezervare confirmată.")}>Confirmă</button><button className={styles.secondary} disabled={busy} onClick={()=>{if(window.confirm(`Sigur vrei să respingi cererea lui ${b.name??"acestui jucător"} pentru ${day(s.starts)}, ${hour(s.starts)} – ${hour(s.ends)}?${b.voucher_serial?"\n\nVoucherul va redeveni disponibil.":""}`))void run("manage",{booking:b.id,status:"REJECTED"},"Cerere respinsă.")}}>Respinge</button></>}{b.status==="CONFIRMED"&&<><button disabled={busy||Date.parse(s.starts)>Date.now()} onClick={()=>void run("manage",{booking:b.id,status:"COMPLETED"},"Antrenament efectuat. Voucherul a fost consumat.")}>Marchează efectuat</button><button className={styles.secondary} disabled={busy} onClick={()=>{if(window.confirm(`Sigur vrei să anulezi rezervarea lui ${b.name??"acestui jucător"} din ${day(s.starts)}, ${hour(s.starts)} – ${hour(s.ends)}?\n\n${b.voucher_serial?"Voucherul va redeveni disponibil.\n\n":""}Apasă OK pentru a confirma.`))void run("manage",{booking:b.id,status:"CANCELLED"},"Rezervare anulată.")}}>Anulează</button></>}</div></div>)}</div></article>})}</div>;
}

export default function Training(){
 const [view,setView]=useState<View|null>(null),[uid,setUid]=useState<string|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[claim,setClaim]=useState("");
 useEffect(()=>{const {data}=supabase.auth.onAuthStateChange((_event,session)=>{setUid(session?.user.id??null);setReady(true)});return()=>data.subscription.unsubscribe()},[]);
 const [notificationRevision,setNotificationRevision]=useState(0);
 const refresh=useCallback(async()=>{const result=await api<View>("view");setView(result);},[]);
 useEffect(()=>{if(!ready)return;let alive=true;setView(null);setError("");setNotice("");async function load(){try{const data=await api<View>("view");if(alive)setView(data)}catch(e){if(alive)setError(e instanceof Error?e.message:String(e))}}void load();const timer=window.setInterval(()=>{if(document.visibilityState==="visible")void load()},30000);return()=>{alive=false;clearInterval(timer)}},[uid,ready]);
 const run:Run=async(action,payload,message)=>{if(busy)return false;setBusy(true);setError("");setNotice("");try{await api(action,payload);setNotificationRevision(n=>n+1);setNotice(message);try{await refresh()}catch(e){setError("Acțiunea a reușit, dar lista nu s-a actualizat. Reîncarcă pagina.");}return true}catch(e){setError(e instanceof Error?e.message:String(e));return false}finally{setBusy(false)}};
 const mine=view?.bookings.filter(b=>b.mine)??[];
 const future=view?.slots.filter(s=>!s.cancelled&&Date.parse(s.starts)>Date.now())??[];
 const adminNow=Date.now();
 const archivedAdminSlot=(s:Slot)=>{
  if(s.cancelled||Date.parse(s.ends)<=adminNow)return true;
  const entries=view?.bookings.filter(b=>b.slot_id===s.id)??[];
  return entries.some(b=>b.status==="COMPLETED")&&!entries.some(active);
 };
 const upcomingAdminSlots=view?.admin?view.slots.filter(s=>!archivedAdminSlot(s)).sort((a,b)=>Date.parse(a.starts)-Date.parse(b.starts)):[];
 const pastAdminSlots=view?.admin?view.slots.filter(archivedAdminSlot).sort((a,b)=>Date.parse(b.starts)-Date.parse(a.starts)):[];

 return <main className={styles.page}>
 <header className={styles.hero}><div><nav><Link href="/">← PoliSport-TT</Link><Link href="/account">Contul meu</Link></nav><span className={styles.kicker}>POLISPORT TABLE TENNIS · TRAINING</span><h1>Antrenamente</h1><p>Rezervă o sesiune individuală sau de grup. Folosește voucherele câștigate la BeerPong sau primite cadou.</p><div className={styles.heroLinks}><a href="#disponibile">Vezi intervalele</a><a href="#voucherele-mele">Voucherele mele</a>{view?.admin&&<a href="#administrare">Administrare</a>}</div></div><div aria-hidden="true" className={styles.art}><svg viewBox="0 0 240 180"><path d="M20 120 92 54 220 88 146 157Z" fill="#286c51" stroke="#a3e8be" strokeWidth="3"/><path d="M56 87 184 122M92 54 146 157M20 120 146 157" fill="none" stroke="#d9f8df" strokeWidth="2"/><path d="M58 88 58 67 184 101 184 122Z" fill="#a9d7c4" fillOpacity=".5" stroke="#e1f5e6"/><g transform="translate(160 39) rotate(29)"><rect x="-6" y="18" width="12" height="34" rx="4" fill="#f4c877"/><ellipse rx="26" ry="32" fill="#cceca8" stroke="#fff" strokeWidth="2"/></g><circle cx="110" cy="31" r="9" fill="#fff9db"/><path d="M110 44q-38 15-28 42" fill="none" stroke="#f9df97" strokeDasharray="4 5" strokeWidth="2"/></svg></div></header>
 <TrainingInbox key={uid??"guest"} uid={uid} revision={notificationRevision}/>
 {notice&&<div role="status" className={styles.notice}>{notice}</div>}{error&&<div role="alert" className={styles.error}>{error} <button className={styles.secondary} onClick={()=>void refresh().then(()=>setError("")).catch(e=>setError(String(e)))}>Reîncarcă</button></div>}
 {!view&&!error&&<p role="status">Se încarcă antrenamentele…</p>}
 {view&&<><section id="disponibile"><div className={styles.sectionHead}><h2>Intervale disponibile</h2><span>{future.length} sesiuni</span></div>{!future.length?<p>Nu sunt programate încă antrenamente. Revino pentru următoarele intervale.</p>:<div className={styles.grid}>{future.map(s=>{const own=mine.find(b=>b.slot_id===s.id&&active(b));return <article key={s.id} className={styles.card}><SlotSummary slot={s}/>{s.notes&&<p>{s.notes}</p>}<div className={styles.availability} data-full={s.free<=0} aria-live="polite"><strong>Locuri libere: {s.free} din {s.capacity}</strong>{s.free<=0?<span>Complet ocupat</span>:s.standard_free<s.free?<span>{s.standard_free===0?"Doar cu voucher":s.standard_free+" locuri standard disponibile"}</span>:null}</div><div className={styles.progress} role="progressbar" aria-label="Locuri confirmate" aria-valuenow={s.capacity-s.free} aria-valuemin={0} aria-valuemax={s.capacity}><span style={{width:(s.capacity-s.free)/s.capacity*100+"%"}}/></div>{s.accepts_vouchers&&<p className={styles.voucherTag}>🎟 Acceptă vouchere{s.reserved_vouchers>0?" · "+s.reserved_vouchers+" locuri dedicate":""}</p>}{own?<div className={own.voucher_serial?styles.voucherBooking:styles.booking}><Status value={own.status}/>{own.voucher_serial&&<p>Voucher {own.voucher_serial}</p>}</div>:s.free<=0?<button type="button" className={styles.unavailableButton} disabled>Toate locurile sunt ocupate</button>:uid?<ReserveForm key={s.id+":"+(uid??"")} slot={s} vouchers={view.vouchers} run={run} busy={busy} profilePhone={view.profile_phone??null}/>:<Link className={styles.linkButton} href="/login?mode=login">Intră în cont pentru rezervare</Link>}</article>})}</div>}</section>
 <section id="programarile-mele"><h2>Antrenamentele mele</h2>{!uid?<p>Autentifică-te pentru a vedea programările tale.</p>:!mine.length?<p>Nu ai încă programări.</p>:<div className={styles.list}>{mine.map(b=>{const s=view.slots.find(x=>x.id===b.slot_id);return <article key={b.id} className={b.voucher_serial?styles.voucherBooking:styles.booking}><div><strong>{s?day(s.starts)+" · "+hour(s.starts)+" – "+hour(s.ends):"Antrenament"}</strong>{b.voucher_serial&&<p className={styles.voucherTag}>🎟 Voucher {b.voucher_serial} · {sources[b.voucher_source??""]}</p>}<Status value={b.status}/>{active(b)&&s&&!s.cancelled&&Date.parse(s.starts)>Date.now()&&<OwnBookingContact key={b.id+":"+(uid??"")} booking={b} profilePhone={view.profile_phone??null} run={run} busy={busy}/>}</div>{active(b)&&s&&Date.parse(s.starts)>Date.now()&&<button className={styles.secondary} disabled={busy} onClick={()=>{if(window.confirm(`Sigur vrei să anulezi programarea ta din ${day(s.starts)}, ${hour(s.starts)} – ${hour(s.ends)}?\n\n${b.voucher_serial?"Voucherul va redeveni disponibil.\n\n":""}Apasă OK pentru a confirma anularea sau Anulare pentru a păstra programarea.`))void run("cancel",{booking:b.id},"Rezervare anulată. Voucherul, dacă există, este din nou disponibil.")}}>Anulează</button>}</article>})}</div>}</section>
 <section id="voucherele-mele"><h2>Voucherele mele</h2>{!uid?<p>Intră în cont pentru a revendica un voucher.</p>:<><form className={styles.inlineForm} onSubmit={async e=>{e.preventDefault();if(await run("claim",{code:claim},"Voucher adăugat în cont."))setClaim("")}}><label>Cod unic voucher cadou<input required maxLength={40} autoComplete="off" value={claim} onChange={e=>setClaim(e.target.value)} placeholder="Introdu codul de pe voucher"/></label><button disabled={busy||!claim.trim()}>Adaugă voucher</button></form><p className={styles.meta}>Premiile BeerPong din edițiile încheiate sunt adăugate automat în cont.</p>{view.vouchers.length===0?<p>Nu ai încă vouchere.</p>:<div className={styles.list}>{view.vouchers.map(v=><article className={styles.voucherBooking} key={v.id}><div><strong>🎟 Voucher {v.serial}</strong><p className={styles.meta}>{sources[v.source]} {v.edition_title??""}</p></div><Status value={v.state}/></article>)}</div>}</>}</section>
 {view.admin&&<section id="administrare">
  <div className={styles.sectionHead}><h2>Administrare antrenamente</h2><span>Admin</span></div>
  <AdminAgenda slots={upcomingAdminSlots} bookings={view.bookings}/>
  <div className={styles.adminGrid}><PublishForm run={run} busy={busy}/><IssueForm run={run} busy={busy}/></div>
  <div className={styles.sectionHead}><h3>Programări și cereri viitoare</h3><span>{upcomingAdminSlots.length} intervale</span></div>
  {!upcomingAdminSlots.length?<p>Nu ai intervale viitoare sau în desfășurare. Antrenamentele trecute se găsesc în istoric.</p>:
    <AdminSlotList slots={upcomingAdminSlots} bookings={view.bookings} busy={busy} run={run}/>}
  <details className={styles.historyDisclosure}>
   <summary><span>Istoric antrenamente</span><span className={styles.historyCount}>{pastAdminSlots.length} intervale · deschide pentru detalii</span></summary>
   <div className={styles.historyContent}>
    <p className={styles.meta}>Antrenamente efectuate, trecute sau anulate. Istoricul include intervalele disponibile în sistem pentru administrare, în prezent în principal ultimele 90 de zile.</p>
    {!pastAdminSlots.length?<p>Nu există antrenamente trecute în perioada disponibilă.</p>:
      <AdminSlotList slots={pastAdminSlots} bookings={view.bookings} busy={busy} run={run}/>}
   </div>
  </details>
  <h3>Vouchere emise și câștigate la BeerPong</h3><p className={styles.meta}>Descarcă fiecare voucher ca imagine PNG, gata de transmis pe WhatsApp. Voucherele BeerPong și cele atribuite direct sunt nominale; cele cadou nerevendicate includ codul unic.</p><div className={styles.list}>{view.issued.length===0?<p>Nu există încă vouchere emise.</p>:view.issued.map((v,i)=><IssuedVoucherRow key={v.serial+"-"+i} voucher={v}/>)}</div></section>}
 </>}
 </main>;
}
