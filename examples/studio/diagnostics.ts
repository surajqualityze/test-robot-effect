import { program } from "../../packages/core/src/gl.ts";
export function monitor(canvas: HTMLCanvasElement, log: (s: string) => void) {
  for (const name of [
    "webglcontextcreationerror",
    "webglcontextlost",
    "webglcontextrestored",
  ]) {
    canvas.addEventListener(name, (e) =>
      log(name + " " + (e as WebGLContextEvent).statusMessage),
    );
  }
  log(
    "DPR " +
      window.devicePixelRatio +
      " · WebGL2 API " +
      typeof WebGL2RenderingContext,
  );
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw Error("WebGL2 context unavailable");
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  log(
    gl.getParameter(gl.VERSION) +
      " · " +
      gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
  );
  log(
    ext
      ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER),
  );
  log(
    "GPU timer queries " + !!gl.getExtension("EXT_disjoint_timer_query_webgl2"),
  );
  return gl;
}
const out = document.querySelector("pre");
if (out && location.pathname.endsWith("diagnostics.html")) {
  const log = (value: string) => (out.textContent += value + "\n");
  try {
    const gl = monitor(document.querySelector("canvas")!, log);
    const p = program(
      gl,
      "void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}",
      "out vec4 c;void main(){c=vec4(.2,.6,1.,1.);}",
    );
    gl.useProgram(p);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const pixel = new Uint8Array(4);
    gl.readPixels(80, 80, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    log(
      "Compile/link OK · pixel " +
        pixel +
        " · glError " +
        gl.getError() +
        " · lost " +
        gl.isContextLost(),
    );
    gl.deleteProgram(p);
  } catch (e) {
    log(String(e));
  }
}
