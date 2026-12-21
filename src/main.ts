import { Game, type Piece, STEP_MS } from "./game.ts";
import { GLYPH_FONT_FAMILY } from "./glyph-draw.js";
import { COLORS, drawWorld, fitTransform } from "./render.ts";
import {
  blueskyIntentUrl,
  isWin,
  osameYear,
  type Result,
  reasonText,
  SITE_URL,
  shareText,
  titleFor,
  WORLD,
  xIntentUrl,
} from "./rules.ts";
import { makeShareImage } from "./share-image.ts";
import "@digital-go-jp/design-tokens/dist/tokens.css";
import "@fontsource-variable/noto-sans-jp";
import "./style.css";

function $<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} がない`);
  return el as T;
}

const canvas = $<HTMLCanvasElement>("stage");
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
const countEl = $("count");
const nextEl = $("next");
const titleScreen = $("title-screen");
const resultScreen = $("result-screen");

let game = new Game();
let started = false;
// 終わったあとの集計の進み具合
let tally: { order: Piece[]; counted: Set<Piece>; missed: Set<Piece>; startedAt: number; doneAt: number } | null = null;
const TALLY_STEP_MS = 70;
const TALLY_MAX_MS = 1800;
const RESULT_DELAY_MS = 700;
const keys = new Set<string>();

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
}

function view() {
  const rect = canvas.getBoundingClientRect();
  return { rect, ...fitTransform(rect.width, rect.height) };
}

function render(): void {
  const dpr = window.devicePixelRatio || 1;
  const { scale, ox, oy } = view();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WORLD.width, WORLD.height);
  ctx.clip();
  drawWorld(ctx, game, { tally });
  ctx.restore();
}

function updateHud(): void {
  countEl.textContent = String(tally ? tally.counted.size : game.inBox().length);
  nextEl.textContent = game.next.char;
  nextEl.style.fontSize = `${Math.round(24 * game.next.size)}px`;
  nextEl.setAttribute("aria-label", `${game.next.char}、大きさ ${game.next.size} 倍`);
}

const MOVE_PER_FRAME = 4;

function handleKeys(): void {
  if (keys.has("ArrowLeft") || keys.has("a")) game.moveBy(-MOVE_PER_FRAME);
  if (keys.has("ArrowRight") || keys.has("d")) game.moveBy(MOVE_PER_FRAME);
}

let last = performance.now();
let acc = 0;
function loop(now: number): void {
  acc += Math.min(now - last, 100);
  last = now;
  while (acc >= STEP_MS) {
    if (started) {
      handleKeys();
      game.step();
      if (game.phase === "over" && !tally) tally = beginTally(now);
    }
    if (tally && game.result) advanceTally(tally, now, game.result);
    acc -= STEP_MS;
  }
  updateHud();
  render();
  requestAnimationFrame(loop);
}

// 箱の中の字を下から順に数える。数が多くても長く待たせないよう、1 個あたりの間隔を縮める
function beginTally(now: number) {
  const inBox = game.inBox();
  const order = [...inBox].sort((a, b) => b.body.position.y - a.body.position.y);
  const step = Math.min(TALLY_STEP_MS, TALLY_MAX_MS / Math.max(1, order.length));
  return {
    order,
    counted: new Set<Piece>(),
    missed: new Set(game.pieces.filter((p) => !inBox.includes(p))),
    startedAt: now + 400,
    doneAt: now + 400 + step * order.length,
  };
}

function advanceTally(t: NonNullable<typeof tally>, now: number, result: Result): void {
  const span = t.doneAt - t.startedAt;
  const n = span <= 0 ? t.order.length : Math.floor(((now - t.startedAt) / span) * t.order.length);
  for (let i = t.counted.size; i < Math.min(n, t.order.length); i++) t.counted.add(t.order[i]);
  if (now - t.doneAt > RESULT_DELAY_MS && resultScreen.hidden) showResult(result);
}

function start(): void {
  game = new Game();
  tally = null;
  started = true;
  titleScreen.hidden = true;
  resultScreen.hidden = true;
}

let shareFile: File | null = null;

function showResult(r: Result): void {
  const win = isWin(r);
  $("result-badge").textContent = win ? "完了" : "未完了";
  $("result-head").textContent = win ? "仕事おさめ、完了" : "収まりきりませんでした";
  $("result-reason").textContent = reasonText(r.reason);
  $("result-shi").textContent = String(r.shi);
  $("result-koto").textContent = String(r.koto);
  $("result-total").textContent = String(r.total);
  $("result-title").textContent = titleFor(r.total);
  $("result-screen").querySelector(".result")?.classList.toggle("lost", !win);
  resultScreen.hidden = false;

  shareFile = null;
  const fileButton = $<HTMLButtonElement>("share-file");
  fileButton.hidden = true;
  makeShareImage(game, r, osameYear(new Date())).then((blob) => {
    shareFile = new File([blob], "shigoto-osame.png", { type: "image/png" });
    fileButton.hidden = !navigator.canShare?.({ files: [shareFile] });
  });
}

// 入力

window.addEventListener("keydown", (e) => {
  if (!started || game.phase === "over") return;
  keys.add(e.key);
  if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault();
  // 押し続けたときの繰り返しで、次の字まで回したり落としたりしない
  if (e.repeat) return;
  if (e.key === "ArrowUp" || e.key === "x") game.rotate(1);
  if (e.key === "z") game.rotate(-1);
  if (e.key === " " || e.key === "ArrowDown") game.drop();
});
window.addEventListener("keyup", (e) => keys.delete(e.key));
window.addEventListener("blur", () => keys.clear());

// 画面をなぞると、なぞった分だけ吊り元が動く
// 最初に触れた 1 本の指だけを追う。2 本目の指では動かさない
let drag: { id: number; x: number } | null = null;
canvas.addEventListener("pointerdown", (e) => {
  if (drag) return;
  drag = { id: e.pointerId, x: e.clientX };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId || !started) return;
  const { scale } = view();
  game.moveBy((e.clientX - drag.x) / scale);
  drag.x = e.clientX;
});
const endDrag = (e: PointerEvent) => {
  if (drag?.id === e.pointerId) drag = null;
};
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

$("rotate-left").addEventListener("click", () => game.rotate(-1));
$("rotate-right").addEventListener("click", () => game.rotate(1));
$("drop").addEventListener("click", () => game.drop());
$("start").addEventListener("click", start);
$("retry").addEventListener("click", start);

$("share-x").addEventListener("click", () => {
  if (game.result) window.open(xIntentUrl(game.result), "_blank", "noopener");
});
$("share-bsky").addEventListener("click", () => {
  if (game.result) window.open(blueskyIntentUrl(game.result), "_blank", "noopener");
});
$("share-file").addEventListener("click", async () => {
  if (!game.result || !shareFile) return;
  try {
    await navigator.share({ files: [shareFile], text: `${shareText(game.result)}\n${SITE_URL}` });
  } catch {
    // 共有シートを閉じただけなら何もしない
  }
});
$("save-image").addEventListener("click", () => {
  if (!shareFile) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(shareFile);
  a.download = shareFile.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$("year").textContent = String(osameYear(new Date()));

// 字形を描くフォントが届くまでは始めない。届かなくても代わりのフォントで遊べるようにする
const startButton = $<HTMLButtonElement>("start");
Promise.race([
  document.fonts.load(`500 100px ${GLYPH_FONT_FAMILY}`, "仕事"),
  new Promise((r) => setTimeout(r, 5000)),
]).finally(() => {
  startButton.disabled = false;
  startButton.textContent = "はじめる";
});
window.addEventListener("resize", resize);
resize();
requestAnimationFrame(loop);

if (import.meta.env.DEV) {
  (window as unknown as { __game: () => Game }).__game = () => game;
}
