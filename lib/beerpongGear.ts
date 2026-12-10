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

export type CatalogItem = {
  id: string;
  kind: ClothingSlot | "wood";
  name: string;
  price: number;
  description: string;
  fit?: "short" | "cropped" | "closed-top" | "hat";
};
export const catalog: CatalogItem[] = [
  { id: "control", kind: "wood", name: "Control", price: 8, description: "Ghid de peste trei ori mai lung și abatere de ochire redusă cu 30%." },

  { id: "court-shoes", kind: "feet", name: "Pantofi de sală", price: 12, description: "Model grafit cu talpă joasă." },
  { id: "running-mesh", kind: "feet", name: "Pantofi de alergare", price: 14, description: "Plasă albastră și talpă din spumă." },
  { id: "canvas-high", kind: "feet", name: "Bascheți înalți", price: 14, description: "Pânză roșie, șireturi și vârf de cauciuc." },
  { id: "gum-court", kind: "feet", name: "Pantofi de teren retro", price: 13, description: "Piele întoarsă verde cu talpă de gumă." },
  { id: "knit-runner", kind: "feet", name: "Pantofi din tricot", price: 13, description: "Model violet fără șireturi, cu guler elastic." },
  { id: "canvas-low", kind: "feet", name: "Teniși joși", price: 10, description: "Pânză ocru cu șireturi crem." },

  { id: "club-socks", kind: "socks", name: "Șosete de club", price: 4, description: "Albe, cu două dungi verzi." },
  { id: "ankle-socks", kind: "socks", name: "Șosete scurte", price: 3, description: "Albe, tăiate chiar deasupra pantofului." },
  { id: "ribbed-crew", kind: "socks", name: "Șosete reiate", price: 5, description: "Tricot cărămiziu cu nervuri verticale." },
  { id: "high-court", kind: "socks", name: "Șosete înalte", price: 6, description: "Model bleumarin până sub genunchi, cu manșetă albă." },
  { id: "checker-socks", kind: "socks", name: "Șosete în carouri", price: 5, description: "Carouri violet și crem, la mijlocul gambei." },
  { id: "block-socks", kind: "socks", name: "Șosete în trei benzi", price: 5, description: "Benzi late turcoaz, crem și bleumarin." },

  { id: "track-pants", kind: "bottom", name: "Pantaloni de antrenament", price: 12, description: "Pantaloni bleumarin cu vipușcă." },
  { id: "joggers", kind: "bottom", name: "Joggeri cu manșetă", price: 13, description: "Bumbac verde și manșete reiate la glezne." },
  { id: "court-cargo", kind: "bottom", name: "Pantaloni cargo", price: 15, description: "Model kaki, cu buzunare laterale cu clapetă." },
  { id: "cropped-training", kind: "bottom", name: "Pantaloni trei sferturi", price: 12, description: "Model grafit care lasă gleznele descoperite.", fit: "cropped" },
  { id: "match-shorts", kind: "bottom", name: "Șort de meci", price: 10, description: "Șort zmeuriu, cu tiv deasupra genunchiului.", fit: "short" },
  { id: "split-shorts", kind: "bottom", name: "Șort de atletism", price: 11, description: "Șort scurt albastru cu panouri laterale și tiv contrastant.", fit: "short" },

  { id: "jersey", kind: "shirt", name: "Tricou de meci", price: 8, description: "Tricou tehnic albastru, cu guler rotund." },
  { id: "club-polo", kind: "shirt", name: "Tricou polo", price: 11, description: "Polo zmeuriu cu guler răsfrânt și nasturi." },
  { id: "training-tank", kind: "shirt", name: "Maiou de antrenament", price: 9, description: "Maiou turcoaz, cu umeri decupați." },
  { id: "striped-tee", kind: "shirt", name: "Tricou marinăresc", price: 10, description: "Dungi orizontale crem și bleumarin." },
  { id: "raglan-tee", kind: "shirt", name: "Tricou raglan", price: 10, description: "Piept ivoire și mâneci verzi, croite pe diagonală." },
  { id: "chevron-jersey", kind: "shirt", name: "Tricou cu chevron", price: 12, description: "Tricou bleumarin cu motiv în V pe piept." },

  { id: "warmup", kind: "top", name: "Bluză de trening", price: 15, description: "Bluză turcoaz cu fermoar.", fit: "closed-top" },
  { id: "vest", kind: "top", name: "Vestă vișinie", price: 14, description: "Vestă matlasată fără mâneci." },
  { id: "court-hoodie", kind: "top", name: "Hanorac cu glugă", price: 16, description: "Hanorac ocru cu buzunar frontal.", fit: "closed-top" },
  { id: "varsity-bomber", kind: "top", name: "Jachetă bomber", price: 18, description: "Jachetă violet cu fermoar și guler reiat.", fit: "closed-top" },
  { id: "panel-windbreaker", kind: "top", name: "Geacă de vânt", price: 17, description: "Geacă bleumarin cu panouri diagonale și fermoar.", fit: "closed-top" },
  { id: "quilt-vest", kind: "top", name: "Vestă bicoloră", price: 15, description: "Vestă verde cu umeri și buzunare contrastante." },

  { id: "wristband", kind: "wrist", name: "Manșetă sport", price: 4, description: "Manșetă mov din bumbac." },
  { id: "double-wrist", kind: "wrist", name: "Manșetă cu dungi", price: 5, description: "Manșetă bleumarin cu două dungi albe." },
  { id: "rib-wrist", kind: "wrist", name: "Manșetă reiată", price: 5, description: "Tricot verde cu nervuri." },
  { id: "slim-wrist", kind: "wrist", name: "Brățară sport", price: 4, description: "Bandă îngustă corai, la mâna cu paleta." },

  { id: "headband", kind: "head", name: "Bentiță sport", price: 5, description: "Bentiță elastică verde." },
  { id: "cap", kind: "head", name: "Șapcă de teren", price: 8, description: "Șapcă albastră cu cozoroc curbat.", fit: "hat" },
  { id: "beanie", kind: "head", name: "Căciulă tricotată", price: 8, description: "Căciulă vișinie cu margine întoarsă.", fit: "hat" },
  { id: "bucket", kind: "head", name: "Pălărie de soare", price: 10, description: "Pălărie turcoaz cu bor circular.", fit: "hat" },
  { id: "visor", kind: "head", name: "Vizieră de tenis", price: 8, description: "Cozoroc auriu cu creștetul liber." },
  { id: "stripe-band", kind: "head", name: "Bentiță retro", price: 6, description: "Bentiță albă cu dungă roșie." },
  { id: "panel-cap", kind: "head", name: "Șapcă bicoloră", price: 9, description: "Șapcă verde-salvie cu cozoroc bleumarin.", fit: "hat" },

  { id: "glasses", kind: "eyes", name: "Ochelari sport", price: 6, description: "Ochelari sport cu lentilă turcoaz." },
  { id: "round-glasses", kind: "eyes", name: "Ochelari rotunzi", price: 7, description: "Lentile albastre și rame rotunde." },
  { id: "aviators", kind: "eyes", name: "Ochelari aviator", price: 8, description: "Lentile ambră cu punte metalică." },
  { id: "square-glasses", kind: "eyes", name: "Ochelari dreptunghiulari", price: 7, description: "Rame late, de culoarea prunei." },
  { id: "optic-rectangle", kind: "eyes", name: "Rame de vedere dreptunghiulare", price: 7, description: "Ramă din acetat, cu lentile clare și colțuri ușor rotunjite." },
  { id: "optic-round", kind: "eyes", name: "Rame de vedere rotunde", price: 7, description: "Ramă metalică subțire, cu punte arcuită și lentile clare." },
  { id: "optic-cat", kind: "eyes", name: "Rame de vedere ochi de pisică", price: 8, description: "Ramă din acetat cu colțuri ridicate și lentile transparente." },
  { id: "optic-hex", kind: "eyes", name: "Rame de vedere hexagonale", price: 8, description: "Ramă metalică cu șase laturi și lentile transparente." },
];

export const gearById = new Map(catalog.map(item => [item.id, item]));
