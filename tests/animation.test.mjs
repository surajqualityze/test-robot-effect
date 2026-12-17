import assert from "node:assert/strict";
import test from "node:test";
import {
  AnimationController,
  expressions,
  shapes,
} from "../packages/core/src/index.ts";
import { parts } from "../packages/core/src/model.ts";
const advance = (r, seconds) => {
  for (let f = 0; f < Math.round(seconds * 60); f++) r.tick(1 / 60);
  return r.pose;
};
test("continuous torso, two independent mittens and no boots", () => {
  assert.deepEqual(parts.map((p) => p.kind).sort(), [0, 0, 1, 2, 3, 4, 4]);
});
test("walk alternates planted supports, swings and reverses on the next walk", () => {
  const r = new AnimationController();
  for (const sign of [1, -1]) {
    r.walk();
    const lifts = new Set(),
      swings = new Set();
    for (let i = 0; i < 900 && r.state === "walk"; i++) {
      const { gait } = advance(r, 1 / 60);
      assert.ok(gait.feet.some((f) => f.lift === 0));
      gait.feet.forEach((f, i) => {
        if (f.lift > 0) lifts.add(i);
      });
      swings.add(Math.sign(gait.swing));
    }
    assert.equal(lifts.size, 2);
    assert.ok(swings.has(-1) && swings.has(1));
    assert.equal(r.state, "idle");
    assert.ok(sign * r.pose.x > 0.9);
  }
});
test("jump anticipation, flight, landing, idle", () => {
  const r = new AnimationController();
  r.jump();
  assert.ok(advance(r, 0.17).stretch < 1);
  assert.ok(advance(r, 0.45).y > 0.55);
  assert.ok(advance(r, 0.48).stretch < 1);
  advance(r, 0.5);
  assert.equal(r.state, "idle");
});
test("each raise holds and lowers, wave oscillates", () => {
  for (const side of ["left", "right", "both"]) {
    const r = new AnimationController();
    r.raiseHand(side, 1);
    advance(r, 3);
    assert.equal(r.pose.left > 1, side !== "right");
    assert.equal(r.pose.right > 1, side !== "left");
    r.idle();
    advance(r, 1);
    assert.ok(r.pose.left < 0.1 && r.pose.right < 0.1);
    if (side !== "both") {
      r.wave(side);
      const a = advance(r, 0.64)[side];
      const b = advance(r, 0.21)[side];
      assert.ok(Math.abs(a - b) > 0.25);
      advance(r, 2);
      assert.equal(r.state, "idle");
    }
  }
});
test("independent blinks, expressions and eye shapes", () => {
  const r = new AnimationController();
  r.autoBlink = false;
  for (const style of Object.keys(shapes)) {
    r.setEyeStyle(style);
    r.walk();
    advance(r, 0.6);
    assert.deepEqual(r.pose.eyes, shapes[style]);
    r.blink();
    assert.ok(advance(r, 0.11).blink > 0.95);
    assert.equal(r.state, "walk");
    assert.equal(advance(r, 0.2).blink, 0);
  }
  for (const mood of Object.keys(expressions)) {
    r.setExpression(mood);
    assert.deepEqual(advance(r, 0.75).mood, expressions[mood]);
  }
  r.reset();
  r.autoBlink = true;
  assert.ok(advance(r, 3.93).blink > 0.88);
});
test("tracking springs, look around and sleep", () => {
  const r = new AnimationController();
  r.autoIdle = false;
  r.autoBlink = false;
  r.track([1, 1]);
  advance(r, 0.1);
  assert.ok(
    r.pose.gazeX > 0 &&
      Math.abs(r.pose.turn) > Math.abs(r.pose.tilt) &&
      r.pose.tilt < 0,
  );
  r.track(null);
  advance(r, 3);
  assert.equal(r.pose.turn, 0);
  assert.equal(r.active, false);
  r.lookAround();
  assert.ok(advance(r, 0.6).gazeX < 0);
  assert.ok(advance(r, 1.5).gazeY > 0);
  r.stop();
  advance(r, 1);
  assert.equal(r.active, false);
});
test("sequence aliases, completion, interruption, priorities, speed and loop", () => {
  const r = new AnimationController();
  let done = 0;
  const options = { duration: 1, onComplete: () => done++ };
  r.speed = 2;
  r.playSequence(
    ["walk", "stop", "look-around", "raise-hand", "wave", "idle"],
    options,
  );
  for (const action of [
    "walk",
    "stop",
    "look-around",
    "raise-right",
    "wave-right",
    "idle",
  ]) {
    assert.equal(r.state, action);
    advance(r, 0.5);
  }
  assert.equal(done, 1);
  r.playSequence(["jump", "walk"], options);
  assert.equal(r.request("walk"), false);
  r.wave();
  advance(r, 2);
  assert.equal(done, 1);
  r.playSequence(["walk", "jump"], { ...options, loop: true });
  advance(r, 2.6);
  assert.equal(r.state, "jump");
  r.stop();
  advance(r, 2);
  assert.equal(done, 1);
  assert.equal(r.active, false);
});
test("pointing, motion preferences, reset and wake callbacks", () => {
  let wakes = 0;
  const r = new AnimationController(() => wakes++);
  r.point("left");
  advance(r, 0.8);
  assert.ok(r.pose.left > 1 && r.pose.gazeX < 0);
  r.reduced = true;
  r.jump();
  advance(r, 0.6);
  assert.equal(r.pose.y, 0);
  r.reset();
  assert.equal(r.state, "idle");
  assert.equal(r.active, false);
  assert.ok(wakes >= 3);
});
