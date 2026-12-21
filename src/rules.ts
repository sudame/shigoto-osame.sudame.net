import type { GlyphChar } from "./glyphs.ts";

// 座標はすべてこの論理座標で持ち、描くときに画面へ拡大する
export const WORLD = { width: 400, height: 720 } as const;

// 箱の内側。rimY より上にはみ出したまま止まると終わり
export const BOX = { left: 65, right: 335, rimY: 330, floorY: 660, wall: 14 } as const;

export const DROPPER = { y: 120, minX: 30, maxX: 370 } as const;

// 1 升の大きさ。字は 10 升四方なので 54px になる
export const UNIT = 5.4;

// これより下まで落ちた字は、箱からこぼれたとみなす
export const SPILL_Y = WORLD.height + 60;

// 境目でちょうど止まった字を、はみ出しにしないための遊び
const TOLERANCE = 1.5;

// 勝ちとする収めた字の数
export const WIN_COUNT = 30;

export interface Bounds {
  min: { x: number; y: number };
  max: { x: number; y: number };
}

export function isInBox(b: Bounds): boolean {
  return (
    b.min.x >= BOX.left - TOLERANCE &&
    b.max.x <= BOX.right + TOLERANCE &&
    b.min.y >= BOX.rimY - TOLERANCE &&
    b.max.y <= BOX.floorY + TOLERANCE
  );
}

export function isOverRim(b: Bounds): boolean {
  return b.min.y < BOX.rimY - TOLERANCE;
}

export type EndReason = "spilled" | "overflowed";

export interface Result {
  shi: number;
  koto: number;
  total: number;
  reason: EndReason;
}

export function tally(chars: readonly GlyphChar[], reason: EndReason): Result {
  const shi = chars.filter((c) => c === "仕").length;
  const koto = chars.length - shi;
  return { shi, koto, total: chars.length, reason };
}

export function isWin(r: Result): boolean {
  return r.total >= WIN_COUNT;
}

const TITLES: readonly { min: number; title: string }[] = [
  { min: 40, title: "伝説の仕事おさめ人" },
  { min: 35, title: "完全に仕事おさめ" },
  { min: WIN_COUNT, title: "仕事おさめの達人" },
  { min: 20, title: "定時で帰れる人" },
  { min: 10, title: "仕事おさめ見習い" },
  { min: 0, title: "まだ年は越せない" },
];

export function titleFor(total: number): string {
  for (const t of TITLES) {
    if (total >= t.min) return t.title;
  }
  return TITLES[TITLES.length - 1].title;
}

export function reasonText(reason: EndReason): string {
  return reason === "spilled" ? "字が箱からこぼれました" : "字が箱の縁より上で止まりました";
}

// 年明けすぐに遊んだときは、前の年の仕事おさめとして扱う
const NEW_YEAR_GRACE_DAYS = 7;

export function osameYear(now: Date): number {
  const y = now.getFullYear();
  return now.getMonth() === 0 && now.getDate() <= NEW_YEAR_GRACE_DAYS ? y - 1 : y;
}

export const SITE_URL = "https://shigoto-osame.sudame.net/";
export const HASHTAG = "仕事おさめゲーム";

export function shareText(r: Result): string {
  const head = isWin(r) ? "仕事、収めました。" : "仕事、収まりきらず。";
  return [
    head,
    `「仕」${r.shi}個と「事」${r.koto}個、あわせて${r.total}個を箱に収めた。`,
    `称号: ${titleFor(r.total)}`,
    `#${HASHTAG}`,
  ].join("\n");
}

export function xIntentUrl(r: Result): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(shareText(r))}&url=${encodeURIComponent(SITE_URL)}`;
}

export function blueskyIntentUrl(r: Result): string {
  return `https://bsky.app/intent/compose?text=${encodeURIComponent(`${shareText(r)}\n${SITE_URL}`)}`;
}
