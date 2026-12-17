import test from "node:test";
import assert from "node:assert/strict";
import {
  spec,
  size,
  angle,
  bodyRadius,
  earRadius,
} from "../examples/studio/comparison/shared.ts";
import { oval, roundedBox } from "../packages/core/src/geometry.ts";
import { build } from "vite";
import { resolve } from "node:path";

test("compact body meets the shell and head dominates the height", () => {
  const top = spec.head[1] + spec.shell[1];
  const bottom = spec.body[1] - spec.bodySize[1];
  const ratio = (2 * spec.shell[1]) / (top - bottom);
  assert.ok(ratio > 0.7 && ratio < 0.74);
  assert.ok(spec.head[1] - spec.shell[1] < spec.body[1] + spec.bodySize[1]);
  assert.ok(spec.bodySize[0] / spec.shell[0] < 0.41);
  assert.equal(size, 512);
});
test("arm placement overlaps the torso and all bevels stay in bounds", () => {
  const radius = Math.hypot(
    spec.armSize[0] * Math.cos(angle),
    spec.armSize[1] * Math.sin(angle),
  );
  assert.ok(spec.arm[0] - radius < spec.bodySize[0]);
  assert.ok(spec.arm[0] + radius < 0.87);
  assert.ok(Math.min(...spec.bodySize) >= bodyRadius);
  assert.ok(Math.min(...spec.earSize) >= earRadius);
});
test("mesh indices, center meridian and buffer accounting", () => {
  const data = [roundedBox(10, true), oval(), oval(true)];
  let bytes = 0;
  for (const { vertices, indices } of data) {
    assert.ok(indices.every((i) => i < vertices.length / 6));
    assert.ok(vertices.every(Number.isFinite));
    bytes += vertices.byteLength + indices.byteLength;
  }
  assert.equal(bytes, 393648);
  const v = data[0].vertices;
  assert.ok(v.some((x, i) => i % 6 === 3 && x === 0 && v[i + 1] === -1));
});
test("build standalone review and diagnostic pages without the studio or animation engine", async () => {
  const result = await build({
    root: resolve("examples/studio"),
    logLevel: "error",
    build: {
      write: false,
      rollupOptions: {
        input: ["compare", "verify", "diagnostics"].map((name) =>
          resolve("examples/studio", name + ".html"),
        ),
      },
    },
  });
  const names = result.output.map((entry) => entry.fileName);
  assert.ok(
    names.includes("compare.html") && names.includes("diagnostics.html"),
  );
  const modules = result.output.flatMap((entry) =>
    Object.keys(entry.modules ?? {}),
  );
  assert.ok(modules.some((id) => id.endsWith("/sdf.ts")));
  assert.ok(modules.some((id) => id.endsWith("/core/src/renderer.ts")));
  assert.ok(!modules.some((id) => id.includes("/animation/")));
});
