import test from "node:test";
import assert from "node:assert/strict";
import { roundedBox } from "../packages/core/src/geometry.ts";
import { parts } from "../packages/core/src/model.ts";
test("mesh uses valid triangles and unit normals", () => {
  const { vertices, indices } = roundedBox();
  assert.equal(indices.length, 6 * 13 * 13 * 6);
  assert.ok(indices.every((i) => i < vertices.length / 6));
  for (let i = 0; i < vertices.length; i += 6)
    assert.ok(Math.abs(Math.hypot(...vertices.slice(i, i + 3)) - 1) < 1e-6);
});
test("all part radii fit their boxes", () => {
  for (const p of parts)
    assert.ok(p.radius.every((r, i) => r > 0 && r <= p.half[i]));
});
test("renderer imports without DOM globals", async () => {
  assert.equal(
    typeof (await import("../packages/core/src/index.ts")).createRobot,
    "function",
  );
});

import { oval } from "../packages/core/src/geometry.ts";
import { blendEyes, shapes } from "../packages/core/src/eyes.ts";
test("shell and glass have valid, closed rings with unit normals", () => {
  for (const glass of [true, false]) {
    const { vertices, indices } = oval(glass);
    assert.ok(indices.every((i) => i < vertices.length / 6));
    for (let i = 0; i < vertices.length; i += 6)
      assert.ok(Math.abs(Math.hypot(...vertices.slice(i, i + 3)) - 1) < 1e-6);
    assert.ok(indices.slice(127 * 6, 128 * 6).includes(0));
  }
});
test("round LEDs and continuous eye transitions", () => {
  assert.deepEqual(shapes.round, [0.25, 0.25, 0.25]);
  for (const mode of ["pixel", "line"]) {
    const mid = blendEyes(shapes.round, mode, 0.5);
    assert.deepEqual(blendEyes(mid, "round", 0), mid);
    assert.deepEqual(blendEyes(mid, "round", 1), shapes.round);
    assert.ok(mid[2] < shapes.round[2] && mid[2] > shapes[mode][2]);
  }
});
