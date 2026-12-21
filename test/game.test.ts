import assert from "node:assert/strict";
import { test } from "node:test";
import Matter from "matter-js";
import { Game } from "../src/game.ts";
import { BOX, DROPPER } from "../src/rules.ts";

function runUntil(game: Game, done: () => boolean, maxFrames = 60 * 20): void {
  for (let i = 0; i < maxFrames && !done(); i++) game.step();
}

test("箱の真ん中に落とした字は箱に収まり、次の字を構えられる", () => {
  const game = new Game(() => 0);
  game.moveTo((BOX.left + BOX.right) / 2);
  assert.equal(game.drop(), true);
  runUntil(game, () => game.phase !== "falling");
  assert.equal(game.phase, "aiming");
  assert.equal(game.inBox().length, 1);
});

test("落ちている間は次の字を落とせない", () => {
  const game = new Game();
  game.drop();
  assert.equal(game.drop(), false);
});

test("箱の外に落とすとこぼれて終わり、それまでに収めた数が残る", () => {
  const game = new Game(() => 0.9);
  game.drop();
  runUntil(game, () => game.phase !== "falling");
  game.moveTo(DROPPER.minX);
  game.drop();
  runUntil(game, () => game.phase === "over");
  assert.equal(game.result?.reason, "spilled");
  assert.equal(game.result?.total, 1);
  assert.equal(game.result?.koto, 1);
});

test("同じ所に積み続けると、いずれ箱からあふれるかこぼれて終わる", () => {
  // いちばん大きい事ばかり出す
  const game = new Game(() => 0.99);
  for (let i = 0; i < 40 && game.phase !== "over"; i++) {
    game.drop();
    runUntil(game, () => game.phase !== "falling");
  }
  assert.equal(game.phase, "over");
  assert.ok(game.result !== null);
  assert.ok(game.result.total < 40);
});

test("回すと構えている字の向きが 45 度ずつ変わる", () => {
  const game = new Game();
  game.rotate(1);
  assert.ok(Math.abs(game.held.body.angle - Math.PI / 4) < 1e-9);
  game.rotate(-1);
  game.rotate(-1);
  assert.ok(Math.abs(game.held.body.angle + Math.PI / 4) < 1e-9);
});

test("落ちている間に吊り元を動かしても、落ちている字は引き戻されない", () => {
  const game = new Game(() => 0);
  game.drop();
  for (let i = 0; i < 20; i++) {
    game.moveBy(-3);
    game.step();
  }
  assert.ok(game.pieces[0].body.position.y > DROPPER.y + 20);
  runUntil(game, () => game.phase !== "falling");
  assert.equal(game.phase, "aiming");
  assert.equal(game.held.body.position.x, game.dropperX);
});

test("積み上げても字どうしがめり込まない", () => {
  let seed = 7;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const game = new Game(rng);
  for (let i = 0; i < 25 && game.phase !== "over"; i++) {
    game.moveTo(BOX.left + 40 + rng() * (BOX.right - BOX.left - 80));
    if (rng() < 0.5) game.rotate(1);
    game.drop();
    runUntil(game, () => game.phase !== "falling");
  }
  assert.ok(game.pieces.length >= 8);

  let worst = 0;
  for (let a = 0; a < game.pieces.length; a++) {
    for (let b = a + 1; b < game.pieces.length; b++) {
      for (const pa of game.pieces[a].body.parts.slice(1)) {
        for (const pb of game.pieces[b].body.parts.slice(1)) {
          const c = Matter.Collision.collides(pa, pb);
          if (c) worst = Math.max(worst, c.depth);
        }
      }
    }
  }
  assert.ok(worst < 1.5, `めり込みが ${worst.toFixed(2)}px ある`);
});
