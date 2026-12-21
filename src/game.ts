import Matter from "matter-js";
import { GLYPH_CHARS, GLYPH_GRID, GLYPHS, type GlyphChar } from "./glyphs.ts";
import { BOX, DROPPER, type EndReason, isInBox, isOverRim, type Result, SPILL_Y, tally, UNIT } from "./rules.ts";

const { Bodies, Body, Composite, Engine } = Matter;

export const STEP_MS = 1000 / 60;

// 画が細いので、1 コマを細かく割って計算し、字どうしのすり抜けを防ぐ。
// 割った 1 回あたりの移動が 1px 台に収まるよう、速さにも上限を付ける
const SUBSTEPS = 8;
const MAX_SPEED = 10;

// これだけの間ずっと遅ければ、積み上がりが落ち着いたとみなす
const SETTLE_FRAMES = 30;
// 揺れが収まらなくても、この時間で次の字に進む
const MAX_FALL_FRAMES = 60 * 5;
const SLOW_SPEED = 0.15;
const SLOW_ANGULAR = 0.01;

export type Phase = "aiming" | "falling" | "over";

// 字の大きさの倍率。どれも同じ確率で出る
export const SIZES: readonly number[] = [0.6, 0.8, 1, 1.3, 1.7];

export interface PieceSpec {
  char: GlyphChar;
  size: number;
}

export interface Piece extends PieceSpec {
  body: Matter.Body;
}

export function createGlyphBody(char: GlyphChar, x: number, y: number, size = 1): Matter.Body {
  const half = GLYPH_GRID / 2;
  const u = UNIT * size;
  const parts = GLYPHS[char].map((s) =>
    Bodies.rectangle(x + (s.cx - half) * u, y + (s.cy - half) * u, s.w * u, s.h * u),
  );
  const body = Body.create({
    parts,
    friction: 0.6,
    frictionStatic: 1,
    restitution: 0.02,
    density: 0.002,
    sleepThreshold: 40,
  });
  // 重心は字の升の中心からずれる。描くときに升の中心へ戻せるよう、ずれを覚えておく
  body.plugin = { glyphOffset: { x: x - body.position.x, y: y - body.position.y } };
  Body.setPosition(body, { x, y });
  return body;
}

function createBox(): Matter.Body[] {
  const { left, right, rimY, floorY, wall } = BOX;
  const height = floorY - rimY;
  const opts = { isStatic: true, friction: 0.8, label: "box" };
  return [
    Bodies.rectangle((left + right) / 2, floorY + wall / 2, right - left + wall * 2, wall, opts),
    Bodies.rectangle(left - wall / 2, rimY + height / 2, wall, height + wall, opts),
    Bodies.rectangle(right + wall / 2, rimY + height / 2, wall, height + wall, opts),
  ];
}

export class Game {
  readonly engine: Matter.Engine;
  readonly box: Matter.Body[];
  readonly pieces: Piece[] = [];
  phase: Phase = "aiming";
  held: Piece;
  next: PieceSpec;
  dropperX: number = (BOX.left + BOX.right) / 2;
  angle = 0;
  result: Result | null = null;
  private readonly rng: () => number;
  private slowFrames = 0;
  private fallFrames = 0;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
    this.box = createBox();
    Composite.add(this.engine.world, this.box);
    this.held = this.makeHeld(this.pick());
    this.next = this.pick();
  }

  private pick(): PieceSpec {
    const char = GLYPH_CHARS[Math.floor(this.rng() * GLYPH_CHARS.length)] ?? "仕";
    const size = SIZES[Math.floor(this.rng() * SIZES.length)] ?? 1;
    return { char, size };
  }

  private makeHeld(spec: PieceSpec): Piece {
    this.angle = 0;
    return { ...spec, body: createGlyphBody(spec.char, this.dropperX, DROPPER.y, spec.size) };
  }

  moveTo(x: number): void {
    this.dropperX = Math.min(DROPPER.maxX, Math.max(DROPPER.minX, x));
    // 落ちている字は手を離れているので、吊り元だけ動かす
    if (this.phase === "aiming") Body.setPosition(this.held.body, { x: this.dropperX, y: DROPPER.y });
  }

  moveBy(dx: number): void {
    this.moveTo(this.dropperX + dx);
  }

  // 1 回で 45 度回す。dir が 1 なら時計回り
  rotate(dir: 1 | -1): void {
    if (this.phase !== "aiming") return;
    this.angle += (dir * Math.PI) / 4;
    Body.setAngle(this.held.body, this.angle);
  }

  drop(): boolean {
    if (this.phase !== "aiming") return false;
    Body.setVelocity(this.held.body, { x: 0, y: 0 });
    Body.setAngularVelocity(this.held.body, 0);
    Composite.add(this.engine.world, this.held.body);
    this.pieces.push(this.held);
    this.phase = "falling";
    this.slowFrames = 0;
    this.fallFrames = 0;
    return true;
  }

  step(): void {
    if (this.phase === "over") return;
    for (let i = 0; i < SUBSTEPS; i++) {
      Engine.update(this.engine, STEP_MS / SUBSTEPS);
      for (const p of this.pieces) {
        const v = p.body.velocity;
        const speed = Math.hypot(v.x, v.y);
        if (speed > MAX_SPEED) Body.setVelocity(p.body, { x: (v.x / speed) * MAX_SPEED, y: (v.y / speed) * MAX_SPEED });
      }
    }

    if (this.pieces.some((p) => p.body.position.y > SPILL_Y)) {
      this.end("spilled");
      return;
    }

    if (this.phase !== "falling") return;
    this.fallFrames++;
    const allSlow = this.pieces.every(
      (p) => p.body.isSleeping || (p.body.speed < SLOW_SPEED && Math.abs(p.body.angularSpeed) < SLOW_ANGULAR),
    );
    this.slowFrames = allSlow ? this.slowFrames + 1 : 0;
    if (this.slowFrames >= SETTLE_FRAMES || this.fallFrames >= MAX_FALL_FRAMES) this.settle();
  }

  private settle(): void {
    if (this.pieces.some((p) => isOverRim(p.body.bounds))) {
      this.end("overflowed");
      return;
    }
    this.held = this.makeHeld(this.next);
    this.next = this.pick();
    this.phase = "aiming";
  }

  inBox(): Piece[] {
    return this.pieces.filter((p) => isInBox(p.body.bounds));
  }

  private end(reason: EndReason): void {
    this.phase = "over";
    this.result = tally(
      this.inBox().map((p) => p.char),
      reason,
    );
  }
}
