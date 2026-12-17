# SR Robot

SR Robot Studio is a WebGL2 mascot preview and animation controller. The workspace uses Node 24 and pnpm 10.33.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite. Drag horizontally or focus the canvas and use arrow keys. Reset view restores the camera. Pixel, Round and Line switch the default round eyes with a short blend that respects reduced motion. Run `pnpm test` for Node tests and `pnpm build` for strict TypeScript checks and a production viewer in examples/studio/dist.

## Layout

- packages/core/src/index.ts exposes createRobot(canvas), render(yawRadians, eyes) and dispose(). The caller owns the canvas dimensions and scheduling. Use a dedicated WebGL2 canvas.
- geometry.ts and gl.ts build and upload three indexed meshes for the elliptical shell, curved display and reusable limb geometry. The vertex shader expands corner signs and sphere normals into rounded boxes with per-axis bevels. Inverse radius scaling corrects the normals.
- model.ts holds part dimensions and poses. The original SVG in assets/sr-logo.svg is mapped to the chest. Pass createRobot(canvas, { logo: "/brand.svg" }) for a custom image or set logo to null to disable it. Use a same-origin or CORS-enabled URL.
- shaders.ts approximates studio lights and reflections. A 2D distance function on the display controls the LED shapes and halo.
- examples/studio owns the control panel and CSS shadow. player.ts handles pointer controls, visibility, resize and on-demand rendering. DPR is capped at two. The core has no framework or asset dependencies.

## Geometry experiment

Visit /benchmark.html on the dev server. Both paths draw one front-facing rounded box with diffuse lighting at 512 × 512 without MSAA. One warmup batch per path precedes seven alternating batches of 12 draws. Each batch includes clears and one synchronous pixel read. The in-app browser on Intel Arc 140V (ANGLE D3D11) measured median batch time divided by 12 of 0.192 ms for the mesh and 0.250 ms for the 48-step maximum ray marcher. These are wall-clock estimates sensitive to caching and driver scheduling. They do not predict whole-character FPS or mobile performance. Meshes also permit per-limb transforms without evaluating every part per pixel.

## Animation studio

Start with **Play sequence**. Select an animation to interrupt it. Selecting a raised hand again lowers it. Left and right refer to the screen in the front view. With Loop on, raises cycle through lift, hold and release. Blink works during other actions. Drag to rotate or tap the canvas on touch devices to blink. Use the viewfinder button to reset rotation, Reset pose for the robot and face, and Reset animation for the playback defaults.

### Core API

Call this from a browser with a dedicated canvas sized by CSS. The mounted player handles the clock. Dispose it on unmount.

```ts
import { mountRobot } from "@sr-robot/core"

const player = mountRobot(canvas)
const { robot } = player
robot.setExpression("happy")
robot.setEyeStyle("round")
player.setTracking("canvas") // "page" or "off" also supported
robot.playSequence(["walk", "stop", "look-around", "raise-hand", "wave", "jump"], {
  loop: false,
  onComplete: () => robot.setExpression("neutral")
})

// Later, when removing the canvas
// player.dispose()
```

The controller also exposes walk(), wave("left"), raiseHand("both", 2.4, true), point("right"), blink(), jump(), lookAround(), idle(), reset() and stop(). Raise duration is in seconds for the entire finite clip. The final boolean holds the midpoint until interrupted. Direct actions replace a sequence without firing its completion handler. stop() settles to neutral movement and suspends automatic gestures until the next action. request(action) applies priority for background requests. Jump outranks wave, raise or point, walk, look-around and idle in that order.

For deterministic playback construct AnimationController and pass elapsed seconds to tick(). The renderer accepts render(yaw, pose.eyes, pose, pixelsPerWorldUnit). Speed scales clip time. Pointer springs use real seconds. The mounted controller accepts speed, autoIdle, autoBlink and loop changes. Call player.wake() after changing those fields while asleep. Reduced motion disables idle movement, automatic blinks, tracking and travel. The studio keeps manual poses and expression changes available.

### Validation

The production studio measured 9.75 KB gzip for JavaScript including controls and the embedded logo. The in-app browser showed around 60 FPS during desktop sequence playback at 1280 × 720 and 60 FPS at idle in a 390 × 844 viewport. These are short requestAnimationFrame samples from a Windows desktop. Physical phone performance was not measured. The counter reads Resting when the scheduler stops continuous rendering. Automatic blinks can wake it with a timer.

See [desktop](docs/screenshots/studio.jpg) and [mobile](docs/screenshots/studio-mobile.jpg). The preview requires WebGL2. React, Next.js, scroll orchestration and distribution remain future work.
