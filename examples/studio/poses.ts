import {createRobot,AnimationController,type Pose} from "@sr-robot/core"
const source=document.createElement("canvas")
source.width=720;source.height=900
const renderer=createRobot(source)
const still=new AnimationController().pose
function show(label:string,angle:number,pose:Pose=still){
 const figure=document.createElement("figure")
 const preview=source.cloneNode() as HTMLCanvasElement
 const ctx=preview.getContext("2d")!
 renderer.render(angle,pose.eyes,pose,164)
 ctx.drawImage(source,0,0)
 figure.append(preview,label)
 document.querySelector("main")!.append(figure)
}
// Repaint after the brand image has decoded.
function draw(){
 document.querySelector("main")!.replaceChildren()
 if(location.search==="?walk"){
 const robot=new AnimationController()
 robot.autoBlink=false
 robot.walk()
 for(let i=1;i<=236;i++){
 const p=robot.tick(1/60)
 if([104,137,170,203,236].includes(i))show((i/60).toFixed(2)+" s",0,p)
 }
 }else{show("Front",0);show("Side",Math.PI/2);show("Three-quarter",.69)}
}
draw()
window.addEventListener("load",draw)

