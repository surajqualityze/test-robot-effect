import assert from "node:assert/strict";
import test from "node:test";
import { AnimationController } from "../packages/core/src/animation/controller.ts";
import { canvasX } from "../packages/core/src/player.ts";
import { reach } from "../packages/core/src/renderer.ts";

function make() {
  const r = new AnimationController();
  r.autoIdle = r.autoBlink = false;
  return r;
}
function advance(r, count = 120, hz = 60) {
  for (let i = 0; i < count; i++) r.tick(1 / hz);
  return r.pose;
}
test("canvas bounds map to clamped targets independently of page position", () => {
  const rect = { left: 230, width: 640 };
  assert.deepEqual(
    [0, 230, 390, 550, 870, 1100].map((x) => canvasX(x, rect)),
    [-1, -1, -0.5, 0, 1, 1],
  );
  assert.equal(canvasX(390, { left: 230, width: 320 }), 0);
});
test("follow starts centered, settles, leaves, re-enters and ignores off-canvas gaze", () => {
  const r = make();
  assert.equal(r.tick(0).x, 0);
  r.track([0, 1]);
  assert.equal(advance(r, 240).x, 0);
  for (const x of [-1, 1]) {
    r.track([x, 0]);
    assert.ok(Math.abs(r.tick(1 / 60).x) < 0.05);
    assert.equal(advance(r, 240).x, x);
    assert.equal(r.active, false);
    r.track(null);
    assert.ok(r.tick(1 / 60).x * x > 0.9);
    assert.equal(advance(r, 240).x, 0);
    assert.equal(r.active, false);
  }
  r.track([1, 0], false);
  assert.equal(advance(r, 240).x, 0);
  r.track([1, 0]);
  advance(r);
  r.reset();
  assert.equal(r.pose.x, 0);
  r.reduced = true;
  r.track([1, 0]);
  assert.equal(advance(r, 240).x, 0);
});
test("slow targets, rapid reversals and return have the same plants at 30 and 60 Hz", () => {
  const a = make(),
    b = make();
  for (let i = 0; i < 480; i++) {
    const x =
      i < 90
        ? i / 90
        : i < 270
          ? 1 - (i - 90) / 90
          : Math.floor(i / 17) % 2
            ? 1
            : -1;
    for (const r of [a, b]) r.track(i < 330 ? [x, 0] : null);
    const before = a.pose.gait.feet.map((f) => f.x),
      prev = a.pose.x,
      heading = a.pose.gait.heading;
    const p = advance(a, 1, 30),
      q = advance(b, 2);
    assert.ok(Math.abs(p.x - q.x) < 1e-8 && Math.abs(p.x - prev) < 0.015);
    assert.ok(Math.abs(p.gait.heading - heading) < 0.04);
    assert.ok(p.gait.feet.some((f, k) => f.lift === 0 && f.x === before[k]));
    for (const [k, f] of p.gait.feet.entries()) {
      assert.ok(f.lift >= 0 && Math.abs(q.gait.feet[k].lift - f.lift) < 1e-8);
      assert.ok(Math.abs(q.gait.feet[k].x - f.x) < 1e-8);
    }
    if (i === 90) assert.ok(p.x > 0.5);
    if (i === 270) assert.ok(p.x < -0.4);
  }
  assert.equal(a.pose.x, 0);
  assert.equal(a.active, false);
});
test("a stopped target collects both contacts and ignores small noise", () => {
  const r = make();
  r.track([0.02, 0]);
  assert.equal(advance(r).x, 0);
  r.track([1, 0]);
  advance(r, 30);
  assert.ok(r.walking && Math.abs(r.pose.x - 0.1) < 1e-8);
  assert.equal(r.pose.gait.feet[0].s, 0);
  advance(r, 150);
  assert.equal(r.walking, false);
  for (const f of r.pose.gait.feet) assert.equal(f.s, 1);
  r.track([0.98, 0]);
  assert.equal(advance(r).x, 1);
});
test("resize during a wave preserves phase and reaches the new lane limit", () => {
  for (const side of ["left", "right"]) {
    const r = make();
    r.range = 1.86;
    const dir = side === "left" ? -1 : 1;
    r.track([dir, 0]);
    r.wave(side);
    advance(r, 45);
    assert.ok(r.walking && r.pose[side + "Raise"] > 0.99);
    const planted = r.pose.gait.feet.find((f) => !f.lift),
      station = planted.s;
    r.range = 0.176;
    assert.ok(Math.abs(planted.s - (station * 0.176) / 1.86) < 1e-8);
    assert.equal(advance(r, 240).x, dir * 0.176);
    r.track(null);
    assert.equal(advance(r).x, 0);
  }
});
test("pointer input never modifies manual walking stations, timing or direction", () => {
  for (const half of [2.166, 3.8, 6]) {
    const a = make(),
      b = make();
    for (const r of [a, b]) {
      r.range = Math.min(3, half - reach);
      r.loop = true;
      r.walk();
    }
    for (let i = 0; i < 760; i++) {
      if (i % 45 === 0) a.track([i % 90 === 0 ? 1 : -1, 0]);
      if (i % 65 === 0) a.track(null);
      const p = a.tick(1 / 60),
        other = b.tick(1 / 60);
      assert.deepEqual(p.gait, other.gait);
      assert.equal(p.x, other.x);
      assert.ok(Math.abs(p.x) <= a.range + 1e-8);
    }
  }
});
test("raise and wave use independent envelopes and smooth interruptions", () => {
  const r = make();
  for (const side of ["left", "right"]) {
    const key = side + "Raise",
      other = side === "left" ? "rightRaise" : "leftRaise";
    for (let i = 0; i < 2; i++) {
      r.raiseHand(side);
      assert.ok(advance(r, 15)[key] > 0.1 && r.pose[key] < 1);
      assert.equal(advance(r)[key], 1);
      assert.equal(r.pose[other], 0);
      r.idle();
      assert.ok(r.tick(1 / 60)[key] > 0.5);
      assert.equal(advance(r)[key], 0);
      r.wave(side);
      assert.ok(advance(r, 42)[key] > 0.999);
      advance(r, 5);
      for (let j = 0; j < 54; j++) {
        const p = r.tick(1 / 60);
        assert.equal(p[key], 1);
        assert.equal(p[other], 0);
      }
      assert.equal(advance(r)[key], 0);
    }
  }
  r.raiseHand("both");
  advance(r);
  assert.equal(r.pose.leftRaise + r.pose.rightRaise, 2);
  r.jump();
  advance(r);
  assert.equal(r.pose.leftRaise + r.pose.rightRaise, 0);
});
