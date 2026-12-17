import type { Vector } from "./model.ts";
export const shapes: Record<"round" | "pixel" | "line", Vector> = {
  round: [0.25, 0.25, 0.25],
  pixel: [0.249, 0.249, 0.078],
  line: [0.25, 0.046, 0.046],
};
export type Eyes = keyof typeof shapes;
export function blendEyes(from: Vector, to: Eyes, t: number): Vector {
  const ease = t * t * (3 - 2 * t);
  return from.map((v, i) => v + (shapes[to][i] - v) * ease) as Vector;
}
