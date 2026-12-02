"use client";

/**
 * Downloads a WhatsApp-friendly personalized PNG using data retrieved for
 * the authenticated administrator. The redemption code never leaves the browser.
 */
export type TrainingVoucherImage = {
  serial: string;
  source: "gift" | "admin";
  recipient: string | null;
  claimed: boolean;
  code: string | null;
  used: boolean;
};

const WIDTH = 1800;
const HEIGHT = 1040;

function roundedRect(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  width: number, height: number, radius: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function textFitted(
  ctx: CanvasRenderingContext2D, value: string, x: number, y: number,
  maxWidth: number, size: number, weight = "700", min = 24
) {
  const clean = value.trim();
  let current = size;
  do {
    ctx.font = weight + " " + current + "px Arial, 'DejaVu Sans', sans-serif";
    if (ctx.measureText(clean).width <= maxWidth) break;
    current -= 2;
  } while (current >= min);
  ctx.fillText(clean, x, y, maxWidth);
}

function prepareCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browserul nu a putut pregăti imaginea voucherului.");
  return { canvas, ctx };
}

async function drawBrandLogo(ctx: CanvasRenderingContext2D) {
  // A white plaque ensures the original green PoliSport logo remains legible.
  ctx.fillStyle = "#ffffff";
  roundedRect(ctx, 92, 63, 235, 235, 29);
  ctx.fill();
  ctx.strokeStyle = "#d1e5d6";
  ctx.lineWidth = 2;
  ctx.stroke();
  try {
    const logo = new Image();
    logo.src = "/Logo_POLISPORT_TT_v2.png";
    await logo.decode();
    const scale = Math.min(205 / logo.naturalWidth, 205 / logo.naturalHeight);
    const w = logo.naturalWidth * scale;
    const h = logo.naturalHeight * scale;
    ctx.drawImage(logo, 209.5 - w / 2, 180.5 - h / 2, w, h);
  } catch {
    // Network/image failure must not prevent the voucher from being downloaded.
    ctx.fillStyle = "#196a46";
    ctx.font = "900 45px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("POLISPORT", 209, 166, 209);
    ctx.font = "bold 30px Arial, sans-serif";
    ctx.fillText("TT", 209, 209);
    ctx.textAlign = "left";
  }
}

function decorateTableTennis(ctx: CanvasRenderingContext2D) {
  // Original minimalist bat, ball and court lines; no third-party imagery.
  ctx.save();
  ctx.globalAlpha = .12;
  ctx.strokeStyle = "#1a7b55";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(1510, 575, 218, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1510, 575, 285, Math.PI * .1, Math.PI * 1.8);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(1504, 578);
  ctx.rotate(-.43);
  ctx.fillStyle = "#dba84a";
  roundedRect(ctx, -28, 95, 56, 160, 20);
  ctx.fill();
  const bat = ctx.createLinearGradient(-115, -100, 145, 130);
  bat.addColorStop(0, "#20805a");
  bat.addColorStop(1, "#0b4b37");
  ctx.fillStyle = bat;
  ctx.beginPath();
  ctx.ellipse(0, -23, 126, 158, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f3ca69";
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#fff8d8";
  ctx.beginPath();
  ctx.arc(1289, 421, 43, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d8a950";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.setLineDash([6, 14]);
  ctx.beginPath();
  ctx.moveTo(1320, 453);
  ctx.quadraticCurveTo(1416, 512, 1395, 561);
  ctx.stroke();
  ctx.setLineDash([]);
}

function groupedCode(code: string) {
  return code.trim().replace(/-/g, "").match(/.{1,8}/g)?.join("-") ?? code;
}

function drawVoucher(
  ctx: CanvasRenderingContext2D,
  voucher: TrainingVoucherImage
) {
  const bg = ctx.createLinearGradient(0, 290, WIDTH, HEIGHT);
  bg.addColorStop(0, "#ffffff");
  bg.addColorStop(.65, "#f7fbf5");
  bg.addColorStop(1, "#e5f1e7");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const header = ctx.createLinearGradient(0, 0, WIDTH, 335);
  header.addColorStop(0, "#0e382d");
  header.addColorStop(.6, "#125a3d");
  header.addColorStop(1, "#227a4e");
  ctx.fillStyle = header;
  ctx.fillRect(0, 0, WIDTH, 330);

  ctx.save();
  ctx.globalAlpha = .14;
  ctx.strokeStyle = "#e9ffd7";
  ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(1400, 100, 120 + 65 * i, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "#eab854";
  ctx.fillRect(0, 328, WIDTH, 12);
  ctx.fillStyle = "#fffdf1";
  textFitted(ctx, "POLISPORT", 375, 131, 650, 73, "900");
  textFitted(ctx, "TABLE TENNIS", 376, 207, 625, 48, "700");
  ctx.fillStyle = "#d2eadb";
  textFitted(ctx, "COMUNITATEA UNIVERSITARĂ DE TENIS DE MASĂ", 377, 264, 700, 24, "600");

  ctx.fillStyle = "#f5d17a";
  ctx.textAlign = "right";
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.fillText("VOUCHER NR.", 1698, 118);
  ctx.font = "900 107px Arial, sans-serif";
  ctx.fillText(voucher.serial, 1698, 232, 500);
  ctx.textAlign = "left";

  decorateTableTennis(ctx);
  ctx.fillStyle = "#25754b";
  textFitted(ctx, "VOUCHER POLISPORT-TT", 103, 422, 1220, 39, "800");
  ctx.fillStyle = "#0e3c2c";
  textFitted(ctx, "1 ANTRENAMENT", 99, 536, 1210, 97, "900", 55);
  textFitted(ctx, "GRATUIT", 100, 640, 1050, 93, "900", 60);
  ctx.fillStyle = "#427055";
  textFitted(ctx, "DE TENIS DE MASĂ", 104, 707, 1120, 45, "700");

  const isGiftUnclaimed = voucher.source === "gift" && !voucher.claimed && voucher.code;
  ctx.fillStyle = "#fffbf0";
  roundedRect(ctx, 97, 743, 1605, 176, 24);
  ctx.fill();
  ctx.strokeStyle = "#ddbc76";
  ctx.lineWidth = 3;
  ctx.stroke();

  if (isGiftUnclaimed) {
    ctx.fillStyle = "#8b6422";
    textFitted(ctx, "COD UNIC DE REVENDICARE", 140, 788, 1400, 26, "800");
    ctx.fillStyle = "#143e2c";
    textFitted(ctx, groupedCode(voucher.code!), 140, 861, 1490, 49, "800", 29);
    ctx.fillStyle = "#626a58";
    textFitted(ctx, "Pentru activare: PoliSport-TT → Antrenamente → Voucherele mele", 140, 897, 1470, 22, "500");
  } else {
    ctx.fillStyle = "#8b6422";
    textFitted(ctx, voucher.used ? "VOUCHER UTILIZAT" : voucher.source === "admin" ? "VOUCHER NOMINAL" : "VOUCHER REVENDICAT", 140, 784, 1420, 27, "800");
    ctx.fillStyle = "#133e2d";
    textFitted(ctx, voucher.recipient ?? "Beneficiar PoliSport-TT", 140, 858, 1470, 61, "800", 32);
    ctx.fillStyle = "#626a58";
    textFitted(ctx, voucher.used ? "Acest voucher a fost deja utilizat." : "Atribuit direct în contul beneficiarului. Nu este necesar un cod.", 140, 894, 1430, 22, "500");
  }

  ctx.fillStyle = "#153f30";
  ctx.fillRect(0, 955, WIDTH, 85);
  ctx.fillStyle = "#fffef8";
  textFitted(ctx, "Valabil pentru o singură rezervare, în limita locurilor disponibile.", 106, 1009, 1550, 27, "600");
  ctx.fillStyle = "#d2b369";
  ctx.fillRect(0, 955, WIDTH, 6);
}

/**
 * Use the browser's built-in canvas encoder; no remote rendering service or
 * storage is involved, especially important for unredeemed gift codes.
 */
export async function downloadTrainingVoucher(voucher: TrainingVoucherImage) {
  if (voucher.source === "gift" && !voucher.claimed && !voucher.code) {
    throw new Error("Codul unic de revendicare nu este disponibil. Reîncarcă pagina.");
  }
  const { canvas, ctx } = prepareCanvas();
  drawVoucher(ctx, voucher);
  await drawBrandLogo(ctx);

  const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("Nu am putut crea imaginea PNG. Încearcă din nou.");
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
