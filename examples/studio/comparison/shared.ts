import type { Logo } from "../../../packages/core/src/logo.ts";
export * from "../../../packages/core/src/model.ts";
export * from "../../../packages/core/src/shaders.ts";
export { loadLogo } from "../../../packages/core/src/logo.ts";
export const size = 512;
export interface StaticRenderer {
  draw: (yaw: number) => void;
  dispose: () => void;
  geometryBytes: number;
}
export type Factory = (
  gl: WebGL2RenderingContext,
  logo: Logo,
) => StaticRenderer;
