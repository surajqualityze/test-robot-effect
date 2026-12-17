import { createRobot } from "../../packages/core/src/renderer.ts";
const log = (s: string) =>
  (document.querySelector("pre")!.textContent += s + "\n");
async function check() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1536;
  const gl = canvas.getContext("webgl2", { antialias: false })!;
  const samples: Uint8ClampedArray[] = [];
  for (const width of [256, 512, 1024] as const) {
    const robot = createRobot(canvas, { logoResolution: width });
    const bytes = await robot.ready;
    robot.render();
    const crop = document.createElement("canvas");
    crop.width = 160;
    crop.height = 96;
    const ctx = crop.getContext("2d")!;
    ctx.drawImage(canvas, 688, 1214, 160, 96, 0, 0, 160, 96);
    const figure = document.createElement("figure");
    figure.append(crop, width + " px · " + bytes + " bytes");
    document.querySelector("main")!.append(figure);
    samples.push(ctx.getImageData(0, 0, 160, 96).data);
    robot.dispose();
  }
  samples.slice(0, 2).forEach((sample, i) => {
    let total = 0;
    for (let j = 0; j < sample.length; j += 4)
      total += Math.abs(sample[j] - samples[2][j]);
    log(
      [256, 512][i] +
        " vs 1024 · mean absolute red difference " +
        (total / (160 * 96)).toFixed(3) +
        "/255",
    );
  });
  canvas.width = canvas.height = 512;
  const start = performance.now();
  const robot = createRobot(canvas);
  await robot.ready;
  function pixels() {
    const data = new Uint8Array(512 * 512 * 4);
    gl.readPixels(0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, data);
    if (!data[4 * (256 * 512 + 256) + 3] || gl.getError())
      throw Error("Readback failed");
    return data;
  }
  const before = pixels();
  log(
    "Warm createRobot including SVG and whole frame readback " +
      (performance.now() - start).toFixed(2) +
      " ms",
  );
  const ext = gl.getExtension("WEBGL_lose_context");
  if (!ext) {
    robot.dispose();
    log("Loss extension unavailable");
    return;
  }
  const event = (name: string) =>
    new Promise((resolve) =>
      canvas.addEventListener(name, resolve, { once: true }),
    );
  const lost = event("webglcontextlost");
  ext.loseContext();
  await lost;
  log("Context lost · suspended " + robot.lost);
  const restored = event("webglcontextrestored");
  await new Promise((resolve) => setTimeout(resolve, 150));
  ext.restoreContext();
  await restored;
  await robot.ready;
  const after = pixels();
  log(
    "Restored · matching RGBA " +
      before.every((v, i) => v === after[i]) +
      " · lost " +
      robot.lost,
  );
  robot.dispose();
  robot.dispose();
  log("Disposed twice · GL error " + gl.getError());
}
check().catch((e) => log(String(e)));
