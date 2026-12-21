// 字を描く手順。当たり判定を作るときと画面に描くときで同じものを使い、両者の位置を合わせる
export const CELLS = 80;
export const GLYPH_FONT_FAMILY = '"Noto Sans JP Variable", "Noto Sans JP", sans-serif';

export function drawGlyph(ctx, ch, cx, cy, size) {
  ctx.font = `500 ${size}px ${GLYPH_FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(ch, cx, cy);
}
