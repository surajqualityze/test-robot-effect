import test from "node:test";
import assert from "node:assert/strict";
import { AnimationController } from "../packages/core/src/animation/controller.ts";
import {
  Gait,
  standing,
  cadence,
} from "../packages/core/src/animation/gait.ts";
function setup(speed = 1) {
  const r = new AnimationController();
  r.range = 1.86;
  r.autoIdle = r.autoBlink = false;
  r.walkSpeed = speed;
  r.walk();
  return r;
}
test("reference stride and weight transfer keep one support fixed", () => {
  const g = new Gait();
  const peaks = [];
  for (let i = 1; i <= 120; i++) {
    const old = g.pose.feet.map((f) => f.x);
    g.advance(cadence / 60, 1.86);
    const p = g.pose;
    assert.ok(p.feet.some((f, j) => f.x === old[j] && f.lift === 0));
    assert.ok(p.bob <= 0.027 && p.bob >= 0);
    assert.ok(Math.abs(p.sway) < 0.09);
    if (p.feet[1].lift > 0.1779) peaks.push(i);
  }
  assert.deepEqual(peaks, [10, 50, 90]);
  assert.equal(g.active, false);
  assert.equal(g.position, 1.86);
});
test("30 and 60 Hz agree through slow and normal looped walks", () => {
  for (const speed of [0.5, 1]) {
    const a = setup(speed),
      b = setup(speed);
    a.loop = b.loop = true;
    for (let j = 0; j < 480; j++) {
      a.tick(1 / 30);
      b.tick(1 / 60);
      b.tick(1 / 60);
      const sample = (r) => {
        const p = r.pose.gait;
        return [
          r.pose.x,
          p.heading,
          p.swing,
          p.nod,
          p.bob,
          p.bank,
          p.sway,
          ...p.feet.flatMap((f) => [f.x, f.lift]),
        ];
      };
      const v = sample(b);
      sample(a).forEach((x, i) => assert.ok(Math.abs(x - v[i]) < 1e-7));
    }
  }
});
test("mid-step stops settle both corners and reset returns the original idle pose", () => {
  const r = setup();
  for (const n of [1, 9, 18, 27, 34, 51]) {
    r.walk();
    for (let i = 0; i < n; i++) r.tick(1 / 60);
    r.idle();
    for (let j = 0; j < 50; j++) {
      const prev = r.pose.x;
      r.tick(1 / 60);
      assert.ok(Math.abs(r.pose.x - prev) < 0.035);
    }
    assert.equal(r.active, false);
    const p = r.pose.gait;
    assert.ok(p.feet.every((f) => f.s === r.pose.x && f.lift === 0));
    for (const key of [
      "heading",
      "sway",
      "bank",
      "bob",
      "swing",
      "lean",
      "nod",
    ])
      assert.equal(p[key], 0);
  }
  r.reset();
  assert.equal(r.pose.x, 0);
  assert.deepEqual(r.pose.gait, standing());
});
test("short lanes remain bounded through turns", () => {
  const r = setup();
  r.range = 0.236;
  r.loop = true;
  r.reset();
  r.walk();
  for (let i = 0; i < 600; i++) {
    const p = r.tick(1 / 60);
    assert.ok(Math.abs(p.x) <= 0.236001);
  }
});

test("resizing during a crossing remaps the plant and target together", () => {
  const r = setup();
  r.loop = true;
  for (let i = 0; i < 84; i++) r.tick(1 / 60);
  assert.ok(r.pose.x > 1);
  r.range = 0.236;
  for (let i = 0; i < 210; i++) {
    const p = r.tick(1 / 60);
    assert.ok(Math.abs(p.x) <= 0.236001);
    assert.ok(p.gait.feet.every((f) => Math.abs(f.s) <= 0.236001));
  }
  r.range = 1.86;
  r.reset();
  assert.equal(r.pose.x, 0);
});
