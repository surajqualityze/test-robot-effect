# Walk study · before implementation

Decoded all 1,502 frames of the 720 × 414 clip at 60 fps and all 226 frames of the 1546 × 1080 recording at 30 fps. Measured screen-space landmarks at native frame cadence, with sampled crops for visual inspection. The larger recording isolates the contour best. Perspective, occlusion, cursor, blinks and background lettering limit precision.

- First clip: the opening entrance, wave near frame 200, stationary interval around 760–1100, later wave and jump are separate actions. During the crossing around 290–350 the torso moves from about x386 to x313. The same lower corner rises near 300 and 340. Across 440–520 the cadence varies slightly. The robot turns partway toward travel, keeping its face visible.
- Second clip: still to about frame 10, travel right through about 104, ease into a hold through 125, reverse until about 184, settle through 225. From 30 to 90 the torso goes x510 to x1007, about 249 px/s for an 841 px tall character. Successive right lifts near 35, 55, 75 and 95 alternate with left lifts near 45, 65 and 85. Target 0.667 s per cycle, 3 steps/s, 0.39 model units per step.
- Bottom corner height difference at peak is about 25–40 px. The supporting edge stays near y935–943. The central notch persists. The lifted side rolls up while the opposite side bears weight. The crown moves only about 4–8 px vertically. The head center trails or leads the lower center by roughly 20–37 px and the eyes bank several degrees. Gaze shifts and the final look up are separate from gait. A small directional bias is visible but exact depth and pitch cannot be recovered from a front view.
- Arms stay tucked. The near arm moves slightly outward and back as weight transfers, with the far arm partially hidden. Exact depth phase is inferred. Avoid a large sideways wave.
- Existing mismatch: the planner takes 1.1 seconds per regular step and turns about 70 degrees. Its calculated contact points never reach the shader. The renderer lifts the whole rigid body and adds the same large in-plane rotation to both arms. The smallest correction is to sample a common travel phase, anchor the supporting corner in the existing vertex transform and use the same phase for compact arm and head responses. Keep rest vertices, materials and idle unchanged.

## Implementation and review

[Revised walk](SR-walk.mp4) · [Reference, revision, baseline and lower contour](walk-comparison.mp4)

Both files contain 226 decoded frames at 30 fps (7.53 s). The comparison uses the second recording at its original timing. The two WebGL versions use the same 800 × 560 canvas and scale, with idle and blinking disabled. They start at their respective left travel limits. Walk commands at frames 11 and 121 and a stop at 178 approximate the recorded crossings. The baseline moves less far and is still crossing when interrupted. The detail pane follows the revised chest. Reference footage stays local.

- packages/core/src/animation/gait.ts coordinates support, lift, travel, head response, lean and arm swing. A complete steady cycle takes 20 frames at 30 Hz. First and last steps ease the travel. Stop finishes a landing and collects the trailing side.
- packages/core/src/animation/controller.ts handles cadence, timed sequences and resizing during a step. The walk reuses pose and spring storage.
- packages/core/src/renderer.ts applies these offsets to the existing mesh. The supporting corner is pinned through midstance with limited shear during the roll. Arm pivots move in opposite depth directions. Rest geometry, materials and logo are unchanged.
- examples/studio/main.ts switches Walk to Stop walk. Use Loop for repeat crossings, Speed for playback and Reset pose to recenter.
- tests/walk.test.mjs checks reference timing, planted supports, matched 30/60 Hz samples at 0.5× and 1×, repeated stops, short lanes and mid-crossing resize.

The contact sides agree at frames 35, 45, 145 and 155. SR faces more toward the viewer, has less gaze variation, and finishes farther left. Shoulder depth is inferred. Small contact drift remains possible near toe-off and landing as the contour rolls. No added joints or new rendering dependencies.

The final 800 × 560 desktop run measured 60.0 FPS before and after over 180 redraws per version. An earlier run measured 60.3 and 57.5. Studio briefly fell to 19 FPS during concurrent capture and returned to about 60. The restarted Studio showed 60 FPS at 2× during looped walking and resizing to 390 × 844. This is desktop testing only. WebGL restoration matched every RGBA byte and double disposal returned GL error zero. Verified all eye modes, drag, reset and stop. All 27 tests passed. TypeScript and Vite production build passed at 12.64 kB gzip for Studio JS versus 11.85 kB before.
