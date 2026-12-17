export type Vec = [number, number, number];
export const spec = {
  head: [0, 0.56, 0],
  shell: [1.59, 1.44, 1.22],
  ear: [1.63, 0.545, 0],
  earSize: [0.196, 0.386, 0.272],
  body: [0, -1.374, 0],
  bodySize: [0.638, 0.626, 0.449],
  arm: [0.69, -1.168, 0],
  armSize: [0.147, 0.239, 0.173],
} satisfies Record<string, Vec>;
export const angle = 0.31,
  bodyRadius = 0.255,
  earRadius = 0.178;

export type Vector = Vec;
export const halfFrame = 2.166;
// Indices shared with the vertex shader. Only shell and glass need dedicated buffers.
export const kinds = { ear: 0, shell: 1, glass: 2, body: 3, arm: 4 } as const;
function part(
  kind: number,
  center: Vec,
  half: Vec,
  r?: number,
  side = 1,
  roll = 0,
) {
  const radius: Vec = r ? [r, r, r] : half;
  return {
    kind,
    center: [center[0] * side, center[1], center[2]] as Vec,
    half,
    radius,
    roll,
  };
}
export const parts = [
  part(kinds.shell, spec.head, spec.shell),
  part(kinds.glass, spec.head, spec.shell),
  part(kinds.body, spec.body, spec.bodySize, bodyRadius),
  ...[-1, 1].flatMap((s) => [
    part(kinds.ear, spec.ear, spec.earSize, earRadius, s),
    part(kinds.arm, spec.arm, spec.armSize, undefined, s, s * angle),
  ]),
];
