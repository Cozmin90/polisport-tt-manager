export const dyeOptions = [
  {id: "original", name: "Original", rgb: [226,220,207]},
  {id: "ocean", name: "Albastru", rgb: [55,121,186]},
  {id: "berry", name: "Vișiniu", rgb: [165,57,85]},
  {id: "pine", name: "Verde", rgb: [61,130,97]},
  {id: "amber", name: "Ocru", rgb: [207,149,57]},
  {id: "graphite", name: "Grafit", rgb: [82,88,99]},
] as const;
export type Dye = typeof dyeOptions[number]["id"];
export type ItemColors = Partial<Record<string,Dye>>;
export const defaultColors: ItemColors = {};
export const dyeById = new Map<Dye,typeof dyeOptions[number]>(dyeOptions.map(dye => [dye.id,dye]));

export function paddleImage(sex: "male" | "female", color: Dye = "original") {
  return color === "original" || !dyeById.has(color)
    ? `/tombola/gear/${sex}-control.webp`
    : `/tombola/fitting/${sex}-control-${color}.webp`;
}

// Only the fabric of a photographed torso is dyeable. The same cut can have multiple printed designs.
export const shirtMasks: Record<string,string> = {
  jersey:"tee", "striped-tee":"tee", "raglan-tee":"tee", "chevron-jersey":"tee",
  "club-polo":"polo", "training-tank":"singlet", "court-hoodie":"hoodie",
  "varsity-bomber":"bomber", warmup:"old-warmup", "panel-windbreaker":"old-warmup",
};


// Median material luminance in the reference photographs, for consistent lighting across poses.
export const fabricLuminance: Record<string,number> = {
  "court-shoes": 125, "running-mesh": 86, "canvas-high": 88, "gum-court": 58,
  "knit-runner": 91, "canvas-low": 165, "club-socks": 182, "ankle-socks": 180,
  "ribbed-crew": 77, "high-court": 47, "checker-socks": 139, "block-socks": 99,
  "track-pants": 62, "joggers": 75, "court-cargo": 101, "cropped-training": 62,
  "match-shorts": 66, "split-shorts": 77, "jersey": 44, "club-polo": 59,
  "training-tank": 63, "striped-tee": 128, "raglan-tee": 154, "chevron-jersey": 61,
  "warmup": 51, "vest": 42, "court-hoodie": 99, "varsity-bomber": 42,
  "panel-windbreaker": 68, "quilt-vest": 73, "wristband": 79, "double-wrist": 72,
  "rib-wrist": 89, "slim-wrist": 123, "headband": 65, "cap": 50,
  "beanie": 36, "bucket": 88, "visor": 145, "stripe-band": 169,
  "panel-cap": 114, "glasses": 71, "round-glasses": 31, "aviators": 95,
  "square-glasses": 30, "optic-rectangle": 36, "optic-round": 106, "optic-cat": 84,
  "optic-hex": 110, "canvas-high-collar": 88,
};
