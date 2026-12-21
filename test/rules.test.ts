import assert from "node:assert/strict";
import { test } from "node:test";
import { cellsToStrokes, GLYPH_GRID, GLYPHS } from "../src/glyphs.ts";
import {
  BOX,
  blueskyIntentUrl,
  isInBox,
  isOverRim,
  isWin,
  osameYear,
  SITE_URL,
  shareText,
  tally,
  titleFor,
  WIN_COUNT,
  xIntentUrl,
} from "../src/rules.ts";

function bounds(minX: number, minY: number, maxX: number, maxY: number) {
  return { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } };
}

test("当たり判定の矩形はどれも 10 升の中に収まり、どちらの字にも十分な数がある", () => {
  for (const [char, strokes] of Object.entries(GLYPHS)) {
    assert.ok(strokes.length >= 10, `${char} の矩形が少ない`);
    for (const s of strokes) {
      assert.ok(s.cx - s.w / 2 >= 0 && s.cx + s.w / 2 <= GLYPH_GRID, `${char} の横がはみ出す`);
      assert.ok(s.cy - s.h / 2 >= 0 && s.cy + s.h / 2 <= GLYPH_GRID, `${char} の縦がはみ出す`);
    }
  }
});

test("升目の矩形化は、塗った升をちょうど覆う", () => {
  const rows = ["##..", "##..", ".###", "...."];
  const strokes = cellsToStrokes(rows);
  const area = strokes.reduce((a, s) => a + s.w * s.h, 0);
  const unit = GLYPH_GRID / rows.length;
  assert.equal(strokes.length, 2);
  assert.ok(Math.abs(area - 7 * unit * unit) < 1e-9);
});

test("箱の内側にあれば収まっている", () => {
  assert.equal(isInBox(bounds(BOX.left, BOX.rimY, BOX.right, BOX.floorY)), true);
  assert.equal(isInBox(bounds(BOX.left - 10, 400, BOX.left + 40, 450)), false);
  assert.equal(isInBox(bounds(100, BOX.rimY - 10, 150, BOX.rimY + 40)), false);
});

test("縁より上に出ていればはみ出し", () => {
  assert.equal(isOverRim(bounds(100, BOX.rimY - 5, 150, BOX.rimY + 40)), true);
  assert.equal(isOverRim(bounds(100, BOX.rimY, 150, BOX.rimY + 40)), false);
});

test("仕と事を数え分ける", () => {
  assert.deepEqual(tally(["仕", "事", "仕"], "spilled"), { shi: 2, koto: 1, total: 3, reason: "spilled" });
});

test("勝ちの境目と称号", () => {
  assert.equal(isWin(tally(Array(WIN_COUNT - 1).fill("仕"), "overflowed")), false);
  assert.equal(isWin(tally(Array(WIN_COUNT).fill("仕"), "overflowed")), true);
  assert.equal(titleFor(0), "まだ年は越せない");
  assert.equal(titleFor(WIN_COUNT), "仕事おさめの達人");
  assert.equal(titleFor(99), "伝説の仕事おさめ人");
});

test("投稿文に数とハッシュタグが入り、共有先の URL に載る", () => {
  const r = tally(["仕", "事", "事"], "overflowed");
  const text = shareText(r);
  assert.match(text, /「仕」1個と「事」2個、あわせて3個/);
  assert.match(text, /#仕事おさめゲーム/);

  const x = new URL(xIntentUrl(r));
  assert.equal(x.host, "x.com");
  assert.equal(x.searchParams.get("text"), text);
  assert.equal(x.searchParams.get("url"), SITE_URL);

  const bsky = new URL(blueskyIntentUrl(r));
  assert.equal(bsky.searchParams.get("text"), `${text}\n${SITE_URL}`);
});

test("年明けの 1 週間は前の年の仕事おさめとして扱う", () => {
  assert.equal(osameYear(new Date(2026, 11, 31)), 2026);
  assert.equal(osameYear(new Date(2027, 0, 7)), 2026);
  assert.equal(osameYear(new Date(2027, 0, 8)), 2027);
});
