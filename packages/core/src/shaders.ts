import { program } from "./gl.ts";
import { spec, halfFrame } from "./model.ts";
import type { Logo } from "./logo.ts";
// Shared object-space dimensions, projection and lighting for both paths.
export const space =
  Object.entries(spec)
    .map(([k, v]) => "const vec3 " + k + "=vec3(" + v.join(",") + ");")
    .join("\n") +
  `
const float halfFrame=${halfFrame};
const float pitch=.047;
const float shear=.081;
uniform float yaw;
mat2 rot(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
vec3 view(vec3 p){p.xz=rot(yaw)*p.xz;p.yz=rot(pitch)*p.yz;return p;}
vec3 local(vec3 p){p.yz=rot(-pitch)*p.yz;p.xz=rot(-yaw)*p.xz;return p;}
float notch(vec3 q){
 return .103*max(0.,1.-abs(q.x)/.383)*(1.-smoothstep(-.626,-.371,q.y));
}
`;
export const finish =
  space +
  `
uniform vec3 eyes,gaze;uniform vec4 mood;uniform bool mask;uniform sampler2D emblem;
uniform vec2 extent;
out vec4 color;
vec3 surface(vec3 p,vec3 n,bool glass){
 vec3 h=p-head;
 h.y+=shear*h.z;
 float r=length(h.xy/shell.xy);
 float soft=max(0.,dot(n,normalize(vec3(-.54,.76,.76))));
 if(glass){
 vec3 base=vec3(.033,.043,.086)+vec3(.024,.027,.047)*(1.-r);
 float stripe=h.y-.55-.27*h.x+.18*h.x*h.x;
 base+=vec3(.73,.82,1.)*(.058*smoothstep(-.04,.05,stripe)*(1.-smoothstep(-.94,.6,h.x))+.14*pow(soft,14.));
 base*=1.-.64*smoothstep(.73,.813,r);
 vec2 point=p.xy-gaze.xy;
 float side=sign(point.x);
 vec2 led=vec2(abs(point.x)-.331,point.y-.218-.067*mood.w*side);
 float open=1.-gaze.z;
 vec2 size=eyes.xy*.996*(1.+.17*mood.z);
 size.y*=1.+.23*side*mood.w;
 size.y=mix(.013,size.y*(1.-.74*mood.y-.66*mood.x),open);
 led.y-=open*mood.x*(.08-2.7*led.x*led.x);
 float radius=min(eyes.z,min(size.x,size.y));
 vec2 q=abs(led)-size+radius;
 float d=length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
 vec3 glow=vec3(.71,.77,1.)*(.265*exp(-max(d,0.)*9.)+.29*exp(-max(d,0.)*42.));
 return mix(base+glow,vec3(1),1.-smoothstep(-.004,.004,d));
 }
 float diffuse=dot(n,normalize(vec3(-.56,.85,.74)));
 vec3 c=mix(vec3(.535,.569,.644),vec3(.989,.983,.966),smoothstep(-1.21,1.19,diffuse));
 c+=.048*pow(soft,11.)+.091*pow(1.-clamp(n.z,0.,1.),3.);
 c+=vec3(.156,.161,.167)*pow(max(0.,dot(n,normalize(vec3(1,.28,.03)))),7.);
 c+=.056*pow(max(0.,dot(n,normalize(vec3(-.1,-1.,.12)))),6.);
 float x=abs(p.x);
 c*=1.-.47*(1.-smoothstep(.804,.87,r))*smoothstep(.52,.71,h.z);
 c*=1.-.215*exp(-abs(x-1.57)*21.)*(1.-smoothstep(.24,.438,abs(p.y-ear.y)));
 if(p.y<-.72){
 float contact=smoothstep(-.004,.018,length(h/shell)-1.);
 c*=1.-.33*contact*smoothstep(-1.21,-.86,p.y);
 vec3 joint=vec3(x,p.yz)-arm;
 joint.xy=rot(-.31)*joint.xy;
 float seam=abs(length(joint/armSize)-1.);
 c*=1.-.17*exp(-abs(x-.627)*30.-seam*1.6);
 vec2 uv=vec2(p.x,body.y-p.y)/extent+.5;
 vec4 ink=texture(emblem,uv);if(mask)ink=vec4(0.,0.,0.,ink.r);
 if(p.z>0.&&all(lessThan(abs(uv-.5),vec2(.5))))c=mix(c,c*(ink.rgb*.78+.22),ink.a);
 }
 return c;
}
`;
export function pipeline(
  gl: WebGL2RenderingContext,
  vs: string,
  fs: string,
  logo: Logo,
) {
  const p = program(gl, vs, fs);
  const loc = (name: string) => gl.getUniformLocation(p, name);
  const yaw = loc("yaw"),
    extent = loc("extent");
  gl.useProgram(p);
  gl.uniform1i(loc("mask"), Number(logo.mask));
  gl.uniform3f(loc("eyes"), 0.25, 0.25, 0.25);
  return {
    loc,
    begin(angle: number) {
      gl.useProgram(p);
      gl.uniform1f(yaw, angle);
      gl.uniform2fv(extent, logo.extent);
      gl.bindTexture(gl.TEXTURE_2D, logo.texture);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    dispose() {
      gl.deleteProgram(p);
    },
  };
}
