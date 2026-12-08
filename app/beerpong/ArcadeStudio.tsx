"use client";
import Image from "next/image";
import Link from "next/link";
import {useEffect, useRef, useState} from "react";
import {arcade, specials, type ArcadeProfile, type Special} from "../../lib/arcade";
import {accessorySlots, catalog, clothingCategories, initialPaddle, type CatalogItem} from "../../lib/beerpongGear";
import styles from "./arcade.module.css";

type Props = { profile: ArcadeProfile; signedIn: boolean; onProfile: (p: ArcadeProfile) => void };
const departments = [
  {id: "paddle", label: "Paletă"},
  {id: "clothing", label: "Îmbrăcăminte"},
  {id: "accessories", label: "Accesorii"},
] as const;
type Department = typeof departments[number]["id"];
type ClothingCategory = typeof clothingCategories[number]["id"];

export default function ArcadeStudio({profile, signedIn, onProfile}: Props) {
  const [department, setDepartment] = useState<Department>("paddle");
  const [clothing, setClothing] = useState<ClothingCategory>("feet");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const pending = useRef(false);

  useEffect(() => {
    function showPaddle() {
      if (window.location.hash === "#arcade-paleta") setDepartment("paddle");
    }
    showPaddle();
    window.addEventListener("hashchange", showPaddle);
    return () => window.removeEventListener("hashchange", showPaddle);
  }, []);

  function openDepartment(next: Department) {
    setDepartment(next);
    setError("");
    setMessage("");
    if (next !== "paddle" && window.location.hash === "#arcade-paleta") {
      window.history.replaceState(window.history.state, "", "#arcade");
    }
  }

  async function choose(action: "buy" | "equip", item: CatalogItem | typeof initialPaddle) {
    if (pending.current || !signedIn) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      onProfile(await arcade<ArcadeProfile>(action, {item: item.id, kind: item.kind}));
      setMessage(action === "buy" ? `${item.name} a intrat în inventar.` : `${item.name} se folosește la următoarea minge.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const items = catalog.filter(item => {
    if (department === "paddle") return item.kind === "wood";
    if (department === "clothing") return item.kind === clothing;
    return accessorySlots.some(slot => slot.id === item.kind);
  });
  const stock = Object.values(profile.specials).reduce((n, count) => n + count, 0);

  return <section id="arcade" className={styles.studio} aria-labelledby="market-title">
    <div className={styles.top}>
      <div><h2 id="market-title">Magazin Arcade</h2><p className={styles.details}>Fiecare reușită în demo îți aduce un punct pentru echipament.</p></div>
      <div className={styles.wallet}>★ {profile.coins} puncte Arcade</div>
    </div>
    {!signedIn && <p><Link href="/login?mode=login&beerpong=1">Intră în cont</Link> pentru a păstra punctele și a cumpăra articole.</p>}
    <div id="arcade-paleta" className={styles.shopDepartments} role="group" aria-label="Categorii magazin">
      {departments.map(d => <button key={d.id} type="button" aria-pressed={department === d.id} aria-controls="shop-products"
        onClick={() => openDepartment(d.id)}>{d.label}</button>)}
    </div>
    {department === "clothing" && <div className={styles.clothingCategories} role="group" aria-label="Categorii de îmbrăcăminte">
      {clothingCategories.map(c => <button key={c.id} type="button" aria-pressed={clothing === c.id} aria-controls="shop-products"
        onClick={() => setClothing(c.id)}>{c.label}</button>)}
    </div>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {message && <p role="status" className={styles.success}>{message}</p>}
    <div id="shop-products" className={styles.productGrid}>
      {items.map(item => {
        const owned = profile.inventory.includes(item.id);
        const equipped = item.kind === "wood" ? profile.wood === item.id : profile.gear[item.kind] === item.id;
        const shortfall = item.price - profile.coins;
        return <article key={item.id} className={styles.shopProduct}>
          <div className={styles.shopImage}><Image unoptimized src={`/tombola/gear/item-${item.id}.webp`} alt="" width={144} height={96}/></div>
          <div className={styles.productInfo}>
            <h3>{item.name}</h3><p>{item.description}</p>
            <div className={styles.productAction}>
              {owned ? !equipped && <span>În inventar</span> : <strong>{item.price} ★</strong>}
              <button type="button" disabled={busy || !signedIn || equipped || (!owned && shortfall > 0)}
                onClick={() => void choose(owned ? "equip" : "buy", item)}>{equipped ? "Echipat" : owned ? "Echipează" : "Cumpără"}</button>
            </div>
            {signedIn && !owned && shortfall > 0 && <small>Îți mai trebuie {shortfall} {shortfall === 1 ? "punct" : "puncte"}.</small>}
          </div>
        </article>;
      })}
    </div>
    {department === "paddle" && <div className={styles.paddleChoice}>
      <span>Paleta echipată <strong>{profile.wood === "control" ? "Control" : "Classic"}</strong></span>
      {signedIn && profile.wood === "control" && <button type="button" disabled={busy} onClick={() => void choose("equip", initialPaddle)}>Revino la paleta inițială</button>}
    </div>}
    <h3 className={styles.specialTitle}>Speciale pentru concurs</h3>
    <p>{stock === 3 ? "Ai toate cele trei speciale." : `Următoarea specială se câștigă peste ${50 - profile.earned % 50} puncte de demo.`} Ai câștigat în total {profile.earned} puncte.</p>
    <div className={styles.specialGrid}>{(Object.keys(specials) as Special[]).map(id => <div key={id} className={styles.special}>
      <b>{specials[id].icon} {specials[id].name}</b><p>{specials[id].description}</p><strong>{profile.specials[id] ? "În inventar" : "De obținut"}</strong>
    </div>)}</div>
  </section>;
}
