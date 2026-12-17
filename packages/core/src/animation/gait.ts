// Each footprint stores distance along the floor and heading. The support
// footprint is immutable from touchdown until its next toe-off.
export const hipWidth=.266
export const floor=-2.34
export const stepLength=.265
const smooth=(t:number)=>t*t*(3-2*t)
const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
function plant(side:number,s=0,yaw=0){
 return {s,yaw,x:s+side*hipWidth*Math.cos(yaw),z:side*hipWidth*Math.sin(yaw),lift:0}
}
type Foot=ReturnType<typeof plant>
export function standing(){
 return {feet:[plant(-1),plant(1)],heading:0,sway:0,bob:0,swing:0,nod:0}
}
export class Gait{
 pose=standing()
 private side=-1
 private progress=0
 private step?:{from:Foot;to:Foot;length:number;duration:number}
 private direction=0
 private station=0
 get active(){return !!this.step||this.direction!==0}
 get position(){return this.station}
 private plan(destination:number){
 const feet=this.pose.feet
 const index=this.side<0?0:1
 const support=feet[1-index],from=feet[index]
 const gap=destination-support.s
 if(!this.direction){
 if(Math.abs(gap)<.0001)return
 this.direction=Math.sign(gap)
 }
 // Take a small opening step to turn into the lane. Finish the
 // current stride before changing direction, then collect both feet.
 const dir=this.direction
 const remaining=dir*gap
 const opening=from.yaw===0&&support.yaw===0
 const stride=Math.min(opening?.045:stepLength,Math.max(0,remaining))
 const s=support.s+dir*stride
 const angle=stride>0?-dir*(opening?1.04:1.23):0
 const to=plant(this.side,s,angle)
 const length=Math.hypot(to.x-from.x,to.z-from.z)
 if(length<.0001&&Math.abs(from.yaw-angle)<.001){this.direction=0;return}
 this.step={from:{...from},to,length,duration:stride===0||opening?.57:1}
 }
 // dt is measured in half-cycles. Consume any fractional remainder at
 // the next step so coarse frames can't skip a foot contact.
 advance(dt:number,destination:number){
 while(dt>0){
 if(!this.step)this.plan(destination)
 const step=this.step
 if(!step)break
 const spent=Math.min(dt,(1-this.progress)*step.duration)
 this.progress+=spent/step.duration
 dt-=spent
 const i=this.side<0?0:1
 const {from,to}=step
 const {feet}=this.pose
 const support=feet[1-i]
 const u=clamp(this.progress)
 const t=clamp((u-.07)/.86)
 const arc=Math.sin(Math.PI*t)**2
 const f=feet[i]
 const a=smooth(t)
 f.s=lerp(from.s,to.s,a)
 f.yaw=lerp(from.yaw,to.yaw,a)
 f.x=lerp(from.x,to.x,a)
 f.z=lerp(from.z,to.z,a)
 f.lift=arc*Math.min(.157,.053+step.length*.21)
 // Root travel is derived from the two successive ground stations.
 const distance=lerp(from.s,to.s,lerp(u,smooth(u),.36))
 this.station=(support.s+distance)*.5
 this.pose.heading=(support.yaw+f.yaw)*.5
 this.pose.bob=.036*arc
 this.pose.sway=-this.side*.045*Math.sin(Math.PI*u)**2
 this.pose.nod=Math.sin(2*Math.PI*u)*.026
 this.pose.swing=this.direction*(feet[1].s-feet[0].s)/stepLength
 if(this.progress<1-1e-9)break
 Object.assign(f,to)
 this.progress=0
 this.step=undefined
 this.side=-this.side
 if(!to.yaw&&!support.yaw){
 this.direction=0
 this.station=to.s
 this.pose.sway=this.pose.bob=this.pose.swing=this.pose.nod=0
 }
 }
 }
}
