"use client";
import {dyeOptions, type Dye} from "../../lib/beerpongDye";
import styles from "./arcade.module.css";

export default function GearColors({value, choose, disabled = false, label = "Culoarea articolului"}: {
  value: Dye; choose: (value: Dye) => void; disabled?: boolean; label?: string;
}) {
  return <fieldset className={styles.gearColors}><legend>{label}</legend>
    <div>{dyeOptions.map(color => <button key={color.id} type="button" aria-pressed={value === color.id}
      disabled={disabled} onClick={() => choose(color.id)}>
      <i aria-hidden="true" style={{background: color.id === "original" ? undefined : `rgb(${color.rgb.join(" ")})`}}/>
      {color.name}</button>)}</div>
  </fieldset>;
}
