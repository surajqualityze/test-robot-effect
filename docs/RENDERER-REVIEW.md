# SR Robot static renderer review

Both candidates are isolated from the Studio and its animation controller. No renderer has been selected. Run `pnpm dev` and open [/compare.html](http://127.0.0.1:5173/compare.html), or use [reverse order](http://127.0.0.1:5173/compare.html?reverse). The [diagnostic page](http://127.0.0.1:5173/diagnostics.html) checks shader initialization and a known-color readback without loading either robot.

| View | A · Procedural mesh | B · Unified SDF | Mask intersection / union | Mean absolute RGB error on shared pixels |
|---|---|---|---:|---:|
| Front | [Screenshot](screenshots/mesh-front.jpg) | [Screenshot](screenshots/sdf-front.jpg) | 99.63% | 0.68/255 |
| Three-quarter | [Screenshot](screenshots/mesh-three-quarter.jpg) | [Screenshot](screenshots/sdf-three-quarter.jpg) | 99.69% | 1.01/255 |
| Side | [Screenshot](screenshots/mesh-side.jpg) | [Screenshot](screenshots/sdf-side.jpg) | 99.27% | 1.13/255 |

The mask comparisons use raw GPU readbacks before the common background, shadow and JPEG capture. They compare the prototypes with each other. They cannot establish approval against the supplied reference. Mesh height was 474–475 of 512 pixels. The nominal head height is 72% of character height. Both use the same 0, 0.69 and π/2 radian yaw angles, pitch, orthographic framing, lighting, material shader, logo texture and circular eye coordinates. A uses the existing indexed oval and rounded mesh generators with a continuous notched body. B uses one implicit field with smooth unions and a 48-step bound. Sampling at grazing angles and normals around joins still differ.

## Environment and recovery

On Windows the Intel Arc 140V driver 32.0.101.6913 dated 2025-06-21 reported OK. Chromium's ANGLE backend identified that GPU and Direct3D 11. WebGL 2.0 and GLSL ES 3.00 were available at device pixel ratio 2. The drawing buffer was explicitly fixed at 512 × 512 without MSAA for both paths. The diagnostic shader returned RGBA (51,153,255,255) with GL error 0.

The original uninstrumented failure has no conclusive cause. During investigation the heavier comparison reproduced webglcontextlost and 37442 (CONTEXT_LOST_WEBGL) after successful linking and the first SDF readback. No matching Windows display recovery event was found in the queried period. The separate browser automation restriction is unrelated. A fresh tab worked. The revised version shares one monitored context, bounds the shader loop, avoids discarding inside the loop and derives normals from adjacent hits. The tests do not isolate any one of those changes as the cause. Both final runs ended with GL error 0 and no context loss or console errors. The page stops an interrupted measurement and requests a reload on restoration.

## Measurements

Two runs on the same desktop with a warmed browser cache. Values in each cell follow mesh-first / SDF-first order. First draw includes program creation, linking, renderer-specific setup, one draw and a synchronized pixel readback. It excludes the shared context and SVG upload (0.5 ms for decode and upload on each run). A preceding uncached-status-unknown run before the final contact shading adjustment measured 18.3 ms mesh and 152.4 ms SDF. Startup is cache-sensitive.

| Metric | A · Mesh | B · SDF |
|---|---:|---:|
| First draw, ms | 10.7 / 11.2 | 5.3 / 5.2 |
| Median synchronized draw, ms | 0.725 / 0.625 | 1.400 / 0.800 |
| Median GPU time, ms | 0.286 / 0.085 | 1.017 / 0.251 |
| Redraw FPS, two windows per run | 60.0, 60.0 / 59.0, 59.7 | 60.0, 60.0 / 59.3, 60.7 |
| Minified JS, bytes | 7,931 | 6,772 |
| Gzipped JS, bytes | 4,050 | 3,539 |
| Vertex + index buffer payload, bytes | 393,648 | 0 |

Each path submitted ten timed batches of four draws per run in alternating order, cycling angles. Each batch ended with a one-pixel readback. EXT_disjoint_timer_query_webgl2 supplied ten valid GPU samples per path per run. FPS counts frames submitted over two 90-frame requestAnimationFrame windows per path and is refresh-limited. GPU time is not a utilization percentage. Total VRAM, browser heap and GPU utilization were not measured. Both paths share an estimated 731,564-byte RGBA8 logo texture including mip levels. Buffer payloads exclude allocation overhead, driver internals and render targets.

Use `node examples/studio/comparison/measure.mjs` for independent Vite entry sizes including the inline SVG and excluding gallery and benchmark code. `node --test tests/static-review.test.mjs` passed 4/4, including a separate build of both review pages. `pnpm build` passed for the Studio. The pre-existing animation and geometry suites fail to import the removed parts export from the interrupted rig work. They were left unchanged.

A has a thin chin highlight and cleaner contours. B softens the head-body transition but exhibits more edge noise and a narrower visible visor in profile. A is the provisional recommendation for static rendering cost. No animated deformation or physical mobile hardware was evaluated.
