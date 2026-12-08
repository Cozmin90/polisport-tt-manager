export const clothesSlots = [
  { id: "top", label: "Bluze și tricouri" }, { id: "bottom", label: "Pantaloni" }, { id: "socks", label: "Șosete" },
  { id: "feet", label: "Încălțăminte" }, { id: "head", label: "Șepci și căciuli" }, { id: "eyes", label: "Accesorii" },
] as const;
export type ClothingSlot = typeof clothesSlots[number]["id"];
export type Gear = Partial<Record<ClothingSlot,string>>;
export const catalog = [
  {id:"classic",kind:"wood",name:"Classic",price:0,description:"Paleta inițială, cu ghid scurt de țintire."},
  {id:"control",kind:"wood",name:"Control",price:8,description:"Ghid de peste trei ori mai lung și abatere de ochire redusă cu 30%."},
  {id:"speed",kind:"wood",name:"Speed",price:12,description:"Ghid de peste două ori mai lung, abatere redusă cu 10% și intensitate de până la 120%."},
  {id:"club-socks",kind:"socks",name:"Șosete de club",price:4,description:"Șosete sport cu dungi la gleznă."},
  {id:"jersey",kind:"top",name:"Tricou de meci",price:8,description:"Tricou albastru cu mâneci scurte."},
  {id:"warmup",kind:"top",name:"Bluză de trening",price:15,description:"Bluză turcoaz cu fermoar și mâneci lungi."},
  {id:"vest",kind:"top",name:"Vestă vișinie",price:14,description:"Vestă matlasată peste ținuta de bază."},
  {id:"track-pants",kind:"bottom",name:"Pantaloni de antrenament",price:12,description:"Pantaloni sport bleumarin cu vipușcă."},
  {id:"cap",kind:"head",name:"Șapcă de teren",price:8,description:"Șapcă albastră cu cozoroc."},
  {id:"beanie",kind:"head",name:"Căciulă tricotată",price:8,description:"Căciulă vișinie cu margine întoarsă."},
  {id:"glasses",kind:"eyes",name:"Ochelari sport",price:6,description:"Ochelari cu lentile turcoaz."},
  {id:"court-shoes",kind:"feet",name:"Pantofi de sală",price:12,description:"Pantofi sport cu fețe grafit și talpă deschisă."},
] as const;
export type CatalogItem = typeof catalog[number];
export const emptyGear: Gear = {};
export function wornItems(gear: Gear, wood: string) {
  const slots: ClothingSlot[] = ["socks","bottom","top","feet","head","eyes"];
  const items = slots.flatMap(slot => catalog.filter(item => item.kind === slot && item.id === gear[slot]).map(item => item.id));
  if (wood === "control" || wood === "speed") return [...items,wood];
  return items;
}
