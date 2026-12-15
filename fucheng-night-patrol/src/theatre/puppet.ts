import {xiaomanDoll} from './xiaomanRig'
import {foxDoll} from './foxRig'
import {drawCast} from './paperCast'
type C=CanvasRenderingContext2D
export type Action='idle'|'walk'|'jump'|'eat'|'greet'|'talk'|'lift'|'cook'|'hurt'|'cast'|'level'|'rest'|'nap'|'play'
export type Pose={dish?:HTMLImageElement,action:Action,phase:number,wincing?:boolean,eyes?:'auto'|'open'|'closed'|'base',look?:number,stride?:number,quiet?:boolean,preview?:boolean}
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)')
const pref='fucheng.actor.motion'
let choice:string|null=null
try{choice=localStorage.getItem(pref)}catch{/* Session only */}
export const shortMotion={get matches(){return choice?choice==='low':systemMotion.matches}}
export function toggleMotion(){
  choice=shortMotion.matches?'full':'low'
  try{localStorage.setItem(pref,choice)}catch{/* Session only */}
}
const stock=new Map<string,HTMLImageElement>()
function printFor(name:string){
  if(!stock.has(name)){
    const img=new Image()
    img.src=import.meta.env.BASE_URL+'art/tainan/fox-rig/'+name+'.webp'
    stock.set(name,img)
  }
  return stock.get(name)!
}
export function rigReady(key:string){
  if(!/^(fox|miko)(-sit)?$/.test(key))return true
  return [printFor('face-base'),printFor(key.startsWith('fox')?'tail':'xiaoman-approved')].every(im=>im.complete&&im.naturalWidth)
}
export function puppet(c:C,key:string,image:HTMLImageElement,x:number,y:number,h:number,t:number,pose:Pose){
  if(!image?.naturalWidth)return
  const flip=((pose.look??1)>0?1:-1)*(key.startsWith('miko')?1:-1)
  const still=!pose.preview&&(pose.quiet||shortMotion.matches)
  if(still){t=0.7;pose={...pose,stride:0}}
  if(still)pose={...pose,action:'idle',phase:0}
  if(pose.action==='play'&&key!=='huye'){
    // A little hopping wave, with a second smaller hop on landing.
    const u=pose.phase
    y-=h*(u<.6?.13*Math.sin(u*Math.PI/.6):.06*Math.sin((u-.6)*Math.PI/.4))
    pose={...pose,action:'greet'}
  }
  if((key==='miko'||key==='miko-sit')&&rigReady(key)){
    xiaomanDoll(c,printFor('xiaoman-approved'),printFor('face-base'),x,y,h,t,pose,key==='miko-sit')
    return
  }
  if((key==='fox'||key==='fox-sit')&&image.naturalWidth===1136){
    const face=printFor('face-base'),tail=printFor('tail')
    if(face.complete&&face.naturalWidth&&tail.complete&&tail.naturalWidth){
      foxDoll(c,image,face,tail,x,y,h,t,pose,key==='fox-sit')
    }else{
      c.save();c.translate(x,y);c.scale(flip,1)
      c.drawImage(image,-525*h/1385,-1359*h/1385,1136*h/1385,h)
      c.restore()
    }
    return
  }
  if(key.startsWith('miko')||key.startsWith('fox')){
    const width=h*image.naturalWidth/image.naturalHeight
    c.save();c.translate(x,y);c.scale(flip,1);c.drawImage(image,-width/2,-h,width,h);c.restore()
    return
  }
  drawCast(c,key,image,x,y,h,t,pose)
}
export function plant(c:C,img:HTMLImageElement,x:number,y:number,h:number,t:number,swing=0){
  const w=h*img.naturalWidth/img.naturalHeight
  const wind=shortMotion.matches?0:Math.sin(t*1.34)*.012+Math.sin(t*2.6)*.004+swing
  c.save();c.translate(x,y);c.transform(1,0,wind,1,0,0)
  c.drawImage(img,-w/2,-h,w,h);c.restore()
}
