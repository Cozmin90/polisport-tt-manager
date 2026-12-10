import {defaultColors, dyeById, fabricLuminance, paddleImage, shirtMasks, type ItemColors} from "./beerpongDye";
import { emptyGear, gearById, type ClothingSlot, type Gear } from "./beerpongGear";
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
    { id: "shaved", label: "Ras complet" }, { id: "crop", label: "Breton drept" },
    { id: "coils", label: "Bucle strânse" }, { id: "curtains", label: "Cărare pe mijloc" },
    { id: "low-knot", label: "Coc la ceafă" }, { id: "cornrows", label: "Împletituri la scalp" },
  ],
  female: [
    { id: "original", label: "Coadă de cal" }, { id: "shorttail", label: "Coadă scurtă" },
    { id: "bun", label: "Coc sport" }, { id: "bob", label: "Bob scurt" },
    { id: "straight", label: "Drept până la umeri" }, { id: "wavy", label: "Ondulat până la umeri" },
    { id: "pixie", label: "Pixie" }, { id: "bangs", label: "Bob cu breton" },
    { id: "ringlets", label: "Bucle strânse" }, { id: "braid", label: "Coadă împletită" },
    { id: "twin-buns", label: "Două cocuri" }, { id: "half-up", label: "Păr prins pe jumătate" },
  ],
} as const;

export const beardOptions = [
  { id: "none", label: "Fără barbă" },
  { id: "stubble", label: "Barbă de trei zile" },
  { id: "short", label: "Barbă scurtă" },
  { id: "full", label: "Barbă plină" },
  { id: "goatee", label: "Cioc" },
] as const;
export const moustacheOptions = [
  { id: "none", label: "Fără mustață" },
  { id: "pencil", label: "Subțire" },
  { id: "chevron", label: "Clasică" },
  { id: "handlebar", label: "Răsucită" },
  { id: "horseshoe", label: "Potcoavă" },
] as const;
export type Hairstyle = typeof hairstyleOptions[Avatar][number]["id"];
export type AvatarLook = {
  skin: Skin;
  hair: Hair;
  hairstyle: Hairstyle;
  beard: typeof beardOptions[number]["id"];
  moustache: typeof moustacheOptions[number]["id"];
};
export type AvatarSettings = { selected: Avatar; looks: Record<Avatar, AvatarLook> };
export const defaultLook: AvatarLook = { skin: "original", hair: "original", hairstyle: "original", beard: "none", moustache: "none" };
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
      beard: sex === "male" ? savedOption(beardOptions, saved?.beard, "none") : "none",
      moustache: sex === "male" ? savedOption(moustacheOptions, saved?.moustache, "none") : "none",
    };
  }
  return { selected: settings.selected === "female" ? "female" : "male", looks: { male: readLook("male"), female: readLook("female") } };
}
export function avatarImage(avatar: Avatar, frame = 0) { return `/tombola/full-${avatar}-${frame}.webp`; }
export const originalFrames: Record<Avatar, string[]> = {
  male: Array.from({ length: 6 }, (_, i) => avatarImage("male", i)),
  female: Array.from({ length: 6 }, (_, i) => avatarImage("female", i)),
};
export function lookKey(look: AvatarLook) { return [look.skin, look.hair, look.hairstyle, look.beard, look.moustache].join("/"); }
export function isOriginal(look: AvatarLook) { return lookKey(look) === lookKey(defaultLook); }

type Region = { x: number; y: number; w: number; h: number };
const BODY: Region = { x: 0, y: 0, w: 512, h: 512 };
const HEAD: Region = { x: 144, y: 0, w: 248, h: 168 };
const FACIAL_HAIR: Region = { x: 172, y: 44, w: 144, h: 98 };
const faceX = { male: [206, 192, 204, 194, 170, 170], female: [204, 177, 165, 211, 185, 176] };
export function faceRegion(sex: Avatar, frame = 0): Region {
  return { x: faceX[sex][frame], y: 0, w: sex === "male" ? 132 : 158, h: sex === "male" ? 116 : 140 };
}
export type PortraitPart = "head" | "facial";
export function portraitRegion(sex: Avatar, part: PortraitPart, frame = 0): Region {
  if (part === "head" || sex !== "male") return faceRegion(sex, frame);
  const mouthY = [53, 53, 45, 41, 41, 58];
  return { x: faceX.male[frame] + 15, y: mouthY[frame], w: 80, h: 70 };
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
    if (imageCache.size >= 24) {
      const oldest = imageCache.keys().next().value;
      if (oldest) imageCache.delete(oldest);
    }
    imageCache.set(src, pending);
    const request = pending;
    void request.catch(() => { if (imageCache.get(src) === request) imageCache.delete(src); });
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
type FittingSlot = "body" | "leg" | "shirt" | "top" | "bottom" | "feet" | "socks" | "wrist" | "head" | "eyes";
const fittingRegions: Record<FittingSlot, Region> = {
  body: BODY,
  leg: { x: 60, y: 300, w: 452, h: 205 },
  shirt: { x: 0, y: 36, w: 505, h: 263 }, top: { x: 0, y: 36, w: 505, h: 263 },
  bottom: { x: 60, y: 186, w: 452, h: 310 }, socks: { x: 60, y: 319, w: 452, h: 184 },
  feet: { x: 65, y: 374, w: 447, h: 131 }, wrist: { x: 16, y: 54, w: 324, h: 213 },
  head: { x: 138, y: 0, w: 271, h: 173 }, eyes: { x: 137, y: 0, w: 234, h: 141 },
};

async function loadLayers(sex: Avatar, look: AvatarLook, gear: Gear, wood: string, colors: ItemColors, animated = false) {
  const part = (id: string) => loadImage(`/tombola/catalog/${sex}-${id}.webp`);
  const fitting = (id: string) => loadImage(`/tombola/fitting/${id}.webp`);
  const ownedSlot = (slot: ClothingSlot) => {
    const item = gearById.get(gear[slot] ?? "");
    return item?.kind === slot ? item : undefined;
  };
  const headItem = ownedSlot("head");
  const hat = headItem?.fit === "hat";
  const fittedHair = sex === "female" ? "pixie" : look.hairstyle === "shaved" ? "shaved" : "buzz";
  const hairstyle = hat ? fittedHair : look.hairstyle;
  const fittedHairVisible = sex === "male" ? look.hairstyle !== "shaved" : !["pixie","bob","bangs"].includes(look.hairstyle);
  const readyIndex = hairstyleOptions[sex].findIndex(option => option.id === hairstyle) - 1;
  const beardIndex = sex === "male" ? beardOptions.findIndex(option => option.id === look.beard) - 1 : -1;
  const moustacheIndex = sex === "male" ? moustacheOptions.findIndex(option => option.id === look.moustache) - 1 : -1;
  const tinted = look.skin !== "original" || look.hair !== "original";
  const shirt = ownedSlot("shirt"), jacket = ownedSlot("top"), bottom = ownedSlot("bottom");
  const changeTop = Boolean(shirt || jacket), changeBottom = Boolean(bottom), changeFeet = Boolean(ownedSlot("feet"));
  const parts: {id: string; slot: ClothingSlot; baseTop: boolean; model: string}[] = [];
  function add(slot: ClothingSlot, id = ownedSlot(slot)?.id, baseTop = false, model = id) {
    if (id && model) parts.push({id, slot, baseTop, model});
  }
  add("feet"); add("bottom"); add("socks");
  if (ownedSlot("feet")?.id === "canvas-high") add("feet", "canvas-high-collar", false, "canvas-high");
  if (changeTop && jacket?.fit !== "closed-top") add("shirt", shirt?.id ?? "under-tee", true);
  add("top", jacket?.id, jacket?.fit === "closed-top");
  add("wrist");
  const lining = hat ? "under-" + (headItem.id === "panel-cap" ? "cap" : headItem.id) : undefined;
  if (lining) add("head", lining);
  add("eyes"); add("head");
  async function loadPiece(piece: typeof parts[number]) {
    const color = colors[piece.model];
    const dye = color && color !== "original" ? dyeById.get(color) : undefined;
    const mask = dye && shirtMasks[piece.id];
    const [image, fabric] = await Promise.all([fitting(piece.id), mask ? fitting("cloth-" + mask) : null]);
    return {...piece, image, fabric, dye};
  }
  const [readyHeads, movingHead, beards, moustaches, mask, originalFit, legFit, apparel, paddle] = await Promise.all([
    readyIndex >= 0 ? part("hairstyles-ready-v2") : null,
    readyIndex >= 0 && animated ? part(hairstyle) : null,
    beardIndex >= 0 ? part("beards") : null, moustacheIndex >= 0 ? part("moustaches") : null,
    tinted || ((beardIndex >= 0 || moustacheIndex >= 0 || changeTop) && readyIndex < 0) ? loadImage("/tombola/avatar-mask-atlas-v3.png") : null,
    changeTop || changeBottom ? fitting("fit-body") : null,
    changeBottom || changeFeet || ownedSlot("socks") ? fitting("leg-skin") : null,
    Promise.all(parts.map(loadPiece)),
    wood === "control" ? loadImage(paddleImage(sex, colors.control)) : null,
  ]);
  return { apparel, changeTop, changeBottom, lining, fittedHairVisible, bottomFit: bottom?.fit, originalFit, legFit, paddle,
    readyHeads, readyIndex, movingHead, beards, beardIndex, moustaches, moustacheIndex, mask, tinted };
}
type Layers = Awaited<ReturnType<typeof loadLayers>>;

// Tiles are arranged in three columns. The head atlases store skin and hair coverage below the artwork.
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
function drawFacialHair(ctx: CanvasRenderingContext2D, crop: Region, frame: number, layers: Layers, hair: Hair, mask: CanvasRenderingContext2D) {
  const box = FACIAL_HAIR;
  const overlay = context(box);
  if (layers.beards) drawTile(overlay, layers.beards, box, box, layers.beardIndex * 6 + frame);
  if (layers.moustaches) drawTile(overlay, layers.moustaches, box, box, layers.moustacheIndex * 6 + frame);
  const x = box.x - crop.x;
  const y = box.y - crop.y;
  const coverage = mask.getImageData(x, y, box.w, box.h).data;
  const image = overlay.getImageData(0, 0, box.w, box.h);
  const pixels = image.data;
  const tone = hairOptions.find(option => option.id === hair) ?? hairOptions[0];
  for (let p = 0; p < pixels.length; p += 4) {
    if (!pixels[p + 3]) continue;
    // Keep sideburns and strands falling across the cheek in front of the beard.
    pixels[p + 3] *= 1 - coverage[p + 1] / 255;
    if (tone.id === "original") continue;
    const luminance = .299 * pixels[p] + .587 * pixels[p + 1] + .114 * pixels[p + 2];
    for (let c = 0; c < 3; c++) pixels[p + c] = luminance * tone.mult[c] + tone.add[c];
  }
  overlay.putImageData(image, 0, 0);
  ctx.drawImage(overlay.canvas, x, y);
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
  let maskCtx: CanvasRenderingContext2D | undefined;
  if (layers.tinted || layers.beards || layers.moustaches || layers.changeTop) {
    maskCtx = context(crop);
    if (layers.mask) drawTile(maskCtx, layers.mask, BODY, crop, (sex === "male" ? 0 : 6) + frame);
    if (head) {
      // The first atlas holds all non-original styles at rest. Each motion atlas holds five stroke poses.
      const maskOffset = frame === 0 ? Math.ceil((hairstyleOptions[sex].length - 1) / 3) * 3 : 6;
      drawTile(maskCtx, head, HEAD, crop, maskOffset + headIndex);
    }
    if (layers.tinted) tintBody(ctx, maskCtx.getImageData(0, 0, crop.w, crop.h).data, crop, look);
    if (layers.beards || layers.moustaches) drawFacialHair(ctx, crop, frame, layers, look.hair, maskCtx);
  }
  const tile = (sex === "male" ? 0 : 6) + frame;
  function pixels(image: HTMLImageElement | null, region: Region, index = tile) {
    if (!image) return undefined;
    const c = context(crop);
    drawTile(c, image, region, crop, index);
    return c.getImageData(0, 0, crop.w, crop.h).data;
  }
  const original = pixels(layers.originalFit, BODY);
  const legs = pixels(layers.legFit, fittingRegions.leg);
  const hair = maskCtx?.getImageData(0, 0, crop.w, crop.h).data;
  const legChannel = layers.bottomFit === "short" ? 1 : layers.bottomFit === "cropped" ? 2 : 0;
  if (original) {
    const base = ctx.getImageData(0, 0, crop.w, crop.h);
    for (let p = 0; p < base.data.length; p += 4) {
      const covered = Math.max(layers.changeTop ? original[p] * (1 - (hair?.[p + 1] ?? 0) / 255) : 0,
        layers.changeBottom && legChannel !== 0 ? original[p + 1] : 0);
      base.data[p + 3] *= 1 - covered / 255;
    }
    ctx.putImageData(base, 0, 0);
  }
  const skinTone = skinOptions.find(option => option.id === look.skin) ?? skinOptions[0];
  const hairTone = hairOptions.find(option => option.id === look.hair) ?? hairOptions[0];
  let bottomCoverage: Uint8ClampedArray | undefined;
  for (const piece of layers.apparel) {
    const area = fittingRegions[piece.slot];
    const isTop = piece.slot === "shirt" || piece.slot === "top";
    const lining = piece.id === layers.lining;
    const collar = piece.id === "canvas-high-collar";
    const shoe = piece.slot === "feet" && !collar;
    const band = ["headband", "stripe-band", "visor"].includes(piece.id);
    // Closed hats replace the crown. Open bands follow the visible hair or skin.
    if (!piece.dye && !isTop && !lining && !shoe && !collar && !band && piece.slot !== "bottom" && piece.slot !== "socks") {
      drawTile(ctx, piece.image, area, crop, tile);
      continue;
    }
    const textile = context(crop);
    drawTile(textile, piece.image, area, crop, tile);
    const overlay = textile.getImageData(0, 0, crop.w, crop.h);
    const px = overlay.data;
    const material = piece.baseTop || lining || (shoe && piece.dye) ? pixels(piece.image, area, tile + 12) : undefined;
    const fabric = piece.fabric ? pixels(piece.fabric, area) : undefined;
    const base = lining || shoe || band ? ctx.getImageData(0, 0, crop.w, crop.h) : undefined;
    const reference = fabricLuminance[piece.id] ?? 100;
    const visorFront = faceRegion(sex, frame).x + 61;
    for (let p = 0; p < px.length; p += 4) {
      if (lining && base && material) base.data[p + 3] *= 1 - material[p] / 255;
      if (!px[p + 3]) continue;
      const exposedLeg = (legs?.[p + legChannel] ?? 0) / 255;
      if (piece.slot === "socks" || collar) px[p + 3] *= exposedLeg;
      if (lining && !layers.fittedHairVisible) px[p + 3] = 0;
      if (band && base && (piece.id !== "visor" || (p / 4) % crop.w + crop.x > visorFront)) {
        px[p + 3] *= base.data[p + 3] / 255;
      }
      if (piece.dye) {
        let amount = 1;
        if (fabric) amount = fabric[p] / 255 * (1 - (material?.[p] ?? 0) / 255);
        else if (shoe && material) amount = material[p + 2] / 255;
        else if (piece.slot === "bottom") amount = 1 - exposedLeg;
        const light = .299 * px[p] + .587 * px[p + 1] + .114 * px[p + 2];
        const shade = Math.min(1.65, Math.max(.25, (light + 12) / (reference + 12)));
        for (let c = 0; c < 3; c++) px[p + c] += (piece.dye.rgb[c] * shade - px[p + c]) * amount;
      }
      if (shoe && base) {
        // Retexture the native shoe in place, retaining its original antialiased edge and exact contact with the trouser cuff.
        const mix = Math.min(1, px[p + 3] / Math.max(1, base.data[p + 3]));
        for (let c = 0; c < 3; c++) base.data[p + c] += (px[p + c] - base.data[p + c]) * mix;
        continue;
      }
      if (isTop) {
        px[p + 3] *= 1 - (hair?.[p + 1] ?? 0) / 255;
        if (material && bottomCoverage) px[p + 3] *= 1 - material[p + 1] / 255 * bottomCoverage[p + 3] / 255;
      }
      const skinWeight = piece.slot === "bottom" ? exposedLeg : piece.baseTop ? (material?.[p] ?? 0) / 255 : 0;
      if (look.skin !== "original" && skinWeight > 0) {
        for (let c = 0; c < 3; c++) px[p + c] += skinWeight * (px[p + c] * (skinTone.mult[c] - 1) + skinTone.add[c]);
      }
      if (lining && look.hair !== "original") {
        const luminance = .299 * px[p] + .587 * px[p + 1] + .114 * px[p + 2];
        for (let c = 0; c < 3; c++) px[p + c] = luminance * hairTone.mult[c] + hairTone.add[c];
      }
    }
    if (base && (lining || shoe)) ctx.putImageData(base, 0, 0);
    if (shoe) continue;
    if (piece.slot === "bottom") bottomCoverage = px;
    textile.putImageData(overlay, 0, 0);
    ctx.drawImage(textile.canvas, 0, 0);
  }
  if (layers.paddle) drawTile(ctx, layers.paddle, BODY, crop, frame);
  return ctx.canvas;
}

export async function renderAvatarPreview(sex: Avatar, look: AvatarLook, part: PortraitPart | "body", cancelled: () => boolean, gear: Gear = emptyGear, wood = "classic", colors: ItemColors = defaultColors) {
  const crop = part === "body" ? BODY : portraitRegion(sex, part);
  const [source, layers] = await Promise.all([loadImage(avatarImage(sex)), loadLayers(sex, look, gear, wood, colors)]);
  return cancelled() ? null : composePose(sex, look, 0, source, layers, crop);
}
export async function renderAvatarFrames(sex: Avatar, look: AvatarLook, cancelled: () => boolean = () => false, gear: Gear = emptyGear, wood = "classic", colors: ItemColors = defaultColors): Promise<string[] | null> {
  if (isOriginal(look) && !Object.keys(gear).length && wood !== "control") return originalFrames[sex];
  const [sources, layers] = await Promise.all([Promise.all(originalFrames[sex].map(loadImage)), loadLayers(sex, look, gear, wood, colors, true)]);
  const frames: string[] = [];
  for (let frame = 0; frame < sources.length; frame++) {
    if (cancelled()) return null;
    frames.push(composePose(sex, look, frame, sources[frame], layers, BODY).toDataURL("image/png"));
    await new Promise<void>(resolve => window.setTimeout(resolve, 0));
  }
  return cancelled() ? null : frames;
}
