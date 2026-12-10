"use client";

import Image from "next/image";
import GearColors from "./GearColors";
import {type Dye, type ItemColors} from "../../lib/beerpongDye";
import PaddleOverlay from "./PaddleOverlay";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  beardOptions, defaultAvatarSettings, defaultLook, faceRegion, hairOptions, hairstyleOptions, isOriginal, lookKey,
  moustacheOptions, normalizeAvatarSettings, originalFrames, portraitRegion, renderAvatarFrames, renderAvatarPreview,
  skinOptions, type Avatar, type AvatarLook, type AvatarSettings, type PortraitPart,
} from "../../lib/beerpongAvatar";
import { arcade, defaultProfile, type ArcadeProfile } from "../../lib/arcade";
import { catalog, clothesSlots, emptyGear, type Gear } from "../../lib/beerpongGear";
import { spriteStroke, STROKE_DURATION_MS } from "../../lib/beerpongStroke";
import styles from "./arcade.module.css";

type Rendered = { key: string; frames: string[]; error?: string };

function useRendered(sex: Avatar, look: AvatarLook, gear: Gear, colors: ItemColors) {
  const [result, setResult] = useState<Rendered>({ key: lookKey(defaultLook), frames: originalFrames[sex] });
  const key = lookKey(look) + "/" + JSON.stringify([gear,colors]);
  const original = isOriginal(look) && !Object.keys(gear).length;
  useEffect(() => {
    if (original) return;
    let stopped = false;
    void renderAvatarFrames(sex, look, () => stopped, gear, "classic", colors).then(frames => {
      if (!stopped && frames) setResult({ key, frames });
    }).catch(error => {
      if (!stopped) setResult({ key, frames: originalFrames[sex], error: error instanceof Error ? error.message : String(error) });
    });
    return () => { stopped = true; };
  }, [sex, key, look, original, gear, colors]);
  return {
    frames: original ? originalFrames[sex] : result.frames,
    busy: !original && result.key !== key,
    error: !original && result.key === key ? result.error : undefined,
  };
}

type AvatarContextValue = {
  selected: Avatar; looks: AvatarSettings["looks"]; frames: Record<Avatar, string[]>;
  setSelected: (avatar: Avatar) => void; setLook: (avatar: Avatar, patch: Partial<AvatarLook>) => void;
  busy: boolean; error?: string; storageError: boolean; owner: string | null; gear: Gear; colors: ItemColors; saving: boolean;
};
const AvatarContext = createContext<AvatarContextValue | null>(null);
export function useAvatar() {
  const value = useContext(AvatarContext);
  if (!value) throw new Error("AvatarProvider lipsește.");
  return value;
}
export function AvatarProvider({ owner, profile, children }: { owner: string | null; profile: ArcadeProfile | null; children: ReactNode }) {
  const serializedGear=JSON.stringify(profile?.gear??emptyGear);
  const gear=useMemo<Gear>(()=>JSON.parse(serializedGear),[serializedGear]);
  const serializedColors = JSON.stringify(profile?.itemColors ?? {});
  const colors = useMemo<ItemColors>(() => JSON.parse(serializedColors), [serializedColors]);
  const hydrated=useRef(false);
  const edited=useRef(false);
  const pending=useRef<Promise<void>>(Promise.resolve());
  const revision=useRef(0);
  const mounted=useRef(true);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);

  const storageKey = "polisport-avatar-look-v1:" + (owner ?? "guest");
  const [settings, setSettings] = useState<AvatarSettings>(defaultAvatarSettings);
  const latest = useRef<AvatarSettings>(defaultAvatarSettings);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    function read() {
      let raw: string | null;
      try {
        raw = localStorage.getItem(storageKey);
        const legacy = !raw && localStorage.getItem("polisport-beerpong-avatar-v1");
        latest.current = raw ? normalizeAvatarSettings(JSON.parse(raw)) : { ...defaultAvatarSettings, selected: legacy === "female" ? "female" : "male" };
      } catch {
        latest.current = defaultAvatarSettings;
        setSettings(latest.current);
        setStorageError(true);
        return;
      }
      setSettings(latest.current);
      try {
        const normalized = JSON.stringify(latest.current);
        if (raw && raw !== normalized) localStorage.setItem(storageKey, normalized);
        setStorageError(false);
      } catch { setStorageError(true); }
    }
    read();
    function sync(event: StorageEvent) { if (event.key === storageKey || event.key === null) read(); }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);
  const saveAccount=useCallback((next: AvatarSettings) => {
    if (!owner) return;
    const version=++revision.current;
    setSaving(true);
    pending.current=pending.current.then(async()=>{
      if (version!==revision.current) return;
      try {
        await arcade("avatar",{owner,appearance:next});
        if(mounted.current && version===revision.current) setStorageError(false);
      } catch {
        if(mounted.current && version===revision.current) setStorageError(true);
      } finally {
        if(mounted.current && version===revision.current) setSaving(false);
      }
    });
  },[owner]);
  useEffect(()=>{
    if(!owner || !profile || hydrated.current) return;
    hydrated.current=true;
    if(edited.current) return;
    if(profile.appearance?.looks){
      const loaded=normalizeAvatarSettings(profile.appearance);
      latest.current=loaded;
      setSettings(loaded);
      try {localStorage.setItem(storageKey,JSON.stringify(loaded));}catch{setStorageError(true);}
    } else if(lookKey(latest.current.looks.male)!==lookKey(defaultLook) || lookKey(latest.current.looks.female)!==lookKey(defaultLook) || latest.current.selected==="female"){
      saveAccount(latest.current);
    }
  },[owner,profile,storageKey,saveAccount]);
  function save(update: (current: AvatarSettings) => AvatarSettings) {
    const next = update(latest.current);
    if(next===latest.current)return;
    edited.current=true;
    saveAccount(next);
    latest.current = next;
    setSettings(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageError(false);
    } catch { setStorageError(true); }
  }
  const male = useRendered("male", settings.looks.male, gear, colors);
  const female = useRendered("female", settings.looks.female, gear, colors);
  const active = settings.selected === "male" ? male : female;
  const frames = useMemo(() => ({ male: male.frames, female: female.frames }), [male.frames, female.frames]);
  const value: AvatarContextValue = {
    owner, gear, colors, saving, selected: settings.selected, looks: settings.looks, frames, busy: active.busy, error: active.error, storageError,
    setSelected: selected => save(current => current.selected === selected ? current : { ...current, selected }),
    setLook: (avatar, patch) => save(current => ({
      ...current, looks: { ...current.looks, [avatar]: { ...current.looks[avatar], ...patch } },
    })),
  };
  return <AvatarContext.Provider value={value}>{children}</AvatarContext.Provider>;
}

function LookThumbnail({ sex, look, part }: { sex: Avatar; look: AvatarLook; part: PortraitPart }) {
  const {gear,colors}=useAvatar();
  const canvas = useRef<HTMLCanvasElement>(null);
  const { skin, hair, hairstyle, beard, moustache } = look;
  const region = portraitRegion(sex, part);
  const [failedKey, setFailedKey] = useState("");
  const key = [sex, part, skin, hair, hairstyle, beard, moustache].join("/");
  useEffect(() => {
    let stopped = false;
    const target = canvas.current;
    void renderAvatarPreview(sex, { skin, hair, hairstyle, beard, moustache }, part, () => stopped, gear, "classic", colors).then(image => {
      if (!target || !image || stopped) return;
      const ctx = target.getContext("2d");
      if (!ctx) throw new Error();
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(image, 0, 0);
      setFailedKey("");
    }).catch(() => { if (!stopped) setFailedKey(key); });
    return () => { stopped = true; };
  }, [sex, part, skin, hair, hairstyle, beard, moustache, key, gear, colors]);
  return <><canvas ref={canvas} width={region.w} height={region.h} aria-hidden="true" hidden={failedKey === key} />
    {failedKey === key && <small>Imagine indisponibilă</small>}</>;
}

type StyleField = "hairstyle" | "beard" | "moustache";
function StyleChoices<Field extends StyleField>({ title, field, options, sex, look, choose }: {
  title: string; field: Field; options: readonly { id: AvatarLook[Field]; label: string }[];
  sex: Avatar; look: AvatarLook; choose: (value: AvatarLook[Field]) => void;
}) {
  return <fieldset><legend>{title}</legend><div className={styles.hairstyleCatalog}>
    {options.map(option => <button type="button" key={option.id} aria-pressed={look[field] === option.id} onClick={() => choose(option.id)}>
      <LookThumbnail sex={sex} look={{ ...look, [field]: option.id }} part={field === "hairstyle" ? "head" : "facial"} />
      <span>{option.label}</span>
    </button>)}
  </div></fieldset>;
}

function ColorChoices<Id extends string>({ title, options, value, choose }: {
  title: string; options: readonly {id: Id; label: string; color: string}[]; value: Id; choose: (value: Id) => void;
}) {
  return <fieldset><legend>{title}</legend><div className={styles.avatarSwatches}>
    {options.map(option => <button type="button" key={option.id} aria-pressed={value === option.id} onClick={() => choose(option.id)}>
      <i style={{ backgroundColor: option.color }} aria-hidden="true" /><span>{option.label}</span>
    </button>)}
  </div></fieldset>;
}

function Wardrobe({profile,onProfile,src}:{profile:ArcadeProfile;onProfile:(p:ArcadeProfile)=>void;src:string}){
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function equip(kind:string,item:string,color?:Dye){
    setBusy(true);setError("");
    try{onProfile(await arcade<ArcadeProfile>("equip",{kind,item,...(color ? {color} : {})}));}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
  }
  return <><figure className={styles.initialOutfit}><Image unoptimized src={src} alt="" width="128" height="128" />
    <figcaption>{Object.keys(profile.gear).length?"Ținuta echipată":"Ținuta inițială"}</figcaption></figure>
    {Object.keys(profile.gear).length>0 && <button type="button" disabled={busy} onClick={()=>void equip("outfit","original")}>Îmbracă ținuta inițială</button>}
    {clothesSlots.map(slot=>{
      const owned=catalog.filter(i=>i.kind===slot.id&&profile.inventory.includes(i.id));if(!owned.length)return null;
      return <fieldset key={slot.id}><legend>{slot.label}</legend><div className={styles.marketFilters}>
        <button type="button" disabled={busy} aria-pressed={!profile.gear[slot.id]} onClick={()=>void equip(slot.id,"original")}>Inițial</button>
        {owned.map(i=><button type="button" disabled={busy} key={i.id} aria-pressed={profile.gear[slot.id]===i.id} onClick={()=>void equip(slot.id,i.id)}>{i.name}</button>)}
      </div>{profile.gear[slot.id] && <GearColors label={`Culoare · ${owned.find(i => i.id === profile.gear[slot.id])?.name ?? slot.label}`}
        value={profile.itemColors?.[profile.gear[slot.id]!] ?? "original"} disabled={busy}
        choose={color => void equip(slot.id,profile.gear[slot.id]!,color)}/>}</fieldset>;
    })}
    {error&&<p role="alert">{error}</p>}
    <a href="#arcade">Magazin Arcade</a></>;
}
export default function AvatarStudio({profile=defaultProfile,onProfile}:{profile?:ArcadeProfile;onProfile:(profile:ArcadeProfile)=>void}) {
  const { selected, looks, frames, setSelected, setLook, busy, error, storageError, owner, saving } = useAvatar();
  const [section, setSection] = useState<"appearance" | "facial" | "wardrobe">("appearance");
  const activeSection = selected === "female" && section === "facial" ? "appearance" : section;
  const [animated, setAnimated] = useState(false);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!animated) return;
    const start = performance.now();
    let id = 0;
    function tick(now: number) {
      setFrame(spriteStroke(Math.min((now - start) % 1800, STROKE_DURATION_MS)).frame);
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [animated]);
  const currentFrame = animated ? frame : 0;
  const look = looks[selected];
  const portrait = faceRegion(selected, currentFrame);
  const select = (patch: Partial<AvatarLook>) => setLook(selected, patch);

  return <section id="avatar-studio" className={styles.avatarStudio} aria-labelledby="avatar-title">
    <div className={styles.top}>
      <div><h2 id="avatar-title">Avatar Studio</h2><p className={styles.details}>Alege cum arată jucătorul tău în demo și în competiții.</p></div>
      <span className={styles.avatarSaved} role="status">{storageError ? "Salvare indisponibilă" : busy || saving ? "Se actualizează…" : owner ? "Salvat în cont" : "Salvat pe acest dispozitiv"}</span>
    </div>
    <div className={styles.avatarEditorGrid}>
      <div className={styles.avatarPreview}>
        <div className={styles.avatarModel} aria-busy={busy}><span className={styles.playerLayers}><Image unoptimized src={frames[selected][currentFrame]} width="512" height="512" alt={selected === "male" ? "Previzualizare avatar masculin" : "Previzualizare avatar feminin"} /><PaddleOverlay sex={selected} wood={profile.wood} color={profile.itemColors?.control} frame={currentFrame}/></span></div>
        <div className={styles.avatarClose}><svg viewBox={`${portrait.x} ${portrait.y} ${portrait.w} ${portrait.h}`} role="img" aria-label="Detaliu față și păr">
          <image href={frames[selected][currentFrame]} width="512" height="512" />
        </svg><span>Detaliu față</span></div>
        <button type="button" aria-pressed={animated} className={styles.previewButton} onClick={() => setAnimated(value => !value)}>{animated ? "Oprește animația" : "▶ Testează animația"}</button>
      </div>
      <div className={styles.avatarControls}>
        <fieldset><legend>Personaj</legend><div className={styles.avatarTypes}>
          {(["male", "female"] as const).map(sex => <button type="button" key={sex} aria-pressed={selected === sex} onClick={() => setSelected(sex)}>
            <Image unoptimized src={frames[sex][0]} alt="" width="68" height="68" />{sex === "male" ? "Băiat" : "Fată"}
          </button>)}
        </div></fieldset>
        <div className={styles.studioSections} role="group" aria-label="Secțiuni catalog">
          <button type="button" aria-pressed={activeSection === "appearance"} aria-controls="avatar-catalog" onClick={() => setSection("appearance")}>Coafură și ten</button>
          {selected === "male" && <button type="button" aria-pressed={activeSection === "facial"} aria-controls="avatar-catalog" onClick={() => setSection("facial")}>Barbă și mustață</button>}
          <button type="button" aria-pressed={activeSection === "wardrobe"} aria-controls="avatar-catalog" onClick={() => setSection("wardrobe")}>Garderobă</button>
        </div>
        <div id="avatar-catalog">
          {activeSection === "appearance" && <>
            <StyleChoices title={selected === "male" ? "Frizură" : "Coafură"} field="hairstyle" options={hairstyleOptions[selected]} sex={selected} look={look} choose={hairstyle => select({ hairstyle })} />
            <ColorChoices title="Culoarea părului" options={hairOptions} value={look.hair} choose={hair => select({ hair })} />
            <ColorChoices title="Nuanța pielii" options={skinOptions} value={look.skin} choose={skin => select({ skin })} />
          </>}
          {activeSection === "facial" && <>
            <StyleChoices title="Barbă" field="beard" options={beardOptions} sex={selected} look={look} choose={beard => select({ beard })} />
            <StyleChoices title="Mustață" field="moustache" options={moustacheOptions} sex={selected} look={look} choose={moustache => select({ moustache })} />
            <ColorChoices title="Culoarea părului, bărbii și mustății" options={hairOptions} value={look.hair} choose={hair => select({ hair })} />
          </>}
          {activeSection === "wardrobe" && <Wardrobe profile={profile} onProfile={onProfile} src={frames[selected][0]}/>}
        </div>
        {activeSection !== "wardrobe" && <button type="button" className={styles.avatarReset} onClick={() => select(defaultLook)}>↺ Revino la aspectul original</button>}
        {activeSection!=="wardrobe" && <p className={styles.details}>Aspectul fizic se salvează separat pentru fiecare personaj.</p>}
        {error && <p role="alert" className={styles.error}>{error} Se afișează avatarul original.</p>}
      </div>
    </div>
  </section>;
}
