import { mesh } from "./gl.ts";
import { oval, roundedBox } from "./geometry.ts";
import { finish, pipeline, space } from "./shaders.ts";
import { parts, kinds, halfFrame, type Vector } from "./model.ts";
import { loadLogo, type Logo, type Resolution } from "./logo.ts";
import { shapes, type Eyes } from "./eyes.ts";
import type { Pose } from "./animation/controller.ts";
const vertex =
  space +
  `
layout(location=0) in vec3 normal;
layout(location=1) in vec3 corner;
uniform vec3 center,halfSize,radius;
uniform float roll;
uniform vec2 scale;
uniform vec3 offset,headAngles;
uniform vec2 torso;
// One continuous lower contour. The two station offsets are expressed
// in travel space before the camera rotates, not in screen coordinates.
uniform vec4 contact;
uniform vec4 walk;
uniform float swing;
vec3 orient(vec3 v,vec3 a){
 v.yz=rot(a.x)*v.yz;
 v.xz=rot(a.y)*v.xz;
 v.xy=rot(a.z)*v.xy;
 return v;
}
uniform int kind;
out vec3 P,N;
void main(){
 vec3 q=corner*(halfSize-radius)+normal*radius;
 N=normalize(normal/radius);
 if(kind==1||kind==2){
 q=corner*shell;
 q.y-=shear*q.z;
 N.z+=shear*N.y;
 }
 if(kind==3)q.y+=notch(q);
 q.xy=rot(roll)*q.xy;
 N.xy=rot(roll)*N.xy;
 P=q+center;

 vec3 v=P;
 if(kind==1||kind==2||kind==0){
 v=orient(v-head,headAngles)+head;
 N=orient(N,headAngles);
 }

 if(kind==4){
 float armAngle=sign(center.x)*swing;
 vec2 pivot=vec2(center.y+.112,0.);
 v.yz=rot(armAngle)*(v.yz-pivot)+pivot;
 N.yz=rot(armAngle)*N.yz;
 }
 vec3 a=vec3(0.,torso);
 // Roll about the chest, allowing the head to move over the support.
 vec3 b=vec3(walk.x,0.,walk.y);
 v=orient(v-body,b)+body;
 N=orient(N,b);
 if(kind<3){
 v=orient(v-head,vec3(0.,walk.z,walk.w))+head;
 N=orient(N,vec3(0.,walk.z,walk.w));
 }
 N=view(orient(N,a));
 v.y*=offset.z;

 v=orient(v,a)+vec3(offset.xy,0.);
 if(kind==3 && any(notEqual(contact,vec4(0.)))){
 float sole=1.-smoothstep(-1.94,-1.515,P.y);
 float right=smoothstep(-.383,.383,P.x);
 vec2 stepOffset=mix(contact.xy,contact.zw,right);
 // Pin the middle of stance. At heel and toe transfer let the rounded
 // contact roll, limiting shear to preserve both corner radii.
 float travel=stepOffset.x;
 float pin=travel*(1.-smoothstep(.055,.205,abs(travel)));
 float edge=1.-smoothstep(.38,.65,abs(P.x));
 v.x+=sole*(pin*edge+(P.y-body.y)*walk.y);
 v.y=mix(v.y,P.y+stepOffset.y,sole);
 }
 v=view(v);
 gl_Position=vec4(v.xy*scale,-v.z*.25,1);
}`;
const fragment =
  finish +
  `
in vec3 P,N;
uniform int kind;
void main(){color=vec4(surface(P,normalize(N),kind==2),1);}`;

export function make(gl: WebGL2RenderingContext, logo: Logo) {
  const pipe = pipeline(gl, vertex, fragment, logo);
  const { loc } = pipe;
  const center = loc("center"),
    half = loc("halfSize"),
    radius = loc("radius"),
    kind = loc("kind"),
    roll = loc("roll"),
    scale = loc("scale"),
    offset = loc("offset"),
    gaze = loc("gaze"),
    mood = loc("mood"),
    eyes = loc("eyes"),
    head = loc("headAngles"),
    torso = loc("torso"),
    contact = loc("contact"),
    walk = loc("walk"),
    swing = loc("swing");
  const buffers: ReturnType<typeof mesh>[] = [];
  let geometryBytes = 0;
  try {
    for (const d of [roundedBox(10, true), oval(), oval(true)]) {
      buffers.push(mesh(gl, d));
      geometryBytes += d.vertices.byteLength + d.indices.byteLength;
    }
  } catch (e) {
    buffers.forEach((b) => b.dispose());
    pipe.dispose();
    throw e;
  }
  const neutral = [0, 0, 0, 0];
  return {
    geometryBytes,
    draw(yaw: number, style: Vector = shapes.round, p?: Pose, unit = 0) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight,
        k = unit * 2 || Math.min(w, h) / halfFrame;
      gl.viewport(0, 0, w, h);
      gl.enable(gl.DEPTH_TEST);
      pipe.begin(yaw);
      gl.uniform2f(scale, k / w, k / h);
      gl.uniform3fv(eyes, style);
      gl.uniform3f(gaze, p?.gazeX ?? 0, p?.gazeY ?? 0, p?.blink ?? 0);
      gl.uniform4fv(mood, p?.mood ?? neutral);
      gl.uniform3f(
        offset,
        p?.x ?? 0,
        p ? p.y - p.air * 0.5 + p.gait.bob : 0,
        p?.stretch ?? 1,
      );
      gl.uniform3f(
        head,
        p ? p.pitch + p.gait.nod : 0,
        p?.turn ?? 0,
        p?.tilt ?? 0,
      );
      gl.uniform2f(torso, p ? p.bodyTurn + p.gait.heading : 0, p?.roll ?? 0);

      const g = p?.gait;
      if (g && p) {
        gl.uniform4f(
          contact,
          g.feet[0].s - p.x,
          g.feet[0].lift,
          g.feet[1].s - p.x,
          g.feet[1].lift,
        );
        gl.uniform4f(walk, g.lean, g.sway, -g.heading * 0.55, g.bank);
        gl.uniform1f(swing, -0.44 * g.swing);
      } else {
        gl.uniform4f(contact, 0, 0, 0, 0);
        gl.uniform4f(walk, 0, 0, 0, 0);
        gl.uniform1f(swing, 0);
      }
      for (const part of parts) {
        const id = part.kind,
          side = Math.sign(part.center[0]);
        const lift =
          id === kinds.arm && p ? side * (side < 0 ? p.left : p.right) : 0;
        if (lift) {
          const dx = side * 0.05,
            dy = -0.11,
            c = Math.cos(lift),
            s = Math.sin(lift);
          gl.uniform3f(
            center,
            part.center[0] + dx * (c - 1) - dy * s,
            part.center[1] + dy * (c - 1) + dx * s,
            0,
          );
        } else gl.uniform3fv(center, part.center);
        gl.uniform3fv(half, part.half);
        gl.uniform3fv(radius, part.radius);
        gl.uniform1i(kind, id);
        gl.uniform1f(roll, part.roll + lift);
        buffers[id === kinds.shell || id === kinds.glass ? id : 0].draw();
      }
    },
    dispose() {
      buffers.forEach((b) => b.dispose());
      pipe.dispose();
    },
  };
}

export function createRobot(
  canvas: HTMLCanvasElement,
  options: { logo?: string | null; logoResolution?: Resolution } = {},
) {
  const gl = canvas.getContext("webgl2", { antialias: false });
  if (!gl) throw Error("WebGL2 unavailable");
  const events = new AbortController();
  let current: ReturnType<typeof initialize> | undefined;
  const last: [number, Vector, Pose | undefined, number] = [
    0,
    shapes.round,
    undefined,
    0,
  ];
  function initialize() {
    const logo = loadLogo(gl!, options.logo, options.logoResolution);
    try {
      const renderer = make(gl!, logo);
      const ready = logo.ready.then((bytes) => {
        if (current?.renderer === renderer) renderer.draw(...last);
        return bytes;
      });
      ready.catch((e) => {
        if (current?.renderer === renderer)
          console.error("Logo upload failed", e);
      });
      return {
        renderer,
        ready,
        dispose() {
          renderer.dispose();
          logo.dispose();
        },
      };
    } catch (e) {
      logo.dispose();
      throw e;
    }
  }
  current = initialize();
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      current?.dispose();
      current = undefined;
    },
    { signal: events.signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      current = initialize();
      current.renderer.draw(...last);
    },
    { signal: events.signal },
  );
  return {
    get ready() {
      return current?.ready;
    },
    get lost() {
      return !current || gl.isContextLost();
    },
    render(yaw = 0, eyes: Eyes | Vector = "round", pose?: Pose, unit = 0) {
      last[0] = yaw;
      last[1] = typeof eyes === "string" ? shapes[eyes] : eyes;
      last[2] = pose;
      last[3] = unit;
      if (!gl.isContextLost()) current?.renderer.draw(...last);
    },
    dispose() {
      events.abort();
      current?.dispose();
      current = undefined;
    },
  };
}
