import { Gait, standing, cadence, followCadence } from "./gait.ts";
import { clips, keys, rest, sample, type Action, type Hand } from "./motion.ts";
import { shapes, type Eyes } from "../eyes.ts";
import type { Vector } from "../model.ts";
export const expressions = {
  neutral: [0, 0, 0, 0],
  happy: [1, 0, 0, 0],
  sleepy: [0, 1, 0, 0],
  surprised: [0, 0, 1, 0],
  curious: [0, 0, 0, 1],
} as const;
export type Expression = keyof typeof expressions;
type Command = Action | "raise-hand" | "wave";
type Playback = { duration?: number; loop?: boolean; onComplete?: () => void };
const springRates = [32, 32, 18, 8];
const restValues = rest();
function resolve(c: Command): Action {
  return c === "wave" ? "wave-right" : c === "raise-hand" ? "raise-right" : c;
}
function axis() {
  let v = 0,
    x = 0;
  return (goal: number, dt: number, rate: number) => {
    // Exact critically damped spring.
    const d = x - goal,
      b = v + rate * d,
      e = Math.exp(-rate * dt);
    x = goal + (d + b * dt) * e;
    v = (v - rate * b * dt) * e;
    if (Math.abs(x - goal) + Math.abs(v) < 0.0001) {
      x = goal;
      v = 0;
    }
    return x;
  };
}
export function neutralPose() {
  return {
    ...rest(),
    x: 0,
    gait: standing(),
    eyes: [...shapes.round] as Vector,
    mood: [0, 0, 0, 0],
    blink: 0,
  };
}
export type Pose = ReturnType<typeof neutralPose>;
export class AnimationController {
  state: Action = "idle";
  pose = neutralPose();
  speed = 1;
  autoIdle = true;
  autoBlink = true;
  loop = false;
  reduced = false;
  private lane = 1;
  get range() {
    return this.lane;
  }
  set range(value: number) {
    const next = Math.max(0, value);
    if (
      next < this.lane &&
      (this.gait.active || this.gait.position || this.destination)
    ) {
      const scale = next / this.lane;
      this.gait.fit(scale);
      this.destination *= scale;
      this.pose.x = this.gait.position;
    }
    this.lane = next;
  }
  walkSpeed = 1;
  follow = true;
  private gait = new Gait();
  private destination = 0;
  // null leaves the lane to manual commands. Zero is a real home target.
  private cursorX: number | null = null;
  private walkTime = 0;
  private walkSteps = 0;
  get walking() {
    return this.gait.active;
  }

  style: Eyes = "round";
  expression: Expression = "neutral";
  private clock = 0;
  private elapsed = 0;
  private duration = 1;
  private blinkTime = 1;
  private nextBlink = 3.8;
  private sequence: Action[] = [];
  private index = 0;
  private options: Playback = {};
  private target: [number, number] | null = null;
  private motionGoal = rest();
  private values = [0, 0, 0, 0];
  private springs = [axis(), axis(), axis(), axis()];
  private moving = false;
  private held = false;
  private suspended = false;
  private readonly wake: () => void;
  constructor(wake = () => {}) {
    this.wake = wake;
  }
  private begin(action: Action) {
    this.state = action;
    if (action === "walk") {
      this.cursorX = null;
      this.destination =
        (this.gait.position > 0.01 ? -1 : 1) * Math.min(1.86, this.range);
      this.walkTime = 0;
      this.walkSteps = this.gait.stepsTo(this.destination);
    }
    this.elapsed = 0;
    this.duration = Math.max(0.1, this.options.duration ?? clips[action][0]);
    this.wake();
  }
  playSequence(commands: readonly Command[], options: Playback = {}) {
    this.options = options;
    this.index = 0;
    this.held = false;
    this.suspended = false;
    this.sequence = commands.map(resolve);
    this.begin(this.sequence[0] ?? "idle");
  }
  play(action: Action, options: Playback = {}) {
    this.playSequence([action], options);
  }
  // Direct commands always interrupt. Background requests respect priority.
  request(action: Action) {
    if (clips[action][1] < clips[this.state][1]) return false;
    this.play(action);
    return true;
  }
  walk() {
    this.play("walk");
  }
  jump() {
    this.play("jump");
  }
  wave(hand: Exclude<Hand, "both"> = "right") {
    this.play(`wave-${hand}`);
  }
  raiseHand(hand: Hand = "right", duration = 2.4, hold = true) {
    this.play(`raise-${hand}`, { duration });
    this.held = hold;
  }
  point(hand: Exclude<Hand, "both"> = "right") {
    this.play(hand === "left" ? "point-left" : "point-right");
  }
  lookAround() {
    this.play("look-around");
  }
  idle() {
    this.playSequence([]);
  }
  stop() {
    this.idle();
    this.suspended = true;
    this.cursorX = null;
    this.track(null);
  }
  reset() {
    this.idle();
    this.pose = neutralPose();
    this.gait = new Gait();
    this.cursorX = null;
    this.destination = 0;
    this.style = "round";
    this.expression = "neutral";
    this.track(null);
    this.springs = [axis(), axis(), axis(), axis()];
    this.clock = 0;
    this.blinkTime = 1;
    this.nextBlink = 3.8;
  }
  blink() {
    this.blinkTime = 0;
    this.nextBlink = this.clock + 4.6;
    this.wake();
  }
  track(target: [number, number] | null, insideCanvas = true) {
    this.target = target && [
      Math.max(-1, Math.min(1, target[0])),
      Math.max(-1, Math.min(1, target[1])),
    ];
    if (
      insideCanvas &&
      this.target &&
      this.follow &&
      !this.suspended &&
      !this.reduced
    )
      this.cursorX = this.target[0];
    else if (this.cursorX !== null) this.cursorX = 0;
    this.wake();
  }
  setExpression(value: Expression) {
    this.expression = value;
    this.wake();
  }
  setEyeStyle(style: Eyes) {
    this.style = style;
    this.wake();
  }
  private advance(dt: number) {
    if (!this.sequence.length) return;
    this.elapsed += dt;
    if (this.held && !this.loop)
      this.elapsed = Math.min(this.elapsed, this.duration * 0.5);
    while (this.elapsed + 1e-9 >= this.duration) {
      const extra = Math.max(0, this.elapsed - this.duration);
      this.index++;
      if (this.index === this.sequence.length) {
        if (this.options.loop ?? this.loop) this.index = 0;
        else {
          const done = this.options.onComplete;
          this.idle();
          done?.();
          return;
        }
      }
      this.begin(this.sequence[this.index]);
      this.elapsed = extra;
    }
  }
  get active() {
    return (
      this.moving ||
      this.gait.active ||
      (this.sequence.length > 0 && !this.atHold) ||
      this.blinkTime < 0.23 ||
      (this.idling && this.state === "idle")
    );
  }
  private get atHold() {
    return this.held && !this.loop && this.elapsed >= this.duration * 0.5;
  }
  private get idling() {
    return this.autoIdle && !this.suspended && !this.reduced;
  }
  get blinkDelay() {
    return this.autoBlink && !this.suspended && !this.reduced
      ? Math.max(0, this.nextBlink - this.clock) / this.speed
      : Infinity;
  }
  private mix(dt: number, a: number, b: number, rate = 22) {
    if (this.reduced || Math.abs(a - b) < 0.00012) return b;
    this.moving = true;
    return b + (a - b) * Math.exp(-rate * dt);
  }
  tick(seconds: number) {
    if (
      !Number.isFinite(seconds) ||
      seconds < 0 ||
      !Number.isFinite(this.speed) ||
      this.speed <= 0
    )
      throw RangeError(
        "Expected nonnegative elapsed time and positive playback speed",
      );
    const dt = seconds * this.speed;
    this.clock += dt;
    const manual = this.state === "walk" && !this.reduced;
    const pursuing =
      !manual &&
      !this.reduced &&
      !this.suspended &&
      this.cursorX !== null &&
      this.state !== "jump";
    if (this.reduced && (this.gait.active || this.gait.position)) {
      this.gait = new Gait();
      this.destination = 0;
    }
    if (!manual) {
      const desired =
        pursuing && this.follow
          ? (this.cursorX ?? 0) * this.range
          : this.gait.position;
      // Ignore small cursor noise at rest. Returning home always finishes exactly.
      const tolerance = desired === 0 ? 1e-6 : 0.035;
      this.destination =
        this.gait.active || Math.abs(desired - this.gait.position) >= tolerance
          ? desired
          : this.gait.position;
    }
    this.walkTime += dt;
    const rate =
      manual && this.options.duration
        ? this.walkSteps / this.duration
        : Math.max(0.25, Math.min(1.6, this.walkSpeed)) * cadence;
    const slow = this.gait.active ? this.gait.pose.following : pursuing;
    this.gait.advance(
      dt * (slow ? followCadence : rate),
      this.destination,
      pursuing,
    );
    if (
      pursuing &&
      !this.gait.active &&
      this.cursorX === 0 &&
      this.gait.position === 0
    )
      this.cursorX = null;
    if (!manual) this.advance(dt);
    else if (
      !this.gait.active &&
      Math.abs(this.destination - this.gait.position) < 0.0001 &&
      (!this.options.duration || this.walkTime + 1e-9 >= this.duration)
    )
      this.advance(this.duration);
    this.blinkTime += dt;
    if (this.blinkDelay === 0 && this.blinkTime > 0.3) {
      this.blinkTime = 0;
      this.nextBlink = this.clock + 4.1 + 1.25 * Math.sin(this.clock * 1.7);
    }
    const p = this.pose;
    p.x = this.gait.position;
    p.gait = this.gait.pose;
    p.blink =
      this.blinkTime < 0.23
        ? Math.sin((Math.PI * this.blinkTime) / 0.23) ** 2
        : 0;
    const goal =
      (manual && this.state === "walk") ||
      (this.state === "idle" && this.gait.active)
        ? Object.assign(this.motionGoal, restValues)
        : sample(
            this.state,
            this.elapsed / this.duration,
            this.clock,
            this.idling && !this.gait.active,
            this.motionGoal,
          );
    const gaze =
      this.target && this.state !== "look-around" && !this.reduced
        ? this.target
        : null;
    const x = gaze?.[0] ?? 0,
      y = gaze?.[1] ?? 0;
    const values = this.values;
    this.moving =
      pursuing &&
      !this.gait.active &&
      Math.abs(this.destination - p.x) >=
        (this.destination === 0 ? 1e-6 : 0.035);
    for (let i = 0; i < 4; i++) {
      const goal = i === 1 ? y : x;
      values[i] = this.springs[i](goal, seconds, springRates[i]);
      if (values[i] !== goal) this.moving = true;
    }
    if (gaze || this.moving) {
      goal.gazeX = values[0] * 0.34;
      goal.gazeY = values[1] * 0.31;
      goal.turn = values[2] * -0.29;
      goal.lean += values[1] * 0.048;
      goal.tilt -= values[3] * 0.052;
      goal.pitch = values[1] * -0.14;
    }

    for (const k of keys) {
      const subtle =
        this.reduced &&
        k !== "left" &&
        k !== "right" &&
        k !== "leftRaise" &&
        k !== "rightRaise" &&
        k !== "gazeX" &&
        k !== "gazeY";
      p[k] = this.mix(
        dt,
        p[k],
        subtle ? restValues[k] : goal[k],
        k === "lean" ? 10 : 22,
      );
    }
    for (let i = 0; i < 3; i++)
      p.eyes[i] = this.mix(dt, p.eyes[i], shapes[this.style][i]);
    for (let i = 0; i < 4; i++)
      p.mood[i] = this.mix(dt, p.mood[i], expressions[this.expression][i]);
    return p;
  }
}
