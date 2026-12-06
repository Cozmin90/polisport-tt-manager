import { play, serialLabel } from "../../lib/beerPong";
import { downloadTrainingVoucher } from "../training/voucherDownload";

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
function voucherCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = 1491;
  canvas.height = 1055;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browserul nu a putut pregăti imaginea voucherului.");
  return { canvas, ctx };
}
export async function prepareTemplate(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const { canvas, ctx } = voucherCanvas();
    ctx.drawImage(await loadImage(url), 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", .85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function downloadVoucher(id: string) {
  const prize = await play<{ number: number; image: string | null; name: string }>("voucher", { id });
  const { canvas, ctx } = voucherCanvas();
  if (prize.image) {
    ctx.drawImage(await loadImage(prize.image), 0, 0, canvas.width, canvas.height);
  } else {
    await downloadTrainingVoucher({
      serial: serialLabel(prize.number), source: "beerpong", recipient: prize.name,
      claimed: true, code: null, used: false
    });
    return;
  }
  ctx.fillStyle = "#143e2a";
  ctx.font = 'italic 55px "Segoe Script", "Brush Script MT", cursive';
  ctx.fillText(prize.name, 400, prize.number === 3 ? 622 : 610, 890);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Descarcă din nou voucherul.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PoliSport-BeerPong-" + id.slice(0, 8) + "-" + serialLabel(prize.number) + ".png";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
