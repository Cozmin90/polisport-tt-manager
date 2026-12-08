export const clothingCategories = [
  { id: "feet", label: "Încălțări" },
  { id: "socks", label: "Șosete" },
  { id: "bottom", label: "Pantaloni" },
  { id: "shirt", label: "Tricou" },
  { id: "top", label: "Bluză" },
] as const;
export const accessorySlots = [
  { id: "wrist", label: "Manșetă" },
  { id: "head", label: "Accesorii pentru cap" },
  { id: "eyes", label: "Ochelari" },
] as const;
export const clothesSlots = [...clothingCategories, ...accessorySlots];
export type ClothingSlot = typeof clothesSlots[number]["id"];
export type Gear = Partial<Record<ClothingSlot, string>>;
export const emptyGear: Gear = {};

export const initialPaddle = { id: "classic", kind: "wood", name: "Paleta inițială" } as const;

export const catalog = [
  { id: "control", kind: "wood", name: "Control", price: 8, description: "Ghid de peste trei ori mai lung și abatere de ochire redusă cu 30%." },
  { id: "court-shoes", kind: "feet", name: "Pantofi de sală", price: 12, description: "Pantofi sport cu fețe grafit și talpă deschisă." },
  { id: "club-socks", kind: "socks", name: "Șosete de club", price: 4, description: "Șosete sport cu dungi la gleznă." },
  { id: "track-pants", kind: "bottom", name: "Pantaloni de antrenament", price: 12, description: "Pantaloni sport bleumarin cu vipușcă." },
  { id: "jersey", kind: "shirt", name: "Tricou de meci", price: 8, description: "Tricou albastru cu mâneci scurte." },
  { id: "warmup", kind: "top", name: "Bluză de trening", price: 15, description: "Bluză turcoaz cu fermoar și mâneci lungi." },
  { id: "vest", kind: "top", name: "Vestă vișinie", price: 14, description: "Vestă matlasată care se poartă peste tricou." },
  { id: "wristband", kind: "wrist", name: "Manșetă sport", price: 4, description: "Manșetă mov din bumbac, purtată la mâna cu paleta." },
  { id: "headband", kind: "head", name: "Bentiță sport", price: 5, description: "Bentiță verde din material elastic." },
  { id: "glasses", kind: "eyes", name: "Ochelari sport", price: 6, description: "Ochelari cu lentile turcoaz." },
  { id: "cap", kind: "head", name: "Șapcă de teren", price: 8, description: "Șapcă albastră cu cozoroc." },
  { id: "beanie", kind: "head", name: "Căciulă tricotată", price: 8, description: "Căciulă vișinie cu margine întoarsă." },
] as const;
export type CatalogItem = typeof catalog[number];

export function wornItems(gear: Gear, wood: string) {
  // Composite the shirt under outerwear, with accessories in front of the fabric.
  const slots: ClothingSlot[] = ["socks", "bottom", "shirt", "top", "feet", "wrist", "head", "eyes"];
  const items = slots.flatMap(slot => catalog.filter(item => item.kind === slot && item.id === gear[slot]).map(item => item.id));
  return wood === "control" ? [...items, wood] : items;
}
