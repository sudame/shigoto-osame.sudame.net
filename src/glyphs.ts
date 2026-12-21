import cells from "./glyph-cells.json" with { type: "json" };

export type GlyphChar = "仕" | "事";

export const GLYPH_CHARS: readonly GlyphChar[] = ["仕", "事"];

// 字を 10×10 の升に置いたときの当たり判定の矩形。cx と cy は中心
export interface Stroke {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export const GLYPH_GRID = 10;

interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

// 塗った升目のうち横に続くものを 1 本にまとめ、同じ幅で縦に続くものをさらにまとめて矩形にする
export function cellsToStrokes(rows: readonly string[]): Stroke[] {
  const unit = GLYPH_GRID / rows.length;
  let open = new Map<string, Rect>();
  const done: Rect[] = [];
  rows.forEach((row, y) => {
    const next = new Map<string, Rect>();
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== "#") continue;
      const x0 = x;
      while (row[x + 1] === "#") x++;
      const key = `${x0}-${x + 1}`;
      const rect = open.get(key);
      if (rect) {
        rect.y1 = y + 1;
        open.delete(key);
        next.set(key, rect);
      } else {
        next.set(key, { x0, x1: x + 1, y0: y, y1: y + 1 });
      }
    }
    done.push(...open.values());
    open = next;
  });
  done.push(...open.values());
  return done.map((r) => ({
    cx: ((r.x0 + r.x1) / 2) * unit,
    cy: ((r.y0 + r.y1) / 2) * unit,
    w: (r.x1 - r.x0) * unit,
    h: (r.y1 - r.y0) * unit,
  }));
}

// 当たり判定は Noto Sans JP の字形を升目に塗ったものから作る。升目は mise run glyphs で作り直す
export const GLYPHS: Record<GlyphChar, readonly Stroke[]> = {
  仕: cellsToStrokes(cells.仕),
  事: cellsToStrokes(cells.事),
};
