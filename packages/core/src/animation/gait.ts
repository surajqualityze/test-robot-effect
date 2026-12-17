// Both clips show roughly three contacts per second. Distances are in
// model units (the approved robot is four units high).
export const stepLength = 0.394;
export const cadence = 3;
// Shorter rolling steps keep the rounded contour within its bevel.
export const followCadence = 2;
const followStride = 0.21;
export const floor = -2;
export const hipWidth = 0.383;
const smooth = (t: number) => t * t * (3 - 2 * t);
const foot = (side: number) => ({ s: 0, x: side * hipWidth, z: 0, lift: 0 });
export function standing() {
  return {
    feet: [foot(-1), foot(1)],
    following: false,
    heading: 0,
    sway: 0,
    bob: 0,
    swing: 0,
    nod: 0,
    bank: 0,
    lean: 0,
  };
}
export class Gait {
  readonly pose = standing();
  private moving = 1;
  private progress = 0;
  private from = 0;
  private to = 0;
  private direction = 0;
  private closing = false;
  private opening = false;
  private station = 0;
  private start = 0;
  private end = 0;
  private amplitude = 0;
  private previousGain = 0;
  get active() {
    return this.direction !== 0;
  }
  get position() {
    return this.station;
  }
  // When the preview narrows, remap the whole lane including the
  // planted station and the in-flight endpoint, preserving step phase.
  fit(scale: number) {
    this.start *= scale;
    this.end *= scale;
    this.from *= scale;
    this.to *= scale;
    this.station *= scale;
    for (let i = 0; i < 2; i++) {
      const f = this.pose.feet[i];
      f.s *= scale;
      f.x = f.s + (2 * i - 1) * hipWidth;
    }
    this.pose.swing *= scale;
  }
  stepsTo(destination: number) {
    return (
      Math.max(
        1,
        Math.round(Math.abs(destination - this.station) / stepLength),
      ) + 1
    );
  }
  private plan(destination: number, following: boolean) {
    const { feet } = this.pose;
    const gap = destination - this.station;
    this.opening = !this.active;
    if (this.opening) {
      if (Math.abs(gap) < 1e-6) return;
      this.pose.following = following;
      this.direction = Math.sign(gap);
      this.moving = this.direction > 0 ? 1 : 0;
    }
    const support = feet[1 - this.moving];
    this.from = feet[this.moving].s;
    this.previousGain = this.amplitude;
    const remaining = (destination - support.s) * this.direction;
    const tolerance = this.pose.following && destination !== 0 ? 0.018 : 1e-6;
    this.closing = remaining < tolerance;
    if (this.closing) this.to = support.s;
    else {
      const count = this.pose.following
        ? Math.ceil(remaining / followStride)
        : Math.max(1, Math.round(remaining / stepLength));
      this.to =
        count === 1
          ? destination
          : support.s + (destination - support.s) / count;
      this.amplitude = Math.min(
        1,
        Math.abs(this.to - support.s) / (this.pose.following ? 0.23 : 0.29),
      );
    }
    this.start = this.station;
    this.end = (support.s + this.to) * 0.5;
  }
  // Integrate fractions of a step. A stop finishes the current landing
  // and collects the other side. Never move a planted station.
  advance(dt: number, destination: number, following = false) {
    while (dt > 1e-10) {
      if (!this.progress) this.plan(destination, following);
      if (!this.active) return;
      const used = Math.min(dt, 1 - this.progress);
      dt -= used;
      const u = (this.progress += used);
      const p = this.pose,
        f = p.feet[this.moving],
        side = this.moving * 2 - 1;
      const t = smooth(u),
        wave = Math.sin(Math.PI * u),
        arc = wave * wave;
      const travel = this.opening ? u * u : this.closing ? 1 - (1 - u) ** 2 : u;
      this.station = this.start + (this.end - this.start) * travel;
      f.s = this.from + (this.to - this.from) * t;
      f.x = f.s + side * hipWidth;
      // Changing target distances must not snap heading at touchdown.
      const gain = this.opening
        ? this.amplitude
        : this.previousGain + (this.amplitude - this.previousGain) * t;
      const envelope = gain * (this.opening ? t : this.closing ? 1 - t : 1);
      const weight = side * arc * gain * (side === this.direction ? 1 : 0.72);
      f.lift = Math.abs(weight) * 0.178;

      p.heading = -this.direction * 0.32 * envelope;
      p.sway = 0.082 * weight;
      p.bob = 0.027 * arc * gain;
      p.lean = 0.031 * envelope;
      p.nod = 0.012 * arc * gain;
      p.bank = 0.008 * weight - 0.018 * this.direction * envelope;
      p.swing = (p.feet[1].s - p.feet[0].s) / stepLength;
      if (u < 1 - 1e-9) return;
      this.progress = 0;
      f.s = this.to;
      f.x = f.s + side * hipWidth;
      f.lift = 0;
      this.station = this.end;
      this.moving = 1 - this.moving;
      if (this.closing) {
        this.direction = 0;
        p.following = false;
        p.heading = p.sway = p.bob = p.swing = p.nod = p.bank = p.lean = 0;
        // Consume the remainder on a reversal, after collecting both sides.
        if (
          !following ||
          Math.abs(destination - this.station) <
            (destination === 0 ? 1e-6 : 0.035)
        )
          return;
      }
    }
  }
}
