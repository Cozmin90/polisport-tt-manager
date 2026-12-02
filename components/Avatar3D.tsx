"use client";
import {useEffect,useRef,useState} from "react";
import type {ArcadeProfile} from "../lib/arcade";
import ArcadeAvatar from "./ArcadeAvatar";

export type Avatar3DStatus="loading"|"ready"|"error";
type Props={
 profile:ArcadeProfile;mode?:"editor"|"game";fullBody?:boolean;rotation?:number;
 lean?:number;release?:number;sick?:boolean;onStatus?:(status:Avatar3DStatus)=>void;
};
type EngineState={profile:ArcadeProfile;fullBody:boolean;rotation:number;lean:number;release:number;sick:boolean};
type Engine={update:(state:EngineState)=>void;dispose:()=>void};
export default function Avatar3D({profile,mode="editor",fullBody=false,rotation=15,lean=0,release=0,sick=false,onStatus}:Props){
 const host=useRef<HTMLDivElement>(null),engine=useRef<Engine|null>(null);
 const live=useRef<EngineState>({profile,fullBody,rotation,lean,release,sick});
 const callback=useRef(onStatus);
 live.current={profile,fullBody,rotation,lean,release,sick};callback.current=onStatus;
 const [status,setStatus]=useState<Avatar3DStatus>("loading");
 const [error,setError]=useState("");
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;
  const notify=(status:Avatar3DStatus,message="")=>{if(active){setStatus(status);setError(message);callback.current?.(status)}};
  notify("loading");
  void import("./arcade3d/quaternius-player").then(({createQuaterniusScene})=>{
   if(!active||!host.current)return;
   const instance=createQuaterniusScene(host.current,mode,notify) as Engine;
   engine.current=instance;instance.update(live.current);
  }).catch(e=>notify("error",e instanceof Error?e.message:String(e)));
  return()=>{active=false;engine.current?.dispose();engine.current=null};
 },[mode,retry]);
 useEffect(()=>{engine.current?.update(live.current)},[profile,fullBody,rotation,lean,release,sick]);
 return <div data-avatar3d={status} style={{width:"100%",height:"100%",position:"relative",minHeight:0}}>
  <div ref={host} aria-label="Model 3D interactiv" style={{width:"100%",height:"100%",position:"absolute",inset:0,visibility:status==="ready"?"visible":"hidden"}}/>
  {mode==="editor"&&status==="loading"&&<div role="status" style={{position:"absolute",inset:0,display:"grid",placeItems:"center",fontSize:".83rem",color:"#e1f3eb",padding:16,textAlign:"center"}}>Se încarcă modelul 3D…</div>}
  {mode==="editor"&&status==="error"&&<div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",gap:6,padding:8}}>
   <div style={{flex:1,minHeight:0,width:"100%"}}><ArcadeAvatar profile={profile} fullBody={fullBody}/></div>
   <small role="alert" title={error} style={{color:"#ffe0a6",textAlign:"center"}}>3D indisponibil. Previzualizare 2D.</small>
   <button type="button" onClick={()=>setRetry(n=>n+1)}>Reîncearcă 3D</button>
  </div>}
 </div>;
}
