import { program, mesh } from "../../packages/core/src/gl.ts";
const canvas = document.querySelector("canvas")!;
const gl = canvas.getContext("webgl2", { antialias: false })!;
const box = mesh(gl);
const light =
  "vec4 shade(vec3 n){return vec4(vec3(.45+.4*dot(n,normalize(vec3(-1,2,1)))),1);}";
const a = program(
  gl,
  `layout(location=0) in vec3 n; layout(location=1) in vec3 s;
out vec3 N;void main(){N=n;gl_Position=vec4((s*vec3(.58,.36,.14)+.28*n)*vec3(1,1,-1),1);}`,
  `in vec3 N;out vec4 color;` +
    light +
    "void main(){color=shade(normalize(N));}",
);
const b = program(
  gl,
  "void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}",
  `
out vec4 color;` +
    light +
    `
void main(){
 vec3 p=vec3(gl_FragCoord.xy/256.-1.,1.);
 for(int i=0;i<48;i++){
 vec3 q=max(abs(p)-vec3(.58,.36,.14),0.);
 float d=length(q)-.28;
 if(d<.0005){color=shade(normalize(q)*sign(p));return;}
 p.z-=d;if(p.z<-.42)break;
 }
 discard;
}`,
);
gl.enable(gl.DEPTH_TEST);
const pixel = new Uint8Array(4);
function sample(p: WebGLProgram) {
  gl.useProgram(p);
  const t = performance.now();
  for (let i = 0; i < 12; i++) {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (p === a) box.draw();
    else gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.readPixels(256, 256, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  if (!pixel[0]) throw Error("empty frame");
  return (performance.now() - t) / 12;
}
sample(a);
sample(b);
const times = [[], []] as number[][];
for (let i = 0; i < 7; i++)
  for (const j of [i % 2, 1 - (i % 2)]) times[j].push(sample(j ? a : b));
const ext = gl.getExtension("WEBGL_debug_renderer_info");
document.querySelector("pre")!.textContent = JSON.stringify({
  renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
  medianMs: ["SDF", "mesh"].map((name, i) => [
    name,
    times[i].sort((x, y) => x - y)[3],
  ]),
});
box.dispose();
gl.deleteProgram(a);
gl.deleteProgram(b);
