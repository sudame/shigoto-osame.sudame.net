import tokens from "@digital-go-jp/design-tokens";
import type Matter from "matter-js";
import type { Game, Piece } from "./game.ts";
import { drawGlyph } from "./glyph-draw.js";
import { GLYPH_GRID } from "./glyphs.ts";
import { BOX, DROPPER, UNIT, WORLD } from "./rules.ts";

const { Primitive, Neutral } = tokens.Color;

export const COLORS = {
  background: Neutral.White.$value as string,
  ink: Neutral.SolidGray["900"].$value as string,
  held: Primitive.Blue["900"].$value as string,
  key: Primitive.Blue["900"].$value as string,
  line: Neutral.SolidGray["420"].$value as string,
  boxInside: Neutral.SolidGray["50"].$value as string,
  boxWall: Neutral.SolidGray["600"].$value as string,
  error: Primitive.Red["800"].$value as string,
  shadow: Neutral.OpacityGray["50"].$value as string,
} as const;

function glyphSize(piece: Piece): number {
  return GLYPH_GRID * UNIT * piece.size;
}

// 当たり判定の重心を基準に、字の升の中心へ戻してから本物の字形を描く
function drawPiece(ctx: CanvasRenderingContext2D, piece: Piece, color: string): void {
  const { body } = piece;
  const offset = (body.plugin as { glyphOffset: Matter.Vector }).glyphOffset;
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = color;
  drawGlyph(ctx, piece.char, offset.x, offset.y, glyphSize(piece));
  ctx.restore();
}

function drawBoxInside(ctx: CanvasRenderingContext2D): void {
  const { left, right, rimY, floorY } = BOX;
  ctx.fillStyle = COLORS.boxInside;
  ctx.fillRect(left, rimY, right - left, floorY - rimY);
}

function drawBoxFront(ctx: CanvasRenderingContext2D, showRim: boolean): void {
  const { left, right, rimY, floorY, wall } = BOX;
  ctx.save();
  ctx.strokeStyle = COLORS.boxWall;
  ctx.lineWidth = wall;
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(left - wall / 2, rimY);
  ctx.lineTo(left - wall / 2, floorY + wall / 2);
  ctx.lineTo(right + wall / 2, floorY + wall / 2);
  ctx.lineTo(right + wall / 2, rimY);
  ctx.stroke();
  ctx.restore();

  if (!showRim) return;
  // 箱の縁。ここより上に出たまま止まると終わり
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = COLORS.error;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, rimY);
  ctx.lineTo(right, rimY);
  ctx.stroke();
  ctx.restore();
}

function drawDropper(ctx: CanvasRenderingContext2D, game: Game): void {
  const x = game.dropperX;
  const half = glyphSize(game.held) / 2;

  // 落ちる先の目安
  ctx.save();
  ctx.strokeStyle = COLORS.line;
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, DROPPER.y + half + 4);
  ctx.lineTo(x, BOX.floorY);
  ctx.stroke();
  ctx.restore();

  // 吊り元の目印
  ctx.fillStyle = COLORS.key;
  ctx.beginPath();
  const top = DROPPER.y - half - 22;
  ctx.moveTo(x - 8, top);
  ctx.lineTo(x + 8, top);
  ctx.lineTo(x, top + 10);
  ctx.closePath();
  ctx.fill();
}

export interface Frame {
  // 終わったあとの集計。数え終えた字を青、箱に収まっていない字を赤で描く
  tally: { counted: ReadonlySet<Piece>; missed: ReadonlySet<Piece> } | null;
}

export function drawWorld(ctx: CanvasRenderingContext2D, game: Game, frame: Frame): void {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  drawBoxInside(ctx);
  for (const p of game.pieces) {
    const color = frame.tally?.counted.has(p) ? COLORS.key : frame.tally?.missed.has(p) ? COLORS.error : COLORS.ink;
    drawPiece(ctx, p, color);
  }
  drawBoxFront(ctx, frame.tally === null);
  if (game.phase === "aiming") {
    drawDropper(ctx, game);
    drawPiece(ctx, game.held, COLORS.held);
  }
}

// 画面の大きさに合わせて論理座標を拡大し、中央に置く
export function fitTransform(cssWidth: number, cssHeight: number): { scale: number; ox: number; oy: number } {
  const scale = Math.min(cssWidth / WORLD.width, cssHeight / WORLD.height);
  return { scale, ox: (cssWidth - WORLD.width * scale) / 2, oy: (cssHeight - WORLD.height * scale) / 2 };
}
