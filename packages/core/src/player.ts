import { halfFrame } from "./model.ts";
import { createRobot } from "./renderer.ts";
import { AnimationController, type Pose } from "./animation/controller.ts";

export type Tracking = "canvas" | "page" | "off";
export interface PlayerOptions {
  logo?: string | null;
  onFrame?: (pose: Pose, unit: number, yaw: number) => void;
  onStats?: (fps: number, dpr: number) => void;
}
// One scheduler owns all input, animation and drawing for an instance.
export function mountRobot(
  canvas: HTMLCanvasElement,
  options: PlayerOptions = {},
) {
  const renderer = createRobot(canvas, options);
  const events = new AbortController();
  const { signal } = events;
  const robot = new AnimationController(wake);
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let mode: Tracking = "canvas",
    yaw = 0,
    visible = false,
    frame = 0,
    timer = 0,
    last = 0;
  let unit = 1,
    ratio = 1,
    cap = 2,
    frames = 0,
    windowStart = 0;
  function wake() {
    if (renderer.lost || !visible || document.hidden || frame || signal.aborted)
      return;
    clearTimeout(timer);
    frame = requestAnimationFrame(draw);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    unit = Math.min(w, h) / (2 * halfFrame);
    robot.range = Math.max(0, Math.min(3, w / (2 * unit) - 1.93));
    ratio = Math.min(devicePixelRatio, cap, Math.sqrt(2400000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    wake();
  }
  function draw(now: number) {
    frame = 0;
    if (!last) windowStart = now;
    const dt = last ? Math.max(0, (now - last) / 1000) : 0;
    last = now;
    if (!dt) options.onStats?.(-1, ratio);
    const pose = robot.tick(Math.min(0.08, dt));
    const scale = unit / (1 + pose.air / (2 * halfFrame));
    renderer.render(yaw, pose.eyes, pose, scale * ratio);
    options.onFrame?.(pose, scale, yaw);
    if (dt) frames++;
    if (now - windowStart >= 1000) {
      const fps = (frames * 1000) / (now - windowStart);
      options.onStats?.(fps, ratio);
      frames = 0;
      windowStart = now;
      if (fps < 42 && ratio > 1) {
        cap = Math.max(1, ratio - 0.25);
        resize();
      }
    }
    if (robot.active) wake();
    else if (!frame) {
      last = frames = 0;
      options.onStats?.(0, ratio);
      const delay = robot.blinkDelay;
      if (Number.isFinite(delay))
        timer = window.setTimeout(() => robot.blink(), delay * 1000);
    }
  }
  function visibility() {
    if (visible && !renderer.lost && !document.hidden) {
      wake();
      return;
    }
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    last = frame = frames = 0;
  }
  canvas.addEventListener("webglcontextlost", visibility, { signal });
  canvas.addEventListener("webglcontextrestored", visibility, { signal });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visibility();
  });
  observer.observe(canvas);
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  document.addEventListener("visibilitychange", visibility, { signal });
  function reduce() {
    robot.reduced = preference.matches;
    wake();
  }
  preference.addEventListener("change", reduce, { signal });
  reduce();
  let drag: number | null = null,
    lastX = 0,
    startX = 0;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      drag = e.pointerId;
      startX = e.clientX;
      lastX = e.clientX;
      canvas.setPointerCapture(drag);
      robot.track(null);
    },
    { signal },
  );
  canvas.addEventListener(
    "lostpointercapture",
    () => {
      drag = null;
      robot.track(null);
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!visible) return;
      if (drag === e.pointerId) {
        yaw -= (e.clientX - lastX) / unit;
        lastX = e.clientX;
        wake();
        return;
      }
      if (
        mode === "off" ||
        drag !== null ||
        (mode === "canvas" && e.target !== canvas)
      )
        return;
      const rect = canvas.getBoundingClientRect();
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      robot.track([
        clamp((e.clientX - rect.left - rect.width / 2) / unit / 2),
        clamp(
          (rect.top + rect.height / 2 - unit * 0.37 - e.clientY) / unit / 1.75,
        ),
      ]);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      if (mode === "canvas") robot.track(null);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerType === "touch" && Math.abs(e.clientX - startX) < 6)
        robot.blink();
    },
    { signal },
  );
  document.documentElement.addEventListener(
    "pointerleave",
    () => robot.track(null),
    { signal },
  );
  window.addEventListener("blur", () => robot.track(null), { signal });
  canvas.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        yaw += e.key === "ArrowLeft" ? 0.15 : -0.15;
        wake();
      }
    },
    { signal },
  );
  resize();
  return {
    robot,
    wake,
    setTracking(value: Tracking) {
      mode = value;
      robot.track(null);
    },
    resetView() {
      yaw = 0;
      wake();
    },
    dispose() {
      events.abort();
      observer.disconnect();
      sizes.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      renderer.dispose();
    },
  };
}
