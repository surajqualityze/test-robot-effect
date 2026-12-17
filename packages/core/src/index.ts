export {
  AnimationController,
  expressions,
  type Expression,
  type Pose,
} from "./animation/controller.ts";
export type { Action, Hand } from "./animation/motion.ts";
export { shapes, blendEyes, type Eyes } from "./eyes.ts";
export { mountRobot, type Tracking } from "./player.ts";
export { createRobot } from "./renderer.ts";
