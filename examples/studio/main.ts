import {
  mountRobot,
  type Action,
  type Expression,
  type Eyes,
  type Hand,
  type Tracking,
} from "@sr-robot/core";
const paths: Record<string, string> = {
  idle: "M5 13a7 7 0 1 0 14 0 7 7 0 1 0-14 0M10 12v2m4-2v2",
  walk: "M4 9h14m-4-4 4 4-4 4M6 15h4m-6 4h8",
  jump: "M12 17V4m-6 6 6-6 6 6M5 20h14",
  blink: "M2 12Q12 -2 22 12Q12 26 2 12M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  "look-around":
    "M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  "raise-left": "M6 19V5m-4 4 4-4 4 4M14 14h7",
  "raise-right": "M18 19V5m-4 4 4-4 4 4M3 14h7",
  "raise-both": "M6 19V5m-4 4 4-4 4 4M18 19V5m-4 4 4-4 4 4",
  "wave-left":
    "M5 6Q2 8 3 12m4-4Q5 10 6 12m4 3-2-5q0-2 2-1l2 3-2-7q1-2 2-1l3 7-1-7q1-2 2 0l2 7V7q1-2 2 0v8q-1 9-9 5l-5-5q0-2 2-1l2 1",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  view: "M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0",
  play: "M6 4v16l13-8z",
  drag: "M8 7C-2 9-1 17 14 17l-3-3m3 3-3 3M16 7c7 1 8 6 3 8",
};
paths["wave-right"] = paths["wave-left"];
const actions = [
  "idle",
  "walk",
  "jump",
  "blink",
  "look-around",
  "raise-both",
  "raise-left",
  "raise-right",
  "wave-left",
  "wave-right",
] as const;
const nameOf = (s: string) =>
  s[0].toUpperCase() + s.slice(1).replaceAll("-", " ");
const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
for (const action of actions) {
  const button = document.createElement("button");
  button.dataset.icon = action;
  button.textContent = nameOf(action);
  el("actions").append(button);
}
document
  .querySelectorAll<HTMLElement>("[data-icon]")
  .forEach((node) =>
    node.insertAdjacentHTML(
      "afterbegin",
      `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[node.dataset.icon!]}"/></svg>`,
    ),
  );
function start() {
  let previous = "",
    playing = false;
  const shadow = el("shadow");
  const walkButton =
    el("actions").querySelector<HTMLButtonElement>('[data-icon="walk"]')!;
  const player = mountRobot(document.querySelector("canvas")!, {
    onStats(fps, dpr) {
      el("stats").textContent =
        fps < 0
          ? ""
          : fps
            ? Math.round(fps) + " FPS · " + dpr.toFixed(1) + "×"
            : "Resting";
    },
    onFrame(p, unit) {
      shadow.style.transform = `translate(-50%,-50%) translate(${p.x * unit}px,${unit * (2.01 + p.air * 0.5)}px) scale(${unit / 100})`;
      shadow.style.opacity = String(0.85 - p.air * 0.89);
      const current =
        p.blink > 0.04
          ? "blink"
          : robot.walking && robot.state === "idle"
            ? "walk"
            : robot.state;
      const label = robot.state === "walk" ? "Stop walk" : "Walk";
      if (walkButton.lastChild!.textContent !== label)
        walkButton.lastChild!.textContent = label;
      if (previous === current) return;
      previous = current;
      el("state").textContent = nameOf(current);
      buttons.forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.icon === current)),
      );
    },
  });
  const robot = player.robot;
  const buttons =
    document.querySelectorAll<HTMLButtonElement>("#actions button");
  function sequence(active: boolean) {
    playing = active;
    el("sequence").setAttribute("aria-pressed", String(active));
    el("sequence").lastChild!.textContent = active
      ? "Stop sequence"
      : "Play sequence";
  }
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        const a = b.dataset.icon as Action | "blink";
        if (a === "blink") {
          robot.blink();
          return;
        }
        sequence(false);
        if (
          (a === "walk" && robot.state === "walk") ||
          a === "idle" ||
          (a === robot.state && a.startsWith("raise"))
        )
          robot.idle();
        else if (a.startsWith("raise")) robot.raiseHand(a.slice(6) as Hand);
        else robot.play(a);
      }),
  );
  el("sequence").onclick = () => {
    sequence(!playing);
    if (playing)
      robot.playSequence(
        ["walk", "stop", "look-around", "raise-hand", "wave", "jump", "idle"],
        { onComplete: () => sequence(false) },
      );
    else robot.idle();
  };
  const eyes = document.querySelectorAll<HTMLButtonElement>("[data-eye]");
  function select(style: Eyes) {
    robot.setEyeStyle(style);
    eyes.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.eye === style)),
    );
  }
  eyes.forEach((b) => (b.onclick = () => select(b.dataset.eye as Eyes)));
  input("mood").onchange = () =>
    robot.setExpression(input("mood").value.toLowerCase() as Expression);
  function configure() {
    robot.speed = +input("speed").value;
    el("value").textContent = robot.speed + "×";
    robot.autoIdle = input("autoIdle").checked;
    robot.autoBlink = input("autoBlink").checked;
    robot.loop = input("loop").checked;
    input("scope").disabled = !input("mouse").checked;
    player.setTracking(
      input("mouse").checked ? (input("scope").value as Tracking) : "off",
    );
    player.wake();
  }
  for (const id of ["speed", "mouse", "autoIdle", "autoBlink", "loop", "scope"])
    input(id).oninput = configure;
  el("view").onclick = player.resetView;
  el("reset").onclick = () => {
    sequence(false);
    robot.reset();
    player.resetView();
    select("round");
    input("mood").value = "Neutral";
  };
  el("defaults").onclick = () => {
    for (const id of ["mouse", "autoIdle", "autoBlink"])
      input(id).checked = true;
    input("loop").checked = false;
    input("speed").value = "1";
    input("scope").value = "canvas";
    configure();
    sequence(false);
    robot.idle();
  };
  configure();
  window.addEventListener("pagehide", (e) => {
    if (!e.persisted) player.dispose();
  });
}
try {
  start();
} catch (e) {
  document.querySelector("p")!.hidden = false;
  console.error(e);
}
