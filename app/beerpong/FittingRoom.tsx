"use client";

import {useEffect, useMemo, useRef, useState} from "react";
import GearColors from "./GearColors";
import {type Dye, type ItemColors} from "../../lib/beerpongDye";
import {useAvatar} from "./AvatarStudio";
import {renderAvatarPreview, type Avatar} from "../../lib/beerpongAvatar";
import {catalog, clothesSlots, gearById, type CatalogItem, type Gear} from "../../lib/beerpongGear";
import type {ArcadeProfile} from "../../lib/arcade";
import styles from "./arcade.module.css";

export type TrialOutfit = Gear & {wood?: string};
type Props = {
  item: CatalogItem; trial: TrialOutfit; profile: ArcadeProfile; signedIn: boolean; busy: boolean;
  onTry: (item: CatalogItem) => void; onClose: () => void; onReset: () => void;
  onChoose: (action: "buy" | "equip", item: CatalogItem, color?: Dye) => void; feedback: string;
};

function detailArea(kind: CatalogItem["kind"], sex: Avatar) {
  switch (kind) {
    case "head": case "eyes": return sex === "male" ? [178,0,158,138] : [174,0,172,147];
    case "wrist": case "wood": return sex === "male" ? [187,146,101,99] : [165,151,98,93];
    case "feet": return sex === "male" ? [154,412,120,85] : [139,394,117,87];
    case "socks": return sex === "male" ? [155,338,148,150] : [141,331,135,150];
    case "bottom": return [120,208,355,274];
    default: return [165,75,275,218];
  }
}

export default function FittingRoom({item, trial, profile, signedIn, busy, onTry, onClose, onReset, onChoose, feedback}: Props) {
  const avatar = useAvatar();
  const [sex, setSex] = useState(avatar.selected);
  const [compare, setCompare] = useState(false);
  const [trialColors, setTrialColors] = useState<ItemColors>({});
  const [showWithJacket, setShowWithJacket] = useState(false);
  const [rendered, setRendered] = useState({key: "", error: false});
  const dialog = useRef<HTMLDialogElement>(null), body = useRef<HTMLCanvasElement>(null), detail = useRef<HTMLCanvasElement>(null);
  const look = avatar.looks[sex];
  const {wood: trialWood, ...clothes} = trial;
  const current = {...profile.gear, ...clothes};
  const coveredSocks = item.kind === "socks" && gearById.get(current.bottom ?? "")?.fit !== "short";
  const coveredShirt = item.kind === "shirt" && gearById.get(current.top ?? "")?.fit === "closed-top";
  const gearKey = JSON.stringify(compare ? profile.gear : {...current,
    ...(coveredShirt && !showWithJacket ? {top: undefined} : {})});
  const gear = useMemo<Gear>(() => JSON.parse(gearKey), [gearKey]);
  const wood = compare ? profile.wood : trialWood ?? profile.wood;
  const storedColor = profile.itemColors?.[item.id] ?? "original";
  const chosenColor = trialColors[item.id] ?? storedColor;
  const colorKey = JSON.stringify(compare ? profile.itemColors ?? {} : {...profile.itemColors, ...trialColors});
  const colors = useMemo<ItemColors>(() => JSON.parse(colorKey), [colorKey]);
  const key = JSON.stringify([sex,look,gearKey,wood,colorKey,item.id]);
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);
  useEffect(() => {
    let cancelled = false;
    void renderAvatarPreview(sex, look, "body", () => cancelled, gear, wood, colors).then(image => {
      if (cancelled || !image) return;
      const full = body.current?.getContext("2d"), zoom = detail.current?.getContext("2d");
      if (!full || !zoom) throw new Error();
      full.clearRect(0,0,512,512); full.drawImage(image,0,0);
      const [x,y,w,h] = detailArea(item.kind, sex), scale = Math.min(256/w,172/h);
      zoom.clearRect(0,0,256,172); zoom.drawImage(image,x,y,w,h,(256-w*scale)/2,(172-h*scale)/2,w*scale,h*scale);
      setRendered({key, error: false});
    }).catch(() => { if (!cancelled) setRendered({key, error: true}); });
    return () => { cancelled = true; };
  }, [sex, look, gear, wood, colors, item.kind, key]);
  const owned = profile.inventory.includes(item.id);
  const equipped = item.kind === "wood" ? profile.wood === item.id : profile.gear[item.kind] === item.id;
  const sameSlot = catalog.filter(option => option.kind === item.kind);
  const index = sameSlot.findIndex(option => option.id === item.id);
  function tryItem(option: CatalogItem) {
    setCompare(false); setShowWithJacket(false); onTry(option);
  }
  const shortfall = item.price-profile.coins;
  return <dialog ref={dialog} className={styles.fittingDialog} aria-labelledby="fitting-title" onClose={onClose}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.current?.close();
    }}>
    <div className={styles.fittingHeader}><h2 id="fitting-title">Cabină de probă</h2>
      <button type="button" className={styles.fittingClose} aria-label="Închide cabina de probă" onClick={() => dialog.current?.close()}>×</button></div>
    <div className={styles.fittingLayout}>
      <div>
        <div className={styles.fittingStage} aria-busy={rendered.key !== key}>
          <canvas ref={body} width={512} height={512} role="img" aria-label="Ținuta pe avatar"/>
          <div className={styles.fittingDetail}><canvas ref={detail} width={256} height={172} role="img" aria-label="Detaliul articolului"/></div>
          {rendered.key !== key && <span>Se încarcă proba…</span>}
          {rendered.key === key && rendered.error && <span role="alert">Imaginea nu s-a încărcat.</span>}
        </div>
        <div className={styles.fittingSwitches} role="group" aria-label="Model de probă">
          <button type="button" aria-pressed={sex === "male"} onClick={() => setSex("male")}>Băiat</button>
          <button type="button" aria-pressed={sex === "female"} onClick={() => setSex("female")}>Fată</button>
          <button type="button" aria-pressed={compare} onClick={() => setCompare(!compare)}>{compare ? "Înapoi la probă" : "Compară cu ținuta echipată"}</button>
        </div>
      </div>
      <div className={styles.fittingControls}>
        <label>Articol de probat<select value={item.id} onChange={event => {const option = gearById.get(event.target.value); if (option) tryItem(option);}}>
          {[{id:"wood", label:"Paletă"}, ...clothesSlots].map(slot => <optgroup key={slot.id} label={slot.label}>
            {catalog.filter(option => option.kind === slot.id).map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
          </optgroup>)}
        </select></label>
        <h3>{item.name}</h3><p>{item.description}</p>
        {sameSlot.length > 1 && <div className={styles.fittingSwitches} aria-label="Modele din aceeași categorie">
          <button type="button" onClick={() => tryItem(sameSlot[(index-1+sameSlot.length)%sameSlot.length])}>‹ Anterior</button>
          <button type="button" onClick={() => tryItem(sameSlot[(index+1)%sameSlot.length])}>Următor ›</button>
        </div>}
        <GearColors value={compare ? storedColor : chosenColor} choose={color => {
          setCompare(false); setTrialColors(current => ({...current, [item.id]: color}));
        }}/>
        {coveredSocks && !compare && <p>Șosetele se văd până la tiv. Pentru a le vedea în întregime, poți proba un șort din categoria Pantaloni.</p>}
        {coveredShirt && !compare && <div className={styles.sockTry}>
          <p>{showWithJacket ? "Bluza acoperă tricoul." : "Ai dat jos bluza în cabină ca să vezi tricoul."}</p>
          <button type="button" onClick={() => setShowWithJacket(!showWithJacket)}>{showWithJacket ? "Vezi doar tricoul" : "Vezi și cu bluza"}</button></div>}
        <div className={styles.fittingBuy}>
          <strong>{owned ? "În inventar" : item.price+" ★"}</strong>
          <button type="button" disabled={busy || !signedIn || (equipped && storedColor === chosenColor) || compare || (!owned && shortfall > 0) || rendered.key !== key || rendered.error}
            onClick={() => onChoose(owned ? "equip" : "buy", item, chosenColor)}>{equipped ? storedColor === chosenColor ? "Echipat" : "Aplică culoarea" : owned ? "Echipează" : "Cumpără"}</button>
        </div>
        {!signedIn ? <p>Poți proba gratuit toate modelele. Cumpărăturile se salvează în cont.</p> :
          !owned && shortfall > 0 ? <p>Îți mai trebuie {shortfall} {shortfall === 1 ? "punct" : "puncte"}.</p> : null}
        {feedback && <p role="status">{feedback}</p>}
        {Object.keys(trial).length > 1 && <button type="button" className={styles.fittingReset} onClick={() => {onReset();setTrialColors({[item.id]:chosenColor});setShowWithJacket(false);setCompare(false);}}>Scoate celelalte articole de probă</button>}
      </div>
    </div>
  </dialog>;
}
