import { roundedBox } from "./geometry.ts";
export function program(
  gl: WebGL2RenderingContext,
  vert: string,
  frag: string,
) {
  const p = gl.createProgram();
  if (!p) throw Error("Program allocation failed");
  for (const [kind, src] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) {
      gl.deleteProgram(p);
      throw Error("Shader allocation failed");
    }
    gl.shaderSource(
      shader,
      "#version 300 es\nprecision highp float;\nprecision highp int;\n" + src,
    );
    gl.compileShader(shader);
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const error =
      gl
        .getAttachedShaders(p)
        ?.map((s) => gl.getShaderInfoLog(s))
        .join(" ")
        .trim() || gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw Error(error || "Shader link failed");
  }
  return p;
}
export function mesh(gl: WebGL2RenderingContext, data = roundedBox()) {
  const { vertices, indices } = data;
  const v = gl.createBuffer(),
    i = gl.createBuffer();
  const vao = gl.createVertexArray();
  if (!v || !i || !vao) {
    gl.deleteBuffer(v);
    gl.deleteBuffer(i);
    gl.deleteVertexArray(vao);
    throw Error("Mesh allocation failed");
  }
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, v);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  for (const k of [0, 1]) {
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12);
  }
  return {
    draw() {
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
    dispose() {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(v);
      gl.deleteBuffer(i);
    },
  };
}
