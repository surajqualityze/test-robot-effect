import { monitor } from "./diagnostics.ts";
import { make as mesh } from "./comparison/mesh.ts";
import { make as sdf } from "./comparison/sdf.ts";
import { loadLogo, size, type StaticRenderer } from "./comparison/shared.ts";
const log = (message: string) =>
  (document.querySelector("pre")!.textContent += message + "\n");
const button = document.querySelector<HTMLButtonElement>("#run")!;
const source = document.createElement("canvas");
source.width = source.height = size;
const labels = ["Mesh", "SDF"];
const views = ["Front", "Three-quarter", "Side"];
const angles = [0, 0.69, Math.PI / 2];
const frame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));
const median = (times: number[]) =>
  times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
const ms = (n: number) => n.toFixed(3) + " ms";
const pixel = new Uint8Array(4);
function validate(gl: WebGL2RenderingContext) {
  gl.readPixels(256, 256, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  const error = gl.getError();
  if (error || !pixel[3] || gl.isContextLost())
    throw Error(
      "Invalid frame, GL error " + error + ", lost " + gl.isContextLost(),
    );
}
function snapshot(i: number, j: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, "#9daab6");
  bg.addColorStop(1, "#d2d6d9");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(231, 494);
  ctx.scale(1, 0.068);
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 184);
  shadow.addColorStop(0, "#283b5666");
  shadow.addColorStop(1, "#283b5600");
  ctx.fillStyle = shadow;
  ctx.fillRect(-185, -185, 370, 370);
  ctx.restore();
  ctx.drawImage(source, 0, 0);
  const figure = document.createElement("figure");
  figure.style.setProperty("--view", String(j));
  figure.style.setProperty("--order", String(i * 3 + j));
  const caption = document.createElement("figcaption");
  caption.textContent = labels[i] + " · " + views[j];
  figure.append(canvas, caption);
  document.querySelector("main")!.append(figure);
}
async function benchmark(
  gl: WebGL2RenderingContext,
  renderers: StaticRenderer[],
) {
  button.disabled = true;
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  const stats = renderers.map(() => ({
    gpu: [] as number[],
    cpu: [] as number[],
    wall: [] as number[],
    fps: [] as number[],
  }));
  for (let pass = 0; pass < 10; pass++) {
    for (const i of [pass % 2, 1 - (pass % 2)]) {
      const r = renderers[i],
        s = stats[i],
        yaw = angles[pass % 3];
      await frame();
      const q = timer ? gl.createQuery() : null;
      if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
      const start = performance.now();
      for (let n = 0; n < 4; n++) r.draw(yaw);
      s.cpu.push((performance.now() - start) / 4);
      if (q) gl.endQuery(timer.TIME_ELAPSED_EXT);
      validate(gl);
      s.wall.push((performance.now() - start) / 4);
      if (q) {
        for (
          let wait = 0;
          wait < 10 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);
          wait++
        )
          await frame();
        if (
          gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) &&
          !gl.getParameter(timer.GPU_DISJOINT_EXT)
        ) {
          const elapsed = gl.getQueryParameter(q, gl.QUERY_RESULT) / 4e6;
          if (elapsed > 0) s.gpu.push(elapsed);
        }
        gl.deleteQuery(q);
      }
    }
  }
  // Sustained redraw of static frames, paced by the browser.
  for (const i of [0, 1, 1, 0]) {
    const start = await frame();
    let end = start;
    for (let j = 0; j < 90; j++) {
      renderers[i].draw(angles[Math.floor(j / 30)]);
      end = await frame();
    }
    validate(gl);
    stats[i].fps.push(90000 / (end - start));
  }
  stats.forEach((s, i) =>
    log(
      labels[i] +
        " · median CPU submit " +
        ms(median(s.cpu)) +
        " · median synchronized draw " +
        ms(median(s.wall)) +
        " · median GPU " +
        (s.gpu.length
          ? ms(median(s.gpu)) + " (" + s.gpu.length + " valid samples)"
          : "unavailable") +
        " · FPS " +
        s.fps.map((n) => n.toFixed(1)).join(" / "),
    ),
  );
  log(
    "Post-run GL error " +
      gl.getError() +
      " · context lost " +
      gl.isContextLost(),
  );
  button.disabled = false;
}
async function run() {
  const gl = monitor(source, log);
  source.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    button.disabled = true;
    log("Benchmark stopped. Discard the interrupted run.");
  });
  source.addEventListener("webglcontextrestored", () =>
    log("Context restored. Reload to recreate resources."),
  );
  const started = performance.now();
  const logo = loadLogo(gl);
  const texture = await logo.ready;
  gl.finish();
  log(
    "Shared SVG decode + texture setup " +
      ms(performance.now() - started) +
      " · " +
      texture +
      " bytes including mipmaps",
  );
  const renderers: StaticRenderer[] = [];
  const masks: Uint8Array[] = [];
  for (const i of location.search === "?reverse" ? [1, 0] : [0, 1]) {
    await frame();
    const start = performance.now();
    const r = [mesh, sdf][i](gl, logo);
    renderers[i] = r;
    r.draw(0);
    validate(gl);
    log(
      labels[i] +
        " · compiled, linked and rendered · first draw incl. setup " +
        ms(performance.now() - start) +
        " · vertex/index data " +
        r.geometryBytes +
        " bytes",
    );
    for (let j = 0; j < 3; j++) {
      await frame();
      r.draw(angles[j]);
      validate(gl);
      snapshot(i, j);
      const bytes = new Uint8Array(size * size * 4);
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      masks[i * 3 + j] = bytes;
    }
  }
  for (let j = 0; j < 3; j++) {
    let intersection = 0,
      union = 0,
      diff = 0,
      count = 0,
      top = size,
      bottom = 0;
    const a = masks[j],
      b = masks[j + 3];
    for (let k = 0; k < a.length; k += 4) {
      if (a[k + 3] || b[k + 3]) union++;
      if (a[k + 3]) {
        const y = Math.floor(k / (4 * size));
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      if (a[k + 3] && b[k + 3]) {
        intersection++;
        for (let ch = k; ch < k + 3; ch++) {
          diff += Math.abs(a[ch] - b[ch]);
          count++;
        }
      }
    }
    log(
      views[j] +
        " · silhouette IoU " +
        ((100 * intersection) / union).toFixed(2) +
        "% · avg RGB difference " +
        (diff / count).toFixed(2) +
        "/255 · mesh height " +
        (bottom - top + 1) +
        " px",
    );
  }
  masks.length = 0;
  button.disabled = false;
  button.onclick = () => benchmark(gl, renderers).catch((e) => log(String(e)));
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    renderers.forEach((r) => r.dispose());
    logo.dispose();
  });
}
run().catch((e) => log(String(e)));
