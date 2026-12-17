export const clips = {
  idle: [1, 0],
  stop: [0.35, 0],
  "look-around": [3, 1],
  walk: [4.8, 2],
  "raise-left": [2.4, 3],
  "raise-right": [2.4, 3],
  "raise-both": [2.4, 3],
  "wave-left": [2.3, 4],
  "wave-right": [2.3, 4],
  "point-left": [1.8, 3],
  "point-right": [1.8, 3],
  jump: [1.24, 5],
} as const;
export type Action = keyof typeof clips;
export type Hand = "left" | "right" | "both";
export function rest() {
  return {
    air:0,neck:0,lean:0,
    y: 0,
    roll: 0,
    tilt: 0,
    turn: 0,
    pitch: 0,
    bodyTurn: 0,
    left: 0,
    right: 0,
    leftRaise: 0,
    rightRaise: 0,
    stretch: 1,
    gazeX: 0,
    gazeY: 0,
  };
}
export type Motion = ReturnType<typeof rest>;
export const keys = Object.keys(rest()) as (keyof Motion)[];
const { sin, cos, PI } = Math;
const tau = 2 * PI;
function ramp(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}
function glance(p: Motion, t: number) {
  const left = ramp(t * 9) - ramp((t - 0.29) * 8);
  const right = ramp((t - 0.35) * 7) - ramp((t - 0.8) * 6);
  p.gazeX = 0.3 * (right - left);
  p.gazeY = 0.19 * (ramp((t - 0.57) * 9) - ramp((t - 0.84) * 7));
  p.turn = -p.gazeX * 0.85;
  p.pitch = -p.gazeY * 0.62;
  p.tilt = p.gazeX * 0.26;
}
const neutral = rest();
export function sample(
  action: Action,
  t: number,
  clock: number,
  autoIdle: boolean,
  p: Motion = rest(),
) {
  Object.assign(p, neutral);
  const envelope = ramp(t * 5) * ramp((1 - t) * 5);
  if (action === "idle" && autoIdle) {
    p.neck=.021*sin(clock*2.15-.7)
p.lean=.018*sin(clock*1.3)
p.pitch=.023*sin(clock*1.87)
p.y = 0.013 * sin(clock * 2.15);
    p.tilt = 0.025 * sin(clock * 1.52);
    p.roll = 0.018 * sin(clock * 2);
    p.left = 0.069 * sin(clock * 2.15 + 0.3);
    p.right = 0.069 * sin(clock * 2.15 - 0.3);
    if (clock % 11 > 8) glance(p, ((clock % 11) - 8) / 3);
  } else if (action === "look-around") glance(p, t);
  else if (action === "jump") {    const u = Math.max(0, Math.min(1, (t - 0.2) / 0.55));
    const squash =
      sin(PI * Math.min(1, t / 0.24)) ** 2 +
      sin(PI * Math.max(0, (t - 0.72) / 0.28)) ** 2;
    p.air=2.39*u*(1-u)
p.y=p.air-.098*squash
p.neck=.024*sin(tau*u)-.036*squash
p.lean=.035*sin(PI*u)
    p.stretch = 1 + 0.037 * sin(PI * u) - 0.054 * squash;
    p.left = p.right = 1.45 * sin(PI * u);
    p.pitch = -0.12 * sin(tau * u);
  } else if (action === "point-left" || action === "point-right") {
    const side = action === "point-left" ? -1 : 1;
    p[side < 0 ? "left" : "right"] = 1.23 * envelope;
    p.turn = -side * 0.28 * envelope;
    p.gazeX = side * 0.29 * envelope;
  } else if (action.startsWith("wave") || action.startsWith("raise")) {
    const wave = action.startsWith("wave");
    const swing = wave
      ? 0.38 *
        sin((6 * PI * (t - 0.2)) / 0.56) *
        ramp((t - 0.2) * 12) *
        ramp((0.76 - t) * 12)
      : 0;
    const angle = envelope * ((wave ? 1.66 : 1.84) + swing);
    // The envelope stays high while the wave oscillates.
    if (!action.endsWith("right")) {
      p.left = angle;
      p.leftRaise = envelope;
    }
    if (!action.endsWith("left")) {
      p.right = angle;
      p.rightRaise = envelope;
    }
    p.tilt = (p.right - p.left) * 0.073;
    p.y = 0.017 * envelope;
  }
  return p;
}

