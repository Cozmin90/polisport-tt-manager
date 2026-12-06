"use client";

/**
 * CONSISTENT POLISPORT-TT TRAINING VOUCHERS
 *
 * The single design source is the original user-approved raster artwork at
 * /public/training-voucher-original.webp. No logo, frame, text or artwork is
 * reconstructed. The original sample name, digits and test mark were removed
 * locally; the fixed artwork remains pixel-identical outside those regions.
 * Only the serial digits and handwritten holder are painted for named vouchers.
 * Unclaimed gifts additionally require their existing redemption code.
 * The same renderer is used for past and future manually-issued and BeerPong vouchers.
 *
 * For gift codes, drawing and downloading both happen locally in the user's
 * browser. No image is uploaded to an external service.
 */
export type TrainingVoucherImage = {
  serial: string;
  source: "gift" | "admin" | "beerpong";
  recipient: string | null;
  claimed: boolean;
  code: string | null;
  used: boolean;
};

const WIDTH = 1491;
const HEIGHT = 1055;
const TEMPLATE_URL = "/training-voucher-original.webp";

async function loadTemplate(): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = TEMPLATE_URL;
  try {
    await img.decode();
  } catch {
    throw new Error("Șablonul clasic PoliSport nu a putut fi încărcat. Reîncarcă pagina și încearcă din nou.");
  }
  return img;
}

function drawVoucherNumber(ctx: CanvasRenderingContext2D, serial: string) {
  // "Voucher nr." is already printed on the original artwork.
  const digits = /^\d+$/.test(serial) ? serial.padStart(3, "0") : serial;
  ctx.save();
  ctx.fillStyle = "#12351d";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  let size = 46;
  const family = 'Arial, "DejaVu Sans", sans-serif';
  ctx.font = 'italic 800 ' + size + 'px ' + family;
  while (ctx.measureText(digits).width > 88 && size > 20) {
    size -= 1;
    ctx.font = 'italic 800 ' + size + 'px ' + family;
  }
  ctx.fillText(digits, 1366, 147, 88);
  ctx.restore();
}

function drawHandwrittenHolder(ctx: CanvasRenderingContext2D, recipient: string | null) {
  const name = recipient?.trim();
  if (!name) return;

  ctx.save();
  ctx.fillStyle = "#173b2d";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  // A native handwriting face is preferable to a web font dependency:
  // Segoe Script is available on the usual Windows PCs; other platforms
  // fall back to their own handwriting/cursive system fonts.
  const family = '"Segoe Script", "Lucida Handwriting", "Brush Script MT", "Apple Chancery", cursive';
  let size = 52;
  ctx.font = 'italic ' + size + 'px ' + family;
  while (ctx.measureText(name).width > 840 && size > 30) {
    size -= 1;
    ctx.font = 'italic ' + size + 'px ' + family;
  }
  // The baseline follows the handwritten holder on the historical vouchers.
  // Leave the original underline visible under the writing.
  ctx.translate(405, 610);
  ctx.rotate(-0.012);
  ctx.fillText(name, 0, 0, 840);
  ctx.restore();
}

function drawGiftRedemptionCode(ctx: CanvasRenderingContext2D, code: string) {
  // The classic template has open space to the right of the contact block.
  // Only unclaimed gift vouchers need this small addition; named vouchers
  // (e.g. 006 and 007) stay visually identical to the already issued model.
  const compact = code.trim().replace(/-/g, "");
  const groups = compact.match(/.{1,8}/g)?.join("-") ?? compact;

  ctx.save();
  ctx.fillStyle = "#fffbf0";
  ctx.strokeStyle = "#a8873e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(800, 758, 242, 81, 11);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#0c5936";
  ctx.font = "700 20px Arial, sans-serif";
  ctx.fillText("COD DE REVENDICARE", 812, 783, 218);
  ctx.fillStyle = "#1b3828";
  ctx.font = "700 23px monospace";
  const codeWidth = ctx.measureText(groups).width;
  if (codeWidth > 218) {
    ctx.font = "700 18px monospace";
  }
  ctx.fillText(groups, 812, 815, 218);
  ctx.restore();
}

export async function downloadTrainingVoucher(voucher: TrainingVoucherImage): Promise<void> {
  if (voucher.source === "gift" && !voucher.claimed && !voucher.code) {
    throw new Error("Codul unic de revendicare nu este disponibil. Reîncarcă pagina.");
  }

  const template = await loadTemplate();
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browserul nu a putut pregăti imaginea voucherului.");

  // The classic template remains untouched; variable details are overlays.
  ctx.drawImage(template, 0, 0, WIDTH, HEIGHT);
  drawVoucherNumber(ctx, voucher.serial);
  drawHandwrittenHolder(ctx, voucher.recipient);
  if (voucher.source === "gift" && !voucher.claimed && voucher.code) {
    drawGiftRedemptionCode(ctx, voucher.code);
  }

  const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("Nu am putut genera imaginea PNG. Încearcă din nou.");

  const url = URL.createObjectURL(png);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = "PoliSport-TT-Voucher-" + voucher.serial.replace(/[^a-zA-Z0-9_-]/g, "-") + ".png";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
