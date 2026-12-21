import type { Game } from "./game.ts";
import { COLORS, drawWorld } from "./render.ts";
import { BOX, isWin, type Result, titleFor, WORLD } from "./rules.ts";

const SIZE = 1080;
const SANS = '"Noto Sans JP Variable", "Noto Sans JP", sans-serif';

// フォントは字の範囲ごとにファイルが分かれているので、画像に使う字が届くのを待ってから描く
async function loadFonts(text: string): Promise<void> {
  await Promise.all([400, 700].map((w) => document.fonts.load(`${w} 40px ${SANS}`, text)));
}

// 箱の中身と結果を 1 枚の正方形の画像にする
export async function makeShareImage(game: Game, r: Result, year: number): Promise<Blob> {
  const title = titleFor(r.total);
  await loadFonts(`${year}年仕事おさめ仕事個合計収まりましたきらず称号${title}0123456789`);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // 箱のまわりだけを左半分に大きく描く
  const top = BOX.rimY - 150;
  const scale = (SIZE - 160) / (WORLD.height - top);
  ctx.save();
  ctx.translate(60 - 30 * scale, 80 - top * scale);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.rect(30, top, WORLD.width - 60, WORLD.height - top);
  ctx.clip();
  drawWorld(ctx, game, { tally: null });
  ctx.restore();

  const x = 680;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLORS.key;
  ctx.fillRect(x, 120, 8, 112);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 40px ${SANS}`;
  ctx.fillText(`${year}年`, x + 32, 166);
  ctx.font = `700 64px ${SANS}`;
  ctx.fillText("仕事おさめ", x + 32, 230);

  const rows: [string, string][] = [
    ["仕", `${r.shi} 個`],
    ["事", `${r.koto} 個`],
  ];
  ctx.font = `400 40px ${SANS}`;
  rows.forEach(([k, v], i) => {
    const y = 360 + i * 80;
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = "left";
    ctx.fillText(k, x, y);
    ctx.textAlign = "right";
    ctx.fillText(v, SIZE - 60, y);
    ctx.fillStyle = COLORS.line;
    ctx.fillRect(x, y + 28, SIZE - 60 - x, 2);
  });

  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = "left";
  ctx.font = `700 40px ${SANS}`;
  ctx.fillText("合計", x, 600);
  ctx.textAlign = "right";
  ctx.font = `700 120px ${SANS}`;
  ctx.fillText(String(r.total), SIZE - 60, 720);

  ctx.textAlign = "left";
  ctx.font = `700 36px ${SANS}`;
  ctx.fillStyle = isWin(r) ? COLORS.key : COLORS.error;
  ctx.fillText(isWin(r) ? "収まりました" : "収まりきらず", x, 820);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `400 28px ${SANS}`;
  ctx.fillText("称号", x, 880);
  ctx.font = `700 36px ${SANS}`;
  ctx.fillText(title, x, 930);

  ctx.font = `400 26px ${SANS}`;
  ctx.fillStyle = COLORS.line;
  ctx.fillText("shigoto-osame.sudame.net", x, SIZE - 80);

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("画像を作れない"))), "image/png");
  });
}
