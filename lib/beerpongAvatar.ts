// Independent, cosmetic-only avatar customisation. No gameplay parameters change.
export type Avatar="male"|"female";
export const skinOptions=[
 {id:"original",label:"Natural",color:"#e5b391",mult:[1,1,1],add:[0,0,0]},
 {id:"fair",label:"Deschis",color:"#f5d4bd",mult:[1.02,1.055,1.09],add:[12,13,14]},
 {id:"warm",label:"Măsliniu",color:"#c8a07b",mult:[.89,.92,.86],add:[0,1,0]},
 {id:"tan",label:"Arămiu",color:"#b77e55",mult:[.81,.75,.66],add:[0,0,0]},
 {id:"brown",label:"Brun",color:"#885937",mult:[.66,.61,.55],add:[0,0,0]},
 {id:"deep",label:"Închis",color:"#623e2d",mult:[.52,.47,.44],add:[0,0,0]},
] as const;
export const hairOptions=[
 {id:"original",label:"Natural",color:"#59402f",mult:[1,1,1],add:[0,0,0]},
 {id:"black",label:"Negru",color:"#252323",mult:[.43,.44,.47],add:[3,3,4]},
 {id:"chestnut",label:"Șaten",color:"#805334",mult:[1.05,.81,.56],add:[17,8,2]},
 {id:"blond",label:"Blond",color:"#c9ad6a",mult:[.70,.66,.53],add:[85,63,30]},
 {id:"copper",label:"Roșcat",color:"#aa5936",mult:[.93,.62,.40],add:[48,15,4]},
 {id:"grey",label:"Cărunt",color:"#a6a4a2",mult:[.90,.90,.93],add:[46,46,46]},
] as const;
export type Skin=typeof skinOptions[number]["id"];
export type Hair=typeof hairOptions[number]["id"];

export const hairstyleOptions = {
  male: [
    { id: "original", label: "Original" }, { id: "short", label: "Scurt clasic" },
    { id: "undercut", label: "Undercut" }, { id: "buzz", label: "Buzz cut" },
    { id: "messy", label: "Ondulat lejer" }, { id: "swept", label: "Pieptănat pe spate" },
  ],
  female: [
    { id: "original", label: "Coadă de cal" }, { id: "shorttail", label: "Coadă scurtă" },
    { id: "bun", label: "Coc sport" }, { id: "bob", label: "Bob scurt" },
    { id: "straight", label: "Drept până la umeri" }, { id: "wavy", label: "Ondulat până la umeri" },
  ],
} as const;

export const topOptions = [
  { id: "original", label: "Ținuta inițială" },
  { id: "vest-burgundy", label: "Vestă vișinie" },
  { id: "vest-forest", label: "Vestă verde" },
] as const;
export const shoeOptions = [
  { id: "original", label: "Albi", color: "#e7e5dd", dye: [1, 1, 1] },
  { id: "navy", label: "Bleumarin", color: "#394d69", dye: [.33, .43, .58] },
  { id: "graphite", label: "Grafit", color: "#51565b", dye: [.39, .41, .43] },
] as const;
export type Hairstyle = typeof hairstyleOptions[Avatar][number]["id"];
export type AvatarLook = {
  skin: Skin;
  hair: Hair;
  hairstyle: Hairstyle;
  top: typeof topOptions[number]["id"];
  shoes: typeof shoeOptions[number]["id"];
};
export type AvatarSettings = { selected: Avatar; looks: Record<Avatar, AvatarLook> };
export const defaultLook: AvatarLook = { skin: "original", hair: "original", hairstyle: "original", top: "original", shoes: "original" };
export const defaultAvatarSettings: AvatarSettings = {
  selected: "male", looks: { male: { ...defaultLook }, female: { ...defaultLook } },
};

function savedOption<Id extends string>(options: readonly {id: Id}[], value: unknown, fallback: Id): Id {
  return options.find(option => option.id === value)?.id ?? fallback;
}
export function normalizeAvatarSettings(raw: unknown): AvatarSettings {
  const settings = raw && typeof raw === "object" ? raw as Partial<AvatarSettings> : {};
  function readLook(sex: Avatar): AvatarLook {
    const saved = settings.looks?.[sex];
    return {
      skin: savedOption(skinOptions, saved?.skin, "original"),
      hair: savedOption(hairOptions, saved?.hair, "original"),
      hairstyle: savedOption<Hairstyle>(hairstyleOptions[sex], saved?.hairstyle, "original"),
      top: savedOption(topOptions, saved?.top, "original"),
      shoes: savedOption(shoeOptions, saved?.shoes, "original"),
    };
  }
  return { selected: settings.selected === "female" ? "female" : "male", looks: { male: readLook("male"), female: readLook("female") } };
}
export function avatarImage(avatar: Avatar, frame = 0) { return `/tombola/full-${avatar}-${frame}.webp`; }
export const originalFrames: Record<Avatar, string[]> = {
  male: Array.from({ length: 6 }, (_, i) => avatarImage("male", i)),
  female: Array.from({ length: 6 }, (_, i) => avatarImage("female", i)),
};
export function lookKey(look: AvatarLook) { return [look.skin, look.hair, look.hairstyle, look.top, look.shoes].join("/"); }
export function isOriginal(look: AvatarLook) { return lookKey(look) === lookKey(defaultLook); }

type Region = { x: number; y: number; w: number; h: number };
const BODY: Region = { x: 0, y: 0, w: 512, h: 512 };
const HEAD: Region = { x: 144, y: 0, w: 248, h: 168 };
const VEST: Region = { x: 144, y: 60, w: 280, h: 228 };
const SHOES: Region = { x: 0, y: 397, w: 512, h: 115 };
const faceX = { male: [206, 192, 204, 194, 170, 170], female: [204, 177, 165, 211, 185, 176] };
export function faceRegion(sex: Avatar, frame = 0): Region {
  return { x: faceX[sex][frame], y: 0, w: sex === "male" ? 132 : 158, h: sex === "male" ? 116 : 140 };
}
export function topRegion(sex: Avatar): Region {
  return sex === "male" ? { x: 210, y: 74, w: 227, h: 215 } : { x: 191, y: 77, w: 212, h: 195 };
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();
function loadImage(src: string) {
  let pending = imageCache.get(src);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Imaginea avatarului nu s-a încărcat."));
      image.src = src;
    });
    imageCache.set(src, pending);
    void pending.catch(() => imageCache.delete(src));
  }
  return pending;
}
function context(region: Region) {
  const canvas = document.createElement("canvas");
  canvas.width = region.w;
  canvas.height = region.h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Editorul grafic nu este disponibil în acest browser.");
  return ctx;
}
function overlaps(a: Region, b: Region) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
async function loadLayers(sex: Avatar, look: AvatarLook, crop: Region, animated = false) {
  const catalog = (item: string) => loadImage(`/tombola/catalog/${sex}-${item}.webp`);
  const customHead = look.hairstyle !== "original" && overlaps(crop, HEAD);
  const [readyHeads, movingHead, vest, shoes, mask] = await Promise.all([
    customHead ? catalog("hairstyles-ready") : null,
    customHead && animated ? catalog(look.hairstyle) : null,
    look.top !== "original" && overlaps(crop, VEST) ? catalog(look.top) : null,
    look.shoes !== "original" && overlaps(crop, SHOES) ? catalog("shoes") : null,
    look.skin !== "original" || look.hair !== "original" ? loadImage("/tombola/avatar-mask-atlas-v3.png") : null,
  ]);
  const readyIndex = hairstyleOptions[sex].findIndex(option => option.id === look.hairstyle) - 1;
  return { readyHeads, readyIndex, movingHead, vest, shoes, mask };
}
type Layers = Awaited<ReturnType<typeof loadLayers>>;

// Three columns hold the six poses. The lower two rows of each head atlas carry
// its skin (red) and hair (green) coverage, registered to the artwork above.
function drawTile(ctx: CanvasRenderingContext2D, image: HTMLImageElement, box: Region, crop: Region, pose: number) {
  const { w, h } = box;
  ctx.drawImage(image, (pose % 3) * w, Math.floor(pose / 3) * h, w, h, box.x - crop.x, box.y - crop.y, w, h);
}
function tintBody(ctx: CanvasRenderingContext2D, coverage: Uint8ClampedArray, crop: Region, look: AvatarLook) {
  const skin = skinOptions.find(option => option.id === look.skin) ?? skinOptions[0];
  const hair = hairOptions.find(option => option.id === look.hair) ?? hairOptions[0];
  const image = ctx.getImageData(0, 0, crop.w, crop.h);
  const pixels = image.data;
  for (let p = 0; p < pixels.length; p += 4) {
    if (!pixels[p + 3]) continue;
    const skinWeight = skin.id === "original" ? 0 : coverage[p] / 255;
    const hairWeight = hair.id === "original" ? 0 : coverage[p + 1] / 255;
    if (!skinWeight && !hairWeight) continue;
    const luminance = .299 * pixels[p] + .587 * pixels[p + 1] + .114 * pixels[p + 2];
    for (let c = 0; c < 3; c++) {
      const value = pixels[p + c];
      const skinTone = Math.min(255, value * skin.mult[c] + skin.add[c]);
      const hairTone = Math.min(255, luminance * hair.mult[c] + hair.add[c]);
      const toned = value + (skinTone - value) * skinWeight;
      pixels[p + c] = toned + (hairTone - toned) * hairWeight;
    }
  }
  ctx.putImageData(image, 0, 0);
}
function tintShoes(ctx: CanvasRenderingContext2D, crop: Region, mask: HTMLImageElement, frame: number, look: AvatarLook) {
  const shoe = shoeOptions.find(option => option.id === look.shoes);
  if (!shoe || shoe.id === "original") return;
  const area = { ...SHOES, y: SHOES.y - crop.y, x: SHOES.x - crop.x };
  const maskCtx = context(SHOES);
  drawTile(maskCtx, mask, SHOES, SHOES, frame);
  const weights = maskCtx.getImageData(0, 0, SHOES.w, SHOES.h).data;
  const image = ctx.getImageData(area.x, area.y, area.w, area.h);
  for (let p = 0; p < weights.length; p += 4) {
    if (!weights[p]) continue;
    const light = (image.data[p] + image.data[p + 1] + image.data[p + 2]) / 3;
    for (let c = 0; c < 3; c++) {
      image.data[p + c] += (light * shoe.dye[c] - image.data[p + c]) * weights[p] / 255;
    }
  }
  ctx.putImageData(image, area.x, area.y);
}

function composePose(sex: Avatar, look: AvatarLook, frame: number, source: HTMLImageElement, layers: Layers, crop: Region) {
  const ctx = context(crop);
  ctx.drawImage(source, -crop.x, -crop.y);
  // The catalog and the standing player read the same tile. Only a selected style loads its stroke poses.
  const head = frame === 0 ? layers.readyHeads : layers.movingHead;
  const headIndex = frame === 0 ? layers.readyIndex : frame - 1;
  if (head) {
    ctx.clearRect(HEAD.x - crop.x, HEAD.y - crop.y, HEAD.w, HEAD.h);
    drawTile(ctx, head, HEAD, crop, headIndex);
  }
  let coverage: Uint8ClampedArray | undefined;
  if (layers.mask || (head && layers.vest)) {
    const maskCtx = context(crop);
    if (layers.mask) drawTile(maskCtx, layers.mask, BODY, crop, (sex === "male" ? 0 : 6) + frame);
    if (head) drawTile(maskCtx, head, HEAD, crop, 6 + headIndex);
    coverage = maskCtx.getImageData(0, 0, crop.w, crop.h).data;
    if (layers.mask) tintBody(ctx, coverage, crop, look);
  }
  if (layers.vest) {
    if (head && coverage) {
      // Loose hair falls in front of the garment, including when it crosses a shoulder.
      const cloth = context(crop);
      drawTile(cloth, layers.vest, VEST, crop, frame);
      const image = cloth.getImageData(0, 0, crop.w, crop.h);
      for (let p = 3; p < image.data.length; p += 4) image.data[p] *= 1 - coverage[p - 2] / 255;
      cloth.putImageData(image, 0, 0);
      ctx.drawImage(cloth.canvas, 0, 0);
    } else {
      drawTile(ctx, layers.vest, VEST, crop, frame);
    }
  }
  if (layers.shoes) tintShoes(ctx, crop, layers.shoes, frame, look);
  return ctx.canvas;
}

export async function renderAvatarPreview(sex: Avatar, look: AvatarLook, part: "head" | "top", cancelled: () => boolean) {
  const crop = part === "head" ? faceRegion(sex) : topRegion(sex);
  const [source, layers] = await Promise.all([loadImage(avatarImage(sex)), loadLayers(sex, look, crop)]);
  return cancelled() ? null : composePose(sex, look, 0, source, layers, crop);
}
export async function renderAvatarFrames(sex: Avatar, look: AvatarLook, cancelled: () => boolean = () => false): Promise<string[] | null> {
  if (isOriginal(look)) return originalFrames[sex];
  const [sources, layers] = await Promise.all([Promise.all(originalFrames[sex].map(loadImage)), loadLayers(sex, look, BODY, true)]);
  const frames: string[] = [];
  for (let frame = 0; frame < sources.length; frame++) {
    if (cancelled()) return null;
    frames.push(composePose(sex, look, frame, sources[frame], layers, BODY).toDataURL("image/png"));
    await new Promise<void>(resolve => window.setTimeout(resolve, 0));
  }
  return cancelled() ? null : frames;
}
