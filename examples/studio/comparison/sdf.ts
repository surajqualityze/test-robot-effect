import {
  angle,
  bodyRadius,
  earRadius,
  finish,
  pipeline,
  type Factory,
} from "./shared.ts";
const vertex =
  "void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}";
// One implicit field in object coordinates. Use the same elliptical
// profile, aperture, glass cap and rolled-in lip as the revolved mesh.
const fragment =
  finish +
  `

uniform vec2 resolution;
float joinSoft(float a,float b,float k){
 float h=max(0.,k-abs(a-b))/k;
 return min(a,b)-.25*k*h*h;
}
float rounded(vec3 q,vec3 halfSize,float radius){
 vec3 d=abs(q)-halfSize+radius;
 return min(max(max(d.x,d.y),d.z),0.)+length(max(d,0.))-radius;
}
vec2 field(vec3 p){
 vec3 h=p-head;
 h.y+=shear*h.z;
 h/=shell;
 float r=length(h.xy);
 float outside=length(h)-1.;
 float pocket=min(.806-r,h.z-.31);
 float casing=-joinSoft(-outside,-pocket,.042)*1.18;
 float glass=max(r-.812,abs(h.z-.286)-.397+.25*r*r)*1.07;
 vec3 q=vec3(abs(p.x),p.yz);
 float ears=rounded(q-ear,earSize,${earRadius});
 float d=joinSoft(casing,ears,.024);
 vec3 b=p-body;
 b.y-=notch(b);
 d=joinSoft(d,rounded(b,bodySize,${bodyRadius})*.91,.044);
 vec3 a=q-arm;
 a.xy=rot(-${angle})*a.xy;
 float arms=(length(a/armSize)-1.)*armSize.x;
 d=joinSoft(d,arms,.022);
 return vec2(min(d,glass),float(glass<d));
}
void main(){
 vec2 uv=(gl_FragCoord.xy/resolution*2.-1.)*halfFrame;
 // Terminate outside the bounding slab, without discarding lanes
 // inside the marching loop. Compute normals from adjacent hits.
 vec3 origin=local(vec3(uv,1.89));
 vec3 direction=local(vec3(0.,0.,-1.));
 float travel=0.;
 vec2 hit=vec2(1.);
 vec3 p=origin;
 for(int i=0;i<48;i++){
   hit=field(p);
   if(hit.x<.0006||travel>3.78)break;
   travel+=hit.x*.96;
   p=origin+travel*direction;
 }
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));
 if(hit.x>.0015||travel>3.78)discard;
 color=vec4(surface(p,view(n),hit.y>.5),1.);}`;
export const make: Factory = (gl, logo) => {
  const pipe = pipeline(gl, vertex, fragment, logo);
  const resolution = pipe.loc("resolution");
  return {
    geometryBytes: 0,
    draw(yaw) {
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
      pipe.begin(yaw);
      gl.uniform2f(resolution, gl.drawingBufferWidth, gl.drawingBufferHeight);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose: pipe.dispose,
  };
};
