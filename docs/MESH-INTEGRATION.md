# Option A integration review

Pending visual approval. The [prior measurements](RENDERER-REVIEW.md), original comparisons and SDF remain available. Run pnpm dev and open / for Studio, /compare.html and /compare.html?reverse for paired measurements, and /verify.html for texture crops and forced loss. These review routes are development tools. The production entry is Studio.

## Visual checks

Studio and the mesh review use the same core draw implementation. The shell and face share a center and oval geometry. Seven draws cover the shell, glass, notched body, two ears and two arms. There are no rendered legs, boots or neck. The half-frame stays at 2.166 on the shorter dimension, with the original 0.047 rad pitch. The existing jump pose gets temporary vertical clearance to avoid clipping. The Studio background and ground shadow remain separate from the WebGL canvas.

[Front](screenshots/integrated-front.jpg) · [Three-quarter](screenshots/integrated-three-quarter.jpg) · [Side](screenshots/integrated-side.jpg)

The neutral captures use round eyes and disable auto idle, tracking and blink for repeatability. Verified pixel and line eyes, reset view and drag in the browser. The 390 × 844 responsive layout check was desktop emulation. Mesh height in the 512 square review was 474, 475 and 475 px respectively. Mesh/SDF silhouette overlap was 99.63%, 99.69% and 99.27%. This measures agreement between prototypes, not similarity to the supplied art.

## Memory and logo

[Enlarged chest crops and recovery check](screenshots/logo-review.jpg). Same SVG, drawn into a 1536 square WebGL frame. Each crop covers 160 × 96 pixels and is shown at double size. Mean absolute red-channel differences against 1024 were 0.790/255 at 256 and 0.652/255 at 512. All three preserved the strokes and separate dot. Selected 256 because the larger textures showed little visible benefit even here.

| Texture | Mip payload in bytes |
| --- | ---: |
| Previous RGBA8 512 | 731,564 |
| R8 256 | 45,675 |
| R8 512 | 182,891 |
| R8 1024 | 729,835 |

Payload sums actual raster mip dimensions down to 1 × 1, excluding driver overhead. The default black mark stores coverage only. Custom color assets use RGBA. The context-local cache shares a texture until its final owner releases it. Separate WebGL contexts require separate textures. No per-frame uploads.

## Desktop results

Chromium WebGL2, GLSL ES 3.00, Intel Arc 140V via ANGLE D3D11, DPR 2. Fixed 512 square buffer without MSAA. Results use the core mesh draw call at neutral pose, excluding Studio DOM and controller overhead. Baseline columns use the earlier two runs. New runs were mesh first, SDF first, then mesh first again.

| Metric | Previous mesh | Integrated mesh |
| --- | --- | --- |
| First frame including program, buffers and one-pixel readback, ms | 10.7 / 11.2 | 26.6 / 30.3 / 31.3 |
| Shared SVG setup separately, ms | 0.5 / 0.5 | 8.3 / 6.1 / 5.8 |
| Median CPU submission elapsed, ms | unrecorded | 0.075 / 0.050 / 0.100 |
| Median synchronized draw, ms | 0.725 / 0.625 | 0.850 / 1.200 / 1.025 |
| Median GPU draw, ms | 0.286 / 0.085 | 0.123 / 0.290 / 0.304 |
| FPS per pair of windows | 60.0, 60.0 / 59.0, 59.7 | 59.7, 59.7 / 60.0, 60.0 / 59.7, 59.3 |
| Geometry payload, bytes | 393,648 | 393,648 |
| Isolated mesh plus loader gzip bytes | 4,050 | 5,349 |

Ten batches of four draws per path per run, alternating order. CPU submission uses performance.now before readback, so timer granularity and driver stalls matter. Synchronized time includes readback. Each run returned ten valid GPU queries per path and two 90-frame refresh-limited windows. Post-run GL error was zero and no unexpected loss occurred. Paired SDF GPU medians were 0.341 / 0.815 / 0.823 ms. Its synchronized medians were 1.050 / 1.700 / 1.650 ms. Retain A provisionally for lower paired draw cost and approved shape. Startup and synchronized times increased relative to the historical runs. Browser cache and system load were uncontrolled, so the cause is unresolved.

A separate warm createRobot check including SVG and full 512 square readback took 28.2 ms on the final run. WEBGL_lose_context suspended drawing, then the same canvas rebuilt its program, buffers and texture. Every RGBA byte matched after restoration. Double disposal produced GL error zero. The cause of the earlier spontaneous loss remains unknown. Total VRAM and GPU utilization were unavailable. Physical mobile performance remains unverified.

## Build and changed files

pnpm test passed 22/22. pnpm build passed TypeScript and Vite. Studio JS was 27.36 kB minified, 11.85 kB gzip. The standalone createRobot entry including lifecycle code was 11,998 bytes minified and 5,741 bytes gzip via node examples/studio/comparison/measure.mjs.

- packages/core/src/ — gl.ts, logo.ts, model.ts, player.ts, renderer.ts, shaders.ts
- examples/studio/ — main.ts, style.css, compare.ts, verify.html, verify.ts
- examples/studio/comparison/ — mesh.ts, shared.ts, sdf.ts, measure.mjs
- tests/ — animation.test.mjs, renderer.test.mjs, static-review.test.mjs
- docs/ — MESH-INTEGRATION.md and the four screenshots linked above

Existing pose inputs remain available. No animation engine files changed. No publication or Git operations.
