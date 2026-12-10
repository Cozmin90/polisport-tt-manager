"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import MugCourt, { type Avatar, type Point } from "./MugCourt";
import {useAvatar} from "./AvatarStudio";
import { defaultProfile,specials,catalog,type ArcadeProfile,type ArcadeTable,type ArcadeFlight,type Special } from "../../lib/arcade";
import { simulatePracticeFlight } from "../../lib/beerpongPractice";
import {STROKE_CONTACT_MS,STROKE_DURATION_MS} from "../../lib/beerpongStroke";
import {activeCues,createShotAudio,shotCues} from "../../lib/beerpongEffects";
import arcadeStyles from "./arcade.module.css";
import styles from "./raffle.module.css";

type Table = ArcadeTable;
type Flight = ArcadeFlight;
type Props = {
  initialScore: number;
  profile?: ArcadeProfile;
  official?: boolean;
  activate?: (special:Special) => Promise<Table>;
  onRoundComplete?: () => void;
  endsAt?: string;
  serverNow?: string;
  serve: () => Promise<Table>;
  finish: (token: string, angle: number, power: number) => Promise<Flight>;
};
type Phase = "loading" | "aim" | "sending" | "flying" | "done" | "error";
const origin: Point = [548, 238];
const soundStorageKey="polisport-beerpong-sound-v1";

function shotMessage(result: Flight) {
  if (!result.score) return "Mingea a ratat halba. 0 puncte.";
  if (result.wall_bounces) return "În halbă după ricoșeu din perete! +1 punct.";
  if (result.bounces) return "În halbă după ricoșeu pe masă! +1 punct.";
  return "Direct în halbă! +1 punct.";
}

export default function TargetGame({ serve, finish, initialScore, endsAt, serverNow, profile=defaultProfile, official=false, activate, onRoundComplete }: Props) {
  const [table, setTable] = useState<Table | null>(null);
  const {selected:avatar,setSelected:selectAvatar,frames:appearanceFrames,busy:avatarBusy}=useAvatar();
  const [shotAvatar,setShotAvatar]=useState<Avatar>("male");
  const [shotAppearance,setShotAppearance]=useState<string[]|null>(null);
  const [sound,setSound]=useState(true);
  const soundOn=useRef(true);
  const audio=useRef<ReturnType<typeof createShotAudio>>(null);
  useEffect(()=>{
    try{soundOn.current=localStorage.getItem(soundStorageKey)!=="off";setSound(soundOn.current)}catch{}
    return ()=>{audio.current?.close();audio.current=null};
  },[]);
  function unlockAudio(){
    if(!soundOn.current)return;
    try{audio.current??=createShotAudio();audio.current?.mute(false);audio.current?.unlock()}catch{/* Audio unavailable: gameplay continues silently. */}
  }
  function toggleSound(){
    const next=!soundOn.current;soundOn.current=next;setSound(next);
    try{localStorage.setItem(soundStorageKey,next?"on":"off")}catch{}
    if(next)unlockAudio();else audio.current?.mute(true);
  }
  const [activating,setActivating]=useState(false);
  const [angle, setAngle] = useState(45);
  const [power, setPower] = useState(65);
  const [hits, setHits] = useState(initialScore);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [frame, setFrame] = useState(0);
  const [strokeMs,setStrokeMs]=useState(0);
  const shotStart=useRef(0);
  const cues=useMemo(()=>flight?shotCues(flight,table?.cups[0]):[],[flight,table]);
  const [strokeVariant,setStrokeVariant]=useState(0);
  const [now, setNow] = useState(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("");
  const [round, setRound] = useState(0);
  const clock = useRef(0);
  const locked = useRef(false);
  const mounted = useRef(true);
  const deadline = useRef(Infinity);
  useEffect(() => {
    deadline.current = endsAt && serverNow
      ? performance.now() + Date.parse(endsAt) - Date.parse(serverNow)
      : Infinity; // Permanent local demo has no end date.
  }, [endsAt, serverNow]);
  const prepare = useRef(serve);
  useEffect(() => { prepare.current = serve; }, [serve]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setPhase("loading");
    const sent = performance.now();
    let armTimer: number | undefined;
    prepare.current().then(data => {
      if (!active) return;
      const received = performance.now();
      clock.current = (received + sent) / 2 - data.elapsed * 1000;
      setFlight(null);
      setFrame(0);setStrokeMs(0);
      setNow(received);
      setTable(data);
      setPower(p=>Math.min(p,data.maxPower??100));
      setHits(data.hits);
      armTimer=window.setTimeout(()=>{
        if(active){setNow(performance.now());setPhase("aim");locked.current=false;}
      }, Math.max(0,275-data.elapsed*1000));
    }).catch(error => {
      if (active) { setMessage(String(error)); setPhase("error"); }
    });
    return () => { active = false; window.clearTimeout(armTimer); };
  }, [round]);

  useEffect(() => {
    if (phase !== "done") return;
    const timer = window.setTimeout(() => {
      if (onRoundComplete) onRoundComplete();
      else if (performance.now() < deadline.current) setRound(previous => previous + 1);
    }, 720);
    return () => window.clearTimeout(timer);
  }, [phase,onRoundComplete]);

  async function launch() {
    if (!table || locked.current || avatarBusy || phase !== "aim" || performance.now() >= deadline.current) return;
    locked.current = true;
    unlockAudio();
    setShotAvatar(avatar);
    setShotAppearance(appearanceFrames[avatar]);
    setPhase("sending");
    setMessage("");
    try {
      const result = await finish(table.token, angle, power);
      if (mounted.current) { setStrokeMs(0);setStrokeVariant(Math.floor(Math.random()*3));setFlight(result); setPhase("flying"); }
    } catch (error) {
      if (mounted.current) {
        setMessage(String(error));
        setPhase(error instanceof Error && error.message.includes("aruncare nouă") ? "error" : "aim");
        locked.current = false;
      }
    }
  }

  async function activateSpecial(special:Special){
    if(!activate||!table||locked.current||phase!=="aim"||performance.now()>=deadline.current)return;
    locked.current=true;setActivating(true);setMessage("");
    const sent=performance.now();
    try{const data=await activate(special);if(mounted.current){const received=performance.now();clock.current=(sent+received)/2-data.elapsed*1000;setNow(received);setTable(data);setMessage(specials[special].name+" activată pentru 5 lovituri.");}}
    catch(e){if(mounted.current)setMessage(e instanceof Error?e.message:String(e));}
    finally{if(mounted.current)setActivating(false);locked.current=false;}
  }

  useEffect(() => {
    if (phase !== "flying" && phase !== "done" && (!hits || phase === "loading" || phase === "error")) return;
    if(phase==="flying")shotStart.current=performance.now();
    const start=shotStart.current;
    let animation=0,nextCue=0;
    function animate(time:number){
      setNow(time);
      if ((phase==="flying"||phase==="done")&&flight){
        const ms=Math.max(0,time-start);
        setStrokeMs(ms);
        if(phase==="flying"){
          const last=Math.max(0,flight.frames.length-1);
          const index=Math.max(0,Math.min(last,Math.floor((ms-STROKE_CONTACT_MS)*.06)));
          setFrame(index);
          while(nextCue<cues.length&&cues[nextCue].ms<=ms){
            const cue=cues[nextCue++];
            // Avoid a burst of old sounds when a background tab resumes.
            if(soundOn.current&&ms-cue.ms<160)audio.current?.play(cue.kind);
          }
          if(index===last&&ms>=STROKE_DURATION_MS){
            setHits(flight.hits);
            setMessage(shotMessage(flight)+(flight.drop?" Specială obținută: "+specials[flight.drop].name+"!":""));
            setPhase("done");return;
          }
        }
      }
      animation=requestAnimationFrame(animate);
    }
    animation=requestAnimationFrame(animate);
    return ()=>cancelAnimationFrame(animation);
  },[phase,flight,hits,cues]);

  const currentSpecial=table?.special??null;
  const maxPower=table?.maxPower??100;
  const guideCount=table?.guideCount??11;
  const shotProfile={...profile,wood:table?.shotWood??profile.wood,rubber:table?.shotRubber??profile.rubber};
  const paddleSway=shotProfile.wood === "control" ? .70 : 1;
  const amplitude = paddleSway * (currentSpecial === "sober" ? 0 : currentSpecial === "precision" ? .2 : 1) * 14 * hits / (hits + 5);
  const sway = (now - clock.current) / 1000 * (2.2 + amplitude / 8);
  const lean = amplitude * Math.sin(sway);
  const actualAngle=Math.min(75,Math.max(15,Math.round(angle+lean)));
  const actualPower=Math.min(maxPower,Math.max(10,Math.round(power+.65*amplitude*Math.sin(sway*1.37))));
  const ready=phase==="aim"&&!activating;
  const dizziness = Math.round(100 * amplitude / 14);
  const target = table?.cups[0];
  const guide=useMemo(()=>{
    if(!ready || target===undefined) return undefined;
    const trajectory=simulatePracticeFlight(target,actualAngle,actualPower).frames;
    const count=currentSpecial==="precision" ? Math.max(Math.ceil(guideCount*1.8),Math.ceil(trajectory.length*.8)) : guideCount;
    return trajectory.slice(0,count).map(point=>point.join(",")).join(" ");
  },[ready,target,actualAngle,actualPower,currentSpecial,guideCount]);
  const ball = phase==="flying"&&strokeMs<STROKE_CONTACT_MS?origin:flight?.frames[frame] ?? origin;
  const trail = phase==="flying"&&strokeMs<STROKE_CONTACT_MS?[]:flight?.frames.slice(Math.max(0, frame - 22), frame + 1)??[];
  const showingShot=phase==="flying"||phase==="done";
  const endMs=flight?STROKE_CONTACT_MS+Math.max(0,flight.frames.length-1)*1000/60:Infinity;
  const reactionMs=Math.max(0,strokeMs-Math.max(STROKE_DURATION_MS,endMs));
  const reaction=phase==="done"&&flight?(flight.score?"success":"miss"):undefined;
  const effects=showingShot?activeCues(cues,strokeMs):[];
  const ballInMug=Boolean(showingShot&&flight?.score&&strokeMs>=endMs);
  const release = phase === "flying" ? Math.min(1,strokeMs/STROKE_DURATION_MS) : 0;

  return <div className={styles.game}>
    <h3>Țintește halba cu paleta</h3>
    <p>Reglează unghiul și intensitatea, urmărește ghidul și lovește mingea. Folosește masa și peretele pentru ricoșeu.</p>
    <div className={arcadeStyles.gear}><span>🏓 {catalog.find(i=>i.id===shotProfile.wood)?.name??"Classic"}</span><span>Max. {maxPower}%</span><a href="#arcade-paleta">Schimbă paleta</a></div>
    <fieldset className={arcadeStyles.avatarPicker}><legend>Alege avatarul</legend>{(["male","female"] as const).map(value=><button key={value} type="button" className={arcadeStyles.avatarChoice} aria-pressed={avatar===value} disabled={phase==="sending"||phase==="flying"} onClick={()=>selectAvatar(value)}><Image unoptimized src={appearanceFrames[value][0]} alt="" width="58" height="58"/><span>{value==="male"?"Băiat":"Fată"}</span>{avatar===value&&<span aria-hidden="true">✓</span>}</button>)}<a href="#avatar-studio">Personalizează aspectul ↗</a></fieldset>
    <div className={styles.soundBar}><button type="button" className={styles.soundToggle} aria-pressed={sound} onClick={toggleSound}>{sound?"🔊 Sunet activ":"🔇 Sunet oprit"}</button></div>
    <div className={styles.court}>
      <MugCourt appearanceFrames={(phase==="sending"||phase==="flying"||phase==="done")&&shotAppearance?{...appearanceFrames,[shotAvatar]:shotAppearance}:appearanceFrames} avatar={phase==="sending"||phase==="flying"||phase==="done"?shotAvatar:avatar} paddle={shotProfile.wood} paddleColor={profile.itemColors?.control} hits={currentSpecial==="sober"?0:hits} lean={lean} release={release} strokeVariant={strokeVariant} mug={table?.cups[0]}
        ball={ball} trail={showingShot?trail:[]} guide={guide}
        idle={phase==="aim"} reaction={reaction} reactionMs={reactionMs} effects={effects}
        moving={phase==="flying"&&strokeMs>=STROKE_CONTACT_MS&&strokeMs<endMs} landed={ballInMug||(phase==="loading"&&Boolean(flight?.score))}/>
      <div className={styles.hud}>
        <div className={styles.readouts}>
          <div className={styles.score}><span>Scor</span><strong>{hits}</strong></div>
          <div className={styles.dizziness}>
            <span>Amețeală <b>{dizziness}%</b></span>
            <meter aria-label="Amețeală" min={0} max={100} value={dizziness}/>
          </div>
        </div>
        <button className={styles.throwButton} type="button"
          disabled={(!ready || avatarBusy) && phase !== "error"}
          aria-label={phase === "error" ? "Reîncearcă pregătirea mingii" : "Lovește mingea"}
          onClick={phase === "error" ? () => { setMessage(""); setRound(r => r + 1); } : launch}>
          {phase === "error" ? "Reîncearcă" : "Lovește"}
        </button>
      </div>
    </div>
    <p role="status" className={styles.feedback}>{message}</p>
    {official&&activate&&<div className={arcadeStyles.specialBar}><strong>Speciale · concurs ({table?.used??0}/3 folosite)</strong><p>Fiecare specială poate fi folosită o singură dată în acest concurs.</p>{currentSpecial&&<div className={arcadeStyles.active}>{specials[currentSpecial].icon} {specials[currentSpecial].name} · {table?.remaining??0} lovituri rămase</div>}<div className={arcadeStyles.specialGrid}>{(Object.keys(specials) as Special[]).map(id=>{const used=official&&(table?.usedTypes??[]).includes(id);return <div key={id} className={arcadeStyles.special}><b>{specials[id].icon} {specials[id].name} · {profile.specials[id]}</b><p>{specials[id].description}</p><button type="button" disabled={!ready||!!currentSpecial||!profile.specials[id]||used||(official&&(table?.used??0)>=3)} onClick={()=>void activateSpecial(id)}>{used?"Folosită":profile.specials[id]?"Activează":"De obținut"}</button></div>})}</div></div>}
    <div className={styles.dates}>
      <label>Unghi · {angle}°<input type="range" min="15" max="75" value={angle} disabled={!ready} onChange={e => setAngle(Number(e.target.value))}/></label>
      <label>Intensitate · {power}%<input type="range" min="10" max={maxPower} value={power} disabled={!ready} onChange={e => setPower(Number(e.target.value))}/></label>
    </div>
  </div>;
}
