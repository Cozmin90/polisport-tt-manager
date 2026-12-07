"use client";
import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from "react";
import {defaultAvatarSettings,defaultLook,normalizeAvatarSettings,originalFrames,lookKey,isOriginal,renderAvatarFrames,skinOptions,hairOptions,hairstyleOptions,type Avatar,type AvatarLook,type AvatarSettings} from "../../lib/beerpongAvatar";
import {spriteStroke,STROKE_DURATION_MS} from "../../lib/beerpongStroke";
import styles from "./arcade.module.css";

type Rendered={key:string;frames:string[];error?:string};
function useRendered(sex:Avatar,look:AvatarLook){
 const [result,setResult]=useState<Rendered>({key:lookKey(defaultLook),frames:originalFrames[sex]});
 const key=lookKey(look);
 useEffect(()=>{
  let stopped=false;
  if(isOriginal(look)){setResult({key,frames:originalFrames[sex]});return}
  void renderAvatarFrames(sex,look,()=>stopped).then(frames=>{
   if(!stopped&&frames)setResult({key,frames});
  }).catch(e=>{if(!stopped)setResult({key,frames:originalFrames[sex],error:e instanceof Error?e.message:String(e)})});
  return()=>{stopped=true};
 },[sex,key,look]);
 return {frames:isOriginal(look)?originalFrames[sex]:result.frames,busy:!isOriginal(look)&&result.key!==key,error:result.key===key?result.error:undefined};
}
type AvatarContextValue={
 selected:Avatar;looks:AvatarSettings["looks"];frames:Record<Avatar,string[]>;
 setSelected:(avatar:Avatar)=>void;setLook:(avatar:Avatar,patch:Partial<AvatarLook>)=>void;
 busy:boolean;error?:string;storageError:boolean;
};
const AvatarContext=createContext<AvatarContextValue|null>(null);
export function useAvatar(){
 const ctx=useContext(AvatarContext);if(!ctx)throw new Error("AvatarProvider lipsește.");
 return ctx;
}
export function AvatarProvider({owner,children}:{owner:string|null;children:ReactNode}){
 const storageKey="polisport-avatar-look-v1:"+(owner??"guest");
 const [settings,setSettings]=useState<AvatarSettings>(defaultAvatarSettings);
 const [loaded,setLoaded]=useState(false),[storageError,setStorageError]=useState(false);
 useEffect(()=>{
  function read(){
   try{
    const raw=localStorage.getItem(storageKey);
    if(raw)setSettings(normalizeAvatarSettings(JSON.parse(raw)));
    else{
     const legacy=localStorage.getItem("polisport-beerpong-avatar-v1");
     setSettings({...defaultAvatarSettings,selected:legacy==="female"?"female":"male"});
    }
   }catch{setStorageError(true)}
   setLoaded(true);
  }
  read();
  function sync(e:StorageEvent){if(e.key===storageKey)read()}
  window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync);
 },[storageKey]);
 useEffect(()=>{
  if(!loaded)return;
  try{localStorage.setItem(storageKey,JSON.stringify(settings))}catch{setStorageError(true)}
 },[loaded,settings,storageKey]);
 const male=useRendered("male",settings.looks.male),female=useRendered("female",settings.looks.female);
 const frames=useMemo(()=>({male:male.frames,female:female.frames}),[male.frames,female.frames]);
 const value:AvatarContextValue={
  selected:settings.selected,looks:settings.looks,frames,busy:male.busy||female.busy,error:male.error||female.error,storageError,
  setSelected:selected=>setSettings(s=>({...s,selected})),
  setLook:(avatar,patch)=>setSettings(s=>({...s,looks:{...s.looks,[avatar]:{...s.looks[avatar],...patch}}})),
 };
 return <AvatarContext.Provider value={value}>{children}</AvatarContext.Provider>
}
export default function AvatarStudio(){
 const {selected,looks,frames,setSelected,setLook,busy,error,storageError}=useAvatar();
 const [animated,setAnimated]=useState(false),[frame,setFrame]=useState(0);
 useEffect(()=>{
  if(!animated){setFrame(0);return}
  const start=performance.now();let id=0;
  function tick(now:number){
   const elapsed=(now-start)%1800;
   setFrame(spriteStroke(Math.min(elapsed,STROKE_DURATION_MS)).frame);
   id=requestAnimationFrame(tick);
  }
  id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id);
 },[animated]);
 const look=looks[selected];
 return <section id="avatar-studio" className={styles.avatarStudio} aria-labelledby="avatar-title">
   <div className={styles.top}><div><span className={styles.kicker}>POLISPORT ARCADE · GRATUIT</span><h2 id="avatar-title">Avatar Studio</h2><p className={styles.details}>Personalizează aspectul fizic. Același avatar apare în demo și în competiții.</p></div><span className={styles.avatarSaved}>{storageError?"Salvare indisponibilă":busy?"Se actualizează…":"Salvat pe acest dispozitiv"}</span></div>
   <div className={styles.avatarEditorGrid}>
    <div className={styles.avatarPreview}>
     <div className={styles.avatarModel} aria-busy={busy}><img src={frames[selected][frame]} width="512" height="512" alt={selected==="male"?"Previzualizare avatar masculin":"Previzualizare avatar feminin"}/></div>
     <div className={styles.avatarClose}><svg viewBox="165 0 225 180" role="img" aria-label="Detaliu față și păr"><image href={frames[selected][0]} width="512" height="512"/></svg><span>Detaliu față</span></div>
     <button type="button" aria-pressed={animated} className={styles.previewButton} onClick={()=>setAnimated(v=>!v)}>{animated?"Oprește animația":"▶ Testează animația"}</button>
    </div>
    <div className={styles.avatarControls}>
     <fieldset><legend>Personaj</legend><div className={styles.avatarTypes}>{(["male","female"] as const).map(sex=><button type="button" key={sex} aria-pressed={selected===sex} onClick={()=>setSelected(sex)}><img src={frames[sex][0]} alt="" width="68" height="68"/>{sex==="male"?"Băiat":"Fată"}</button>)}</div></fieldset>
     <fieldset><legend>Nuanța pielii</legend><div className={styles.avatarSwatches}>{skinOptions.map(option=><button type="button" key={option.id} aria-pressed={look.skin===option.id} onClick={()=>setLook(selected,{skin:option.id})}><i style={{backgroundColor:option.color}} aria-hidden="true"/><span>{option.label}</span></button>)}</div></fieldset>
     <fieldset><legend>Frizură / coafură · 6 opțiuni</legend><div className={styles.hairstyleCatalog}>{hairstyleOptions[selected].map(option=><button type="button" key={option.id} aria-pressed={look.hairstyle===option.id} onClick={()=>setLook(selected,{hairstyle:option.id})}><svg viewBox={`${option.column*160} ${selected==="male"?0:128} 160 128`} aria-hidden="true"><image href="/tombola/hair-catalog-v2.webp" width="960" height="256"/></svg><span>{option.label}</span></button>)}</div></fieldset>
     <fieldset><legend>Culoarea părului</legend><div className={styles.avatarSwatches}>{hairOptions.map(option=><button type="button" key={option.id} aria-pressed={look.hair===option.id} onClick={()=>setLook(selected,{hair:option.id})}><i style={{backgroundColor:option.color}} aria-hidden="true"/><span>{option.label}</span></button>)}</div></fieldset>
     <button type="button" className={styles.avatarReset} onClick={()=>setLook(selected,defaultLook)}>↺ Revino la aspectul original</button>
     <p className={styles.details}>Alegerile pentru băiat și fată se păstrează separat în browserul tău. Nu consumă puncte Arcade.</p>
     {error&&<p role="alert" className={styles.error}>Personalizarea nu s-a putut afișa: {error} Se folosesc imaginile originale.</p>}
    </div>
   </div>
 </section>
}
