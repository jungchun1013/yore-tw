import {xiaomanDoll} from './xiaomanRig'
import {foxDoll} from './foxRig'
import {mikoParts} from './mikoParts'
// Pin positions are measured on a 300-unit-high proof of each original paper
// doll. Cut the layers once. All joints rotate around their own paper pins.
type C=CanvasRenderingContext2D
type Sheet=HTMLCanvasElement
type Part={sheet:Sheet,x:number,y:number}
export type Action='idle'|'walk'|'jump'|'eat'|'greet'|'talk'|'lift'|'cook'|'hurt'|'cast'|'level'|'rest'|'nap'
export type Pose={dish?:HTMLImageElement,action:Action,phase:number,eyes?:'auto'|'open'|'closed'|'base',look?:number,stride?:number,quiet?:boolean,preview?:boolean}
const tau=2*Math.PI
function paper(w:number,h:number){
  const cv=document.createElement('canvas')
  cv.width=Math.ceil(w);cv.height=Math.ceil(h)
  return cv
}
function clip(source:Sheet,path:Path2D){
  const cv=paper(source.width,source.height),c=cv.getContext('2d')!
  c.scale(1.5,1.5);c.clip(path);c.drawImage(source,0,0,cv.width/1.5,300)
  return cv
}
// Leave a narrow overlap at a joint, so its cut edge never leaks sky.
function cut(base:Sheet,shape:string,x:number,y:number,radius=15):Part{
  const path=new Path2D(shape),sheet=clip(base,path),c=base.getContext('2d')!
  c.save();c.scale(1.5,1.5)
  c.globalCompositeOperation='destination-out';c.fill(path)
  if(!radius){c.restore();return {sheet,x,y}}
  c.globalCompositeOperation='source-over'
  c.beginPath();c.arc(x,y,radius,0,tau);c.clip()
  c.drawImage(sheet,0,0,sheet.width/1.5,300);c.restore()
  return {sheet,x,y}
}
function pin(c:C,p:Part,rotation=0,dx=0,dy=0,sx=1,sy=1){
  c.save()
  c.translate(p.x+dx,p.y+dy);c.rotate(rotation);c.scale(sx,sy)
  c.drawImage(p.sheet,-p.x,-p.y,p.sheet.width/1.5,300)
  c.restore()
}
const masks={
  miko:['M0 0H230V190H157L134 179L124 173Q108 175 94 173L81 180L65 188H0Z',109,174],
  'miko-sit':['M0 0H236V196H147L130 178Q115 180 100 178L82 196H0Z',115,178],
  fox:['M0 0H247V112L210 155L166 171L147 184L128 172H96L79 185L0 178Z',106,172],
  'fox-sit':['M0 0H258V112L220 159L166 180L150 190L128 178H96L78 190H0Z',111,178],
  huye:['M0 0H246L241 132L226 146L202 184Q175 173 160 209L113 238L52 202L0 178Z',114,170],
} as const
const eyes:Record<string,number[]>={fox:[80,132,138],'fox-sit':[82,137,144]}
// Project the separate paper planes onto a shallow three-quarter turn once.
// The far cheek foreshortens. The outline and widths at the seams stay fixed.
// The master faces left so the fox and tiger tails trail behind the body.
function turned(part:Part,axis:number,radius:number,depth:number){
  const r=1.5,src=part.sheet,out=paper(src.width,src.height),ctx=out.getContext('2d')!
  const source=src.getContext('2d')!.getImageData(0,0,src.width,src.height)
  const target=ctx.createImageData(src.width,src.height)
  for(let i=0;i<src.width;i++){
    const local=(i/r-axis)/radius
    const offset=depth*Math.max(0,1-local*local)
    const u=Math.min(src.width-1,i+offset*r),from=Math.floor(u),fraction=u-from
    for(let y=0;y<src.height;y++){
      const j=(y*src.width+from)*4,k=(y*src.width+i)*4
      // Interpolate the printed colour by coverage, including the edges of the eye layers.
      const a=(1-fraction)*source.data[j+3],b=fraction*(source.data[j+7]??0)
      target.data[k+3]=a+b
      if(a+b)for(let n=0;n<3;n++)target.data[k+n]=(a*source.data[j+n]+b*(source.data[j+n+4]??0))/(a+b)
    }
  }
  ctx.putImageData(target,0,0)
  part.sheet=out
}
function make(key:string,image:HTMLImageElement){
  const w=300*image.naturalWidth/image.naturalHeight
  const body=paper(w*1.5,450)
  body.getContext('2d')!.drawImage(image,0,0,body.width,450)
  const tiger=key==='huye',fox=key.startsWith('fox'),sitting=key.endsWith('sit')
  const miko=key==='miko'||key==='miko-sit'
  const mask=masks[key as keyof typeof masks]
  const head=mask?cut(body,mask[0],mask[1],mask[2],miko?0:9):null
  if(!head){
    const face={sheet:body,x:w/2,y:150}
    turned(face,w/2,w*.49,w*.07)
    const c=body.getContext('2d')!
    c.clearRect(0,0,body.width,body.height)
    c.drawImage(face.sheet,0,0)
  }

  const arms:Part[]=[]
  const legs:Part[]=[]
  if(key==='miko'){
    arms.push(cut(body,'M0 182L86 180Q84 219 61 237Q51 248 38 253L0 256Z',78,192,12),
      cut(body,'M131 180L224 182V258L177 254Q162 246 153 235Q134 213 131 180Z',141,192,12))
    // Separate the underside of each cuff from the skirt at the hem.
    // Extend printed pleats underneath both shoulders up to the waist.
    const cloth=body.getContext('2d')!
    cloth.save()
    cloth.scale(1.5,1.5)
    cloth.globalCompositeOperation='destination-out'
    cloth.fill(new Path2D('M0 216H73L49 256H0Z M144 216H220V256H166Z'))
    cloth.globalCompositeOperation='destination-over'
    cloth.clip(new Path2D('M82 199L52 256H164L134 199Z'))
    cloth.drawImage(image,109,324,90,30,49,194,117,63)
    cloth.restore()
    legs.push(cut(body,'M64 271L107 275V300H64Z',91,273,0),
      cut(body,'M110 275L147 271V300H110Z',126,273,0))
  }else if(key==='fox'){
    arms.push(cut(body,'M0 182L77 187L57 262L44 265L0 252Z',66,199,14),
      cut(body,'M135 188L185 216L186 235L156 265L133 255Z',145,199,12))
    legs.push(cut(body,'M65 274H106V300H65Z',91,274,0),cut(body,'M108 274H149V300H108Z',122,274,0))
  }else if(tiger){
    for(const x of [78,144,210])legs.push(cut(body,'M'+(x-33)+' 300v-34q33 -18 66 0v34Z',x,265,0))
  }else if(sitting){
    const mid=fox?112:115
    for(const side of [-1,1]){
      const x=mid+side*13
      legs.push(cut(body,'M'+(x-13)+' 271h26v29h-26Z',x,271,0))
    }
  }else if(key==='bookseller'||key==='fruit-seller'||key==='boatman'){
    const knee=key==='bookseller'?272:key==='boatman'?273:275
    for(const side of [-1,1]){
      const x=side<0?0:w/2
      legs.push(cut(body,'M'+x+' '+knee+'h'+w/2+'V300H'+x+'Z',w/2+side*w*.142,knee,0))
    }
  }
  const tail=tiger?cut(body,'M228 150L249 121H330V285H245L252 242L246 220L227 205Z',247,240,18)
    :fox?cut(body,sitting?'M149 199L261 97V300H173L160 265L177 247Z':'M142 197L251 108V300H146L156 265L187 224Z',166,239,19):null
  if(miko&&head){
    // Extend the inner kimono up behind the jaw. The two lapels overlap
    // the original collar below the pivot, even with the sleeves raised.
    const c=body.getContext('2d')!
    c.save()
    c.scale(1.5,1.5)
    c.translate(head.x,head.y)
    c.globalCompositeOperation='destination-over'
    c.fillStyle='#ba3526'
    c.fill(new Path2D('M-19 0L-13 -2L0 9L12 -2L18 1L0 18Z'))
    c.fillStyle='#f6dfc5'
    c.fill(new Path2D(sitting?'M-31 25Q-24 -10 0 -13Q24 -10 31 25Z':
      'M-37 24L-34 12Q-24 -11 0 -14Q24 -11 34 12L37 24Z'))
    // Keep a continuous back lock between the cheeks and shoulders.
    // Reuse an unbroken patch of the original indigo paper under the bangs.
    c.clip(new Path2D('M-52 -21H49L45 6Q0 14 -45 6Z'))
    c.drawImage(image, image.naturalWidth*.39,image.naturalHeight*.21,
      image.naturalWidth*.13,image.naturalHeight*.055,-53,-22,104,37)
    c.restore()
  }
  const torso={sheet:body,x:w/2,y:sitting?241:293}
  // A small tassel has a separate pivot below the flower. Keep the dark
  // under-layer intact so the original silhouette stays closed at rest.
  const tassel=head&&!tiger&&!miko?{sheet:clip(head.sheet,new Path2D(fox?
    'M173 122L185 119L194 156H171Z':'M173 114H188L190 145H166Z')),x:180,y:119}:null
  const hair=miko&&head?mikoParts(head.sheet,sitting):null
  if(head&&!miko){
    turned(head,head.x,tiger?110:101,tiger?9:23)
    if(tassel){turned(tassel,head.x,101,23);tassel.x-=11}
  }
  return {w,miko,hair,body:torso,head,tail,legs,arms,tiger,fox,sitting,tassel}
}
const rigs=new Map<string,ReturnType<typeof make>>()
function eyeX(x:number,axis:number){
  const d=x-axis
  return axis+2*(d-23)/(1+Math.sqrt(1-4*23*(d-23)/10201))
}
function lids(c:C,key:string,axis:number){
  const e=eyes[key]
  if(!e)return
  const fox=key.startsWith('fox')
  for(const ex of e.slice(0,2)){
    const x=eyeX(ex,axis)
    c.fillStyle=fox?'#f6c895':'#f9d5b7'
    c.beginPath();c.ellipse(x,e[2],16,fox?9:12,0,0,tau);c.fill()
    c.beginPath();c.moveTo(x-11,e[2]+2);c.quadraticCurveTo(x,e[2]-6,x+11,e[2]+2)
    c.strokeStyle=fox?'#81402b':'#572f31';c.lineWidth=2.5;c.lineCap='round';c.stroke()
  }
}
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
  const a=still?'idle':pose.action,u=still?0:pose.phase
  if((key==='miko'||key==='miko-sit')&&rigReady(key)){
    xiaomanDoll(c,printFor('xiaoman-approved'),printFor('face-base'),x,y,h,t,still?{...pose,action:'idle',phase:0}:pose,key==='miko-sit')
    return
  }
  if((key==='fox'||key==='fox-sit')&&image.naturalWidth===1136){
    const face=printFor('face-base'),tail=printFor('tail')
    if(face.complete&&face.naturalWidth&&tail.complete&&tail.naturalWidth){
      foxDoll(c,image,face,tail,x,y,h,t,still?{...pose,action:'idle',phase:0}:pose,key==='fox-sit')
    }else{
      c.save();c.translate(x,y);c.scale(flip,1)
      c.drawImage(image,-525*h/1385,-1359*h/1385,1136*h/1385,h)
      c.restore()
    }
    return
  }
  let rig=rigs.get(key)
  if(!rig){rig=make(key,image);rigs.set(key,rig)}
  const {head,body,tail,legs,arms,tiger,sitting}=rig
  const nap=a==='nap'
  const breath=Math.sin(t*(nap?1.46:2.55)),sway=Math.sin(t*1.84)
  const progress=Math.min(1,Math.max(0,u))
  const pulse=Math.sin(progress*Math.PI)
  const stride=pose.stride??(a==='walk'?u:0)
  const step=Math.sin(stride*tau),rise=Math.abs(step)
  const leap=a==='jump'||a==='level'
  const flight=leap?Math.max(0,1-((progress-.52)/.41)**2):0
  const dip=leap?Math.max(0,Math.cos(progress*tau*1.08))*pulse:0
  const hurt=a==='hurt'?pulse:0,cast=a==='cast'?Math.sin(Math.PI*Math.sqrt(progress)):0
  const bite=a==='eat'?(.5-.5*Math.cos(6*Math.PI*progress))*pulse:0
  const wave=a==='greet'?pulse:0
  const talk=a==='talk'?Math.sin(t*9):0
  const lift=a==='lift'?1:0
  const stir=a==='cook'?Math.sin(t*12):0
  const bounce=rise*(tiger?10:8)+flight*(a==='level'?43:56)+lift*(16+3*Math.sin(t*4))
  const lean=sway*.021+step*.037+(hurt*.135-cast*.085-wave*.035)+lift*.06*Math.sin(t*8)+stir*.042
  c.save();c.translate(x,y);c.scale(flip*h/300,h/300);c.translate(-rig.w/2,-300-bounce)
  const root=sitting?241:293
  c.translate(rig.w/2,root);c.rotate(lean)
  if(rig.miko)c.translate(0,-breath*3.2+dip*6+hurt*5+bite*2)
  else c.scale(1+.012*breath+.04*hurt,1+.024*breath-.067*dip-.06*hurt+.021*flight-.018*talk-.03*bite)
  c.translate(-rig.w/2,-root)
  if(tail){
    const angle=.064*Math.sin(t*3.8)+step*.065-flight*.115+wave*.075
    pin(c,tail,angle,rig.fox?-2:-4,2)
  }
  for(let i=0;i<legs.length;i++){
    const k=i%2===0?1:-1
    if(!head&&(a==='rest'||a==='eat'))continue
    if(sitting){
      pin(c,legs[i],.055*Math.sin(t*3.3+i*1.8),0,-1,1,.96+.07*Math.sin(t*3.3+i*1.8))
      continue
    }
    const strideX=step*k*(tiger?3:6)
    const up=Math.max(0,k*step)*(tiger?6:10)
    pin(c,legs[i],-k*(step*.18+flight*.17+lift*.11),strideX,-up-2,1,1+rise*.13)
  }
  // Underlap of the kimono at the two shoulder joints.
  if(head&&!tiger&&!sitting){
    c.fillStyle=rig.fox?'#393653':'#c43d2a'
    c.fill(new Path2D(rig.fox?'M76 191L97 166H122L145 189L161 240L146 260H58L50 245Z':'M82 195L97 169H121L134 195L163 255H53Z'))
    c.fillStyle=rig.fox?'#393653':'#f3d9b7'
    c.fill(new Path2D(rig.fox?'M56 201L41 241L62 256L77 193Z M135 193L147 254L168 237L155 207Z':'M72 191L67 212L82 224L88 187Z M131 185L136 224L151 212L146 190Z'))
  }
  pin(c,body)
  if(!head&&(a==='rest'||a==='eat')){
    // Fold the lower robe over the seat, with the knees between the lap
    // and the shorter swinging section of each leg.
    legs.forEach((leg,i)=>{
      const k=i?1:-1
      c.fillStyle=key==='boatman'?'#785149':'#724c38'
      c.beginPath();c.ellipse(leg.x-k*3,leg.y-6,18,15,0,0,tau);c.fill()
      pin(c,leg,-k*.12+.065*sway,-k*4,-5,1,.85)
    })
    if(a==='eat'){
      c.save();c.translate(rig.w/2,190-bite*58);c.rotate(.13*bite)
      c.fillStyle='#f5ddac';c.fillRect(-7,-4,40,6)
      c.beginPath();c.ellipse(-11,-2,12,7,0,0,tau);c.fill()
      c.restore()
    }
  }
  for(let i=0;i<arms.length;i++){
    const k=i?-1:1
    const raise=i===0
    const rotation=k*(.052*breath+step*k*.102+flight*.32+hurt*.1+
      (raise?cast*.30+wave*(.28+.10*Math.sin(u*tau*3)):cast*.08)+lift*.12)
    // Fan a tucked fold of the same sleeve behind its lifted outer edge.
    const arm=arms[i]
    if(!rig.miko&&Math.abs(rotation)>.06){
      c.save();c.beginPath()
      c.rect(k===1?head!.x-63:head!.x,182,63,72);c.clip()
      pin(c,arm,rotation*.46,-k*3);c.restore()
    }
    pin(c,arm,rotation)
  }
  if(sitting&&a==='eat'){
    // Keep the bowl in Xiaoman's hands, below the collar even at peak tilt.
    c.save()
    if(rig.miko)c.translate(head!.x-1,230-bite*6)
    else c.translate(head!.x-6-bite*16,222-bite*44)
    c.rotate(rig.miko?-.035:.13);c.globalAlpha*=Math.min(1,pulse*5)
    c.fillStyle='#ffedca';c.beginPath();c.ellipse(0,-2,14,7,0,0,tau);c.fill()
    c.fillStyle='#a45538';c.beginPath();c.ellipse(1,-4,8,4,0,0,tau);c.fill()
    c.fillStyle='#aa5233';c.beginPath();c.arc(0,0,14,0,Math.PI);c.fill()
    c.restore()
  }
  if(head){
    const nod=bite*(tiger?20:7)+wave*4+talk*1.4+(nap?13:0)
    const tilt=-lean*.48+.025*Math.sin(t*2.02)-(wave*.085+hurt*.14+cast*.045)+bite*.045
    // Xiaoman breathes with the torso. Pivot at the collar without sliding.
    if(rig.miko)c.translate(head.x,head.y+1+1.5*bite)
    else c.translate(head.x-(wave*3+cast*4)+sway*1.7-1,head.y+nod-breath*2.0+1)
    c.rotate(tilt);c.translate(-head.x,-head.y)
    const shut=(t+.53)%4.9<.115||flight>.4||bite>.52||hurt>.66
    if(rig.hair){
      const state=pose.eyes==='auto'||!pose.eyes?(shut?'closed':'open'):pose.eyes
      const swing=still?0:Math.sin(t*3.4)*.045-step*.15-tilt*.85
      const {locks,fringe,tassels,open,closed}=rig.hair
      pin(c,{...head,sheet:state==='open'?open:head.sheet})
      if(state==='closed')pin(c,{...head,sheet:closed})
      c.save()
      c.shadowColor="#48273877";c.shadowBlur=h/215;c.shadowOffsetY=h/350
      pin(c,fringe,swing*.13)
      c.restore()
      locks.forEach(lock=>pin(c,lock,swing*.25))
      tassels.forEach((p,i)=>pin(c,p,swing*(i?.80:1)))
    }else pin(c,head)
    if(rig.tassel)pin(c,rig.tassel,Math.sin(t*3.4)*.045-step*.16-tilt*.9)
    if((nap||bite>.42)&&tiger){
      for(const ex of [62,148]){
        c.fillStyle='#453548'
        c.beginPath();c.ellipse(ex,117,33,25,ex===62?.38:-.38,0,tau);c.fill()
        c.beginPath();c.moveTo(ex-16,118);c.quadraticCurveTo(ex,131,ex+16,118)
        c.strokeStyle='#e9af66';c.lineWidth=4;c.lineCap='round';c.stroke()
      }
    }
    if(shut&&!rig.miko)lids(c,key,head.x)
    else if(eyes[key]){
      const e=eyes[key]
      const glance=-(1.6+wave*2.6+cast*2+step*step*1.1)+.9*Math.sin(t*1.4)
      for(const ox of e.slice(0,2)){
        const ex=eyeX(ox,head.x)
        const width=rig.fox?8:11,height=rig.fox?6:8
        c.save()
        c.beginPath();c.ellipse(ex,e[2],width,height,0,0,tau);c.clip()
        c.drawImage(head.sheet,(ex-width-glance)*1.5,(e[2]-height)*1.5,width*3,height*3,
          ex-width,e[2]-height,width*2,height*2)
        c.restore()
      }
    }
  }
  c.restore()
}
export function plant(c:C,img:HTMLImageElement,x:number,y:number,h:number,t:number,swing=0){
  const w=h*img.naturalWidth/img.naturalHeight
  const wind=shortMotion.matches?0:Math.sin(t*1.34)*.012+Math.sin(t*2.6)*.004+swing
  c.save();c.translate(x,y);c.transform(1,0,wind,1,0,0)
  c.drawImage(img,-w/2,-h,w,h);c.restore()
}
