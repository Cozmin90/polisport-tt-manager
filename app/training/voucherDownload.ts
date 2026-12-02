"use client";

/**
 * CONSISTENT POLISPORT-TT TRAINING VOUCHERS
 *
 * The single design source is /public/training-voucher-classic.svg.
 * It reproduces the classic green/white/gold landscape gift voucher, its
 * decorative frame, laurel leaves, table tennis artwork, scheduling note,
 * original contact information and the underlined "Nume:" field.
 *
 * Only two fields vary between vouchers: serial and handwritten-style holder
 * name (plus the redemption code for gifts that have not yet been claimed).
 * The same renderer is used for past and future manually-issued vouchers.
 *
 * For gift codes, drawing and downloading both happen locally in the user's
 * browser. No image is uploaded to an external service.
 */
export type TrainingVoucherImage = {
  serial: string;
  source: "gift" | "admin";
  recipient: string | null;
  claimed: boolean;
  code: string | null;
  used: boolean;
};

const WIDTH = 1491;
const HEIGHT = 1055;
const TEMPLATE_URL = "/training-voucher-classic.svg";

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
  const label = "Voucher nr. " + serial;
  ctx.save();
  ctx.fillStyle = "#0e3c21";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = 'italic 800 46px Arial, "DejaVu Sans", sans-serif';
  let size = 46;
  while (ctx.measureText(label).width > 348 && size > 31) {
    size -= 1;
    ctx.font = 'italic 800 ' + size + 'px Arial, "DejaVu Sans", sans-serif';
  }
  ctx.fillText(label, 1003, 144, 348);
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
  while (ctx.measureText(name).width > 845 && size > 30) {
    size -= 1;
    ctx.font = 'italic ' + size + 'px ' + family;
  }
  // The baseline follows the handwritten holder on the historical vouchers.
  // Leave the original underline visible under the writing.
  ctx.translate(393, 604);
  ctx.rotate(-0.012);
  ctx.fillText(name, 0, 0, 845);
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
  ctx.roundRect(705, 757, 313, 96, 13);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#0c5936";
  ctx.font = "700 20px Arial, sans-serif";
  ctx.fillText("COD DE REVENDICARE", 721, 785, 285);
  ctx.fillStyle = "#1b3828";
  ctx.font = "700 23px monospace";
  const codeWidth = ctx.measureText(groups).width;
  if (codeWidth > 281) {
    ctx.font = "700 18px monospace";
  }
  ctx.fillText(groups, 721, 824, 285);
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
