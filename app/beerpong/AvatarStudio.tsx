"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  defaultAvatarSettings, defaultLook, faceRegion, hairOptions, hairstyleOptions, isOriginal, lookKey,
  normalizeAvatarSettings, originalFrames, renderAvatarFrames, renderAvatarPreview, shoeOptions, skinOptions,
  topOptions, topRegion, type Avatar, type AvatarLook, type AvatarSettings,
} from "../../lib/beerpongAvatar";
import { spriteStroke, STROKE_DURATION_MS } from "../../lib/beerpongStroke";
import styles from "./arcade.module.css";

type Rendered = { key: string; frames: string[]; error?: string };

function useRendered(sex: Avatar, look: AvatarLook) {
  const [result, setResult] = useState<Rendered>({ key: lookKey(defaultLook), frames: originalFrames[sex] });
  const key = lookKey(look);
  const original = isOriginal(look);
  useEffect(() => {
    if (original) return;
    let stopped = false;
    void renderAvatarFrames(sex, look, () => stopped).then(frames => {
      if (!stopped && frames) setResult({ key, frames });
    }).catch(error => {
      if (!stopped) setResult({ key, frames: originalFrames[sex], error: error instanceof Error ? error.message : String(error) });
    });
    return () => { stopped = true; };
  }, [sex, key, look, original]);
  return {
    frames: original ? originalFrames[sex] : result.frames,
    busy: !original && result.key !== key,
    error: !original && result.key === key ? result.error : undefined,
  };
}

type AvatarContextValue = {
  selected: Avatar; looks: AvatarSettings["looks"]; frames: Record<Avatar, string[]>;
  setSelected: (avatar: Avatar) => void; setLook: (avatar: Avatar, patch: Partial<AvatarLook>) => void;
  busy: boolean; error?: string; storageError: boolean;
};
const AvatarContext = createContext<AvatarContextValue | null>(null);
export function useAvatar() {
  const value = useContext(AvatarContext);
  if (!value) throw new Error("AvatarProvider lipsește.");
  return value;
}
export function AvatarProvider({ owner, children }: { owner: string | null; children: ReactNode }) {
  const storageKey = "polisport-avatar-look-v1:" + (owner ?? "guest");
  const [settings, setSettings] = useState<AvatarSettings>(defaultAvatarSettings);
  const latest = useRef<AvatarSettings>(defaultAvatarSettings);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    function read() {
      try {
        const raw = localStorage.getItem(storageKey);
        const legacy = !raw && localStorage.getItem("polisport-beerpong-avatar-v1");
        latest.current = raw ? normalizeAvatarSettings(JSON.parse(raw)) : { ...defaultAvatarSettings, selected: legacy === "female" ? "female" : "male" };
        setSettings(latest.current);
      } catch {
        setStorageError(true);
        latest.current = defaultAvatarSettings;
        setSettings(latest.current);
      }
    }
    read();
    function sync(event: StorageEvent) { if (event.key === storageKey || event.key === null) read(); }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);
  function save(update: (current: AvatarSettings) => AvatarSettings) {
    const next = update(latest.current);
    latest.current = next;
    setSettings(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageError(false);
    } catch { setStorageError(true); }
  }
  const male = useRendered("male", settings.looks.male);
  const female = useRendered("female", settings.looks.female);
  const active = settings.selected === "male" ? male : female;
  const frames = useMemo(() => ({ male: male.frames, female: female.frames }), [male.frames, female.frames]);
  const value: AvatarContextValue = {
    selected: settings.selected, looks: settings.looks, frames, busy: active.busy, error: active.error, storageError,
    setSelected: selected => save(current => current.selected === selected ? current : { ...current, selected }),
    setLook: (avatar, patch) => save(current => ({
      ...current, looks: { ...current.looks, [avatar]: { ...current.looks[avatar], ...patch } },
    })),
  };
  return <AvatarContext.Provider value={value}>{children}</AvatarContext.Provider>;
}

function LookThumbnail({ sex, look, part }: { sex: Avatar; look: AvatarLook; part: "head" | "top" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { skin, hair, hairstyle, top } = look;
  const region = part === "head" ? faceRegion(sex) : topRegion(sex);
  const [failedKey, setFailedKey] = useState("");
  const key = [sex, part, skin, hair, hairstyle, top].join("/");
  useEffect(() => {
    let stopped = false;
    const target = canvas.current;
    void renderAvatarPreview(sex, { skin, hair, hairstyle, top, shoes: "original" }, part, () => stopped).then(image => {
      if (!target || !image || stopped) return;
      const ctx = target.getContext("2d");
      if (!ctx) throw new Error();
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(image, 0, 0);
      setFailedKey("");
    }).catch(() => { if (!stopped) setFailedKey(key); });
    return () => { stopped = true; };
  }, [sex, part, skin, hair, hairstyle, top, key]);
  return <><canvas ref={canvas} width={region.w} height={region.h} aria-hidden="true" hidden={failedKey === key} />
    {failedKey === key && <small>Imagine indisponibilă</small>}</>;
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

export default function AvatarStudio() {
  const { selected, looks, frames, setSelected, setLook, busy, error, storageError } = useAvatar();
  const [section, setSection] = useState<"appearance" | "wardrobe">("appearance");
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
      <span className={styles.avatarSaved} role="status">{storageError ? "Salvare indisponibilă" : busy ? "Se actualizează…" : "Salvat pe acest dispozitiv"}</span>
    </div>
    <div className={styles.avatarEditorGrid}>
      <div className={styles.avatarPreview}>
        <div className={styles.avatarModel} aria-busy={busy}><Image unoptimized src={frames[selected][currentFrame]} width="512" height="512" alt={selected === "male" ? "Previzualizare avatar masculin" : "Previzualizare avatar feminin"} /></div>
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
          <button type="button" aria-pressed={section === "appearance"} aria-controls="avatar-catalog" onClick={() => setSection("appearance")}>Coafură și ten</button>
          <button type="button" aria-pressed={section === "wardrobe"} aria-controls="avatar-catalog" onClick={() => setSection("wardrobe")}>Garderobă</button>
        </div>
        <div id="avatar-catalog">{section === "appearance" ? <>
          <fieldset><legend>{selected === "male" ? "Frizură" : "Coafură"}</legend><div className={styles.hairstyleCatalog}>
            {hairstyleOptions[selected].map(option => <button type="button" key={option.id} aria-pressed={look.hairstyle === option.id} onClick={() => select({ hairstyle: option.id })}>
              <LookThumbnail sex={selected} look={{ ...look, hairstyle: option.id }} part="head" /><span>{option.label}</span>
            </button>)}
          </div></fieldset>
          <ColorChoices title="Culoarea părului" options={hairOptions} value={look.hair} choose={hair => select({ hair })} />
          <ColorChoices title="Nuanța pielii" options={skinOptions} value={look.skin} choose={skin => select({ skin })} />
        </> : <>
          <fieldset><legend>Îmbrăcăminte</legend><div className={styles.hairstyleCatalog}>
            {topOptions.map(option => <button type="button" key={option.id} aria-pressed={look.top === option.id} onClick={() => select({ top: option.id })}>
              <LookThumbnail sex={selected} look={{ ...look, top: option.id }} part="top" /><span>{option.label}</span>
            </button>)}
          </div></fieldset>
          <ColorChoices title="Pantofi sport" options={shoeOptions} value={look.shoes} choose={shoes => select({ shoes })} />
        </>}</div>
        <button type="button" className={styles.avatarReset} onClick={() => select(defaultLook)}>↺ Revino la aspectul original</button>
        <p className={styles.details}>Alegerile sunt gratuite și se păstrează separat pentru fiecare personaj.</p>
        {error && <p role="alert" className={styles.error}>{error} Se afișează avatarul original.</p>}
      </div>
    </div>
  </section>;
}
