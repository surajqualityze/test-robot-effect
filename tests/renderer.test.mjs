import { AnimationController } from "../packages/core/src/animation/controller.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { createRobot } from "../packages/core/src/renderer.ts";
import { kinds, parts, spec, halfFrame } from "../packages/core/src/model.ts";
import { logoWidth, mipBytes } from "../packages/core/src/logo.ts";
import { finish, space } from "../packages/core/src/shaders.ts";

test("approved neutral oval and continuous notched contour", () => {
  const get = (k) => parts.filter((p) => p.kind === k);
  assert.equal(halfFrame, 2.166);
  assert.deepEqual(get(kinds.shell)[0].half, [1.59, 1.44, 1.22]);
  assert.deepEqual(get(kinds.glass)[0].center, spec.head);
  assert.equal(get(kinds.body).length, 1);
  const body = get(kinds.body)[0];
  assert.equal(body.center[1] - body.half[1], -2);
  assert.match(space, /\.103\*max\(0\.,1\.-abs\(q.x\)\/.383\)/);
  assert.deepEqual(
    get(kinds.arm).map((a) => a.center),
    [
      [-0.69, -1.168, 0],
      [0.69, -1.168, 0],
    ],
  );
  assert.deepEqual(
    get(kinds.arm).map((a) => a.roll),
    [-0.31, 0.31],
  );
});
test("centered front chest decal fits the flat area and retains its mip budget", () => {
  assert.match(finish, /vec2\(p.x,body.y-p.y\)\/extent\+\.5/);
  assert.match(finish, /p.z>0\./);
  assert.equal(logoWidth, 0.44);
  assert.ok(logoWidth / 2 < spec.bodySize[0] - 0.255);
  assert.equal(mipBytes(256, 134), 45675);
  assert.equal(4 * mipBytes(512, 268), 731564);
});
function fixture(link = true) {
  const calls = {};
  const gl = new Proxy(
    {
      drawingBufferWidth: 512,
      drawingBufferHeight: 512,
      isContextLost: () => false,
      getProgramParameter: () => link,
      getAttachedShaders: () => [],
      getProgramInfoLog: () => "link error",
    },
    {
      get(obj, key) {
        if (key in obj) return obj[key];
        if (key === key.toUpperCase()) return key;
        return (...args) => {
          (calls[key] ??= []).push(args);
          if (key.startsWith("create")) return {};
          if (key === "getUniformLocation") return args[1];
        };
      },
    },
  );
  const canvas = new EventTarget();
  canvas.getContext = (k) => (k === "webgl2" ? gl : null);
  return { canvas, calls };
}
test("init, draw, loss, rebuild and idempotent final cleanup", async () => {
  const { canvas, calls } = fixture();
  const robot = createRobot(canvas, { logo: null });
  await robot.ready;
  assert.equal(calls.drawElements.length, 7);
  assert.equal(calls.createBuffer.length, 6);
  assert.equal(calls.createProgram.length, 1);
  const lost = new Event("webglcontextlost", { cancelable: true });
  canvas.dispatchEvent(lost);
  assert.ok(lost.defaultPrevented && robot.lost);
  robot.render(0.69, "pixel");
  assert.equal(calls.drawElements.length, 7);
  canvas.dispatchEvent(new Event("webglcontextrestored"));
  await robot.ready;
  assert.equal(calls.createProgram.length, 2);
  assert.deepEqual(calls.uniform1f.filter(([name]) => name === "yaw").at(-1), [
    "yaw",
    0.69,
  ]);
  robot.dispose();
  robot.dispose();
  canvas.dispatchEvent(new Event("webglcontextrestored"));
  for (const k of ["Buffer", "VertexArray", "Shader", "Texture", "Program"]) {
    const deleted = calls["delete" + k].map(([obj]) => obj);
    assert.equal(new Set(deleted).size, deleted.length);
    assert.equal(deleted.length, calls["create" + k].length);
  }
});
test("texture survives disposal of one owner on a shared context", async () => {
  const { canvas, calls } = fixture();
  const a = createRobot(canvas, { logo: null }),
    b = createRobot(canvas, { logo: null });
  await Promise.all([a.ready, b.ready]);
  assert.equal(calls.createTexture.length, 1);
  a.dispose();
  assert.equal(calls.deleteTexture, undefined);
  b.dispose();
  assert.equal(calls.deleteTexture.length, 1);
});
test("missing WebGL and failed links fail explicitly and release allocations", () => {
  assert.throws(() => createRobot({ getContext: () => null }), /WebGL2/);
  const { canvas, calls } = fixture(false);
  assert.throws(() => createRobot(canvas, { logo: null }), /link error/);
  assert.equal(calls.deleteTexture.length, 1);
  assert.equal(calls.deleteProgram.length, 1);
  assert.equal(calls.deleteShader.length, 2);
});

test("each scaled ellipsoid keeps its original shoulder through a wave", async () => {
  const { canvas, calls } = fixture();
  const robot = createRobot(canvas, { logo: null });
  await robot.ready;
  const r = new AnimationController();
  r.autoIdle = false;
  for (const hand of ["left", "right"]) {
    r.wave(hand);
    for (let i = 0; i < 180; i++) {
      const p = r.tick(1 / 60);
      robot.render(0, p.eyes, p);
      const vectors = calls.uniform3f;
      const centers = vectors.filter(([name]) => name === "center").slice(-2);
      const sizes = vectors.filter(([name]) => name === "halfSize").slice(-2);
      const rolls = calls.uniform1f
        .filter(([name]) => name === "roll")
        .slice(-7);
      for (const [j, side] of [
        [0, -1],
        [1, 1],
      ]) {
        const [, x, y] = centers[j],
          [, w, h] = sizes[j],
          rot = rolls[4 + 2 * j][1];
        const k = side < 0 ? p.leftRaise : p.rightRaise;
        const dx =
          (side * (0.05 * Math.cos(0.31) - 0.11 * Math.sin(0.31)) * w) /
          spec.armSize[0];
        const dy =
          ((-0.05 * Math.sin(0.31) - 0.11 * Math.cos(0.31)) * h) /
          spec.armSize[1];
        assert.ok(
          Math.abs(x - dx * Math.cos(rot) + dy * Math.sin(rot) - side * 0.64) <
            1e-9,
        );
        assert.ok(
          Math.abs(y - dx * Math.sin(rot) - dy * Math.cos(rot) + 1.058) < 1e-9,
        );
        assert.equal(h, spec.armSize[1] * (1 + 0.38 * k));
        if (side !== (hand === "left" ? -1 : 1) || i === 179)
          assert.equal(h, spec.armSize[1]);
      }
    }
  }
  robot.dispose();
});
