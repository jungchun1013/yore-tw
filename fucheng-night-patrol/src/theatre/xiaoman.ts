// Edition 11 is drawn facing right. All pins use the unscaled 704 × 1000
// sprite cells, including the inset around the silhouette.
import type {Pose} from './puppet'
type C=CanvasRenderingContext2D
type Piece={img:HTMLCanvasElement,ox:number,oy:number}
const tau=Math.PI*2
function cell(w:number,h:number){
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  return cv
}
function rig(im:HTMLImageElement,sit:boolean){
  const body=cell(704,1000)
  const c=body.getContext('2d')!
  c.drawImage(im,0,0)
  function take(d:string,x:number,y:number,w:number,h:number){
    const path=new Path2D(d)
    const img=cell(w,h),ctx=img.getContext('2d')!
    ctx.translate(-x,-y)
    ctx.clip(path)
    ctx.drawImage(body,0,0)
    c.save()
    c.globalCompositeOperation='destination-out'
    c.fill(path)
    c.restore()
    return {img,ox:x,oy:y}
  }
  // Follow the bottom of the chin, leaving the neck and collar attached to
  // the dress. The rear locks cover the tops of the shoulders.
  const head=take(sit?
    'M0 0H704V609H439L410 582L390 560Q354 561 328 549L289 594H0Z':
    'M0 0H704V580H455L402 543L402 532Q372 533 338 523L294 573H0Z',
    0,0,704,610)
  const nearFoot=sit?null:take('M235 873Q290 886 349 891L357 941L359 954L366 966V1000H215Z',215,865,154,135)
  const farFoot=sit?null:take('M349 891L450 885L502 1000H366V966L359 954L357 941Z',345,865,160,135)
  const sleeve=sit?null:take('M0 590L292 578Q340 561 346 614C343 722 273 843 182 847L70 858H0Z',0,550,352,312)
  if(sleeve){
    // A tucked pleat lies under the moving sleeve. Use the same printed
    // skirt and collar stock to overlap the seams at full extension.
    c.save()
    c.globalCompositeOperation='destination-over'
    c.clip(new Path2D('M310 576L368 643L329 782L248 861L180 847Q252 726 279 615Z'))
    c.drawImage(im,-55,4)
    c.drawImage(im,-111,6)
    c.restore()
  }
  return {body,head,nearFoot,farFoot,sleeve,sit}
}
const parts=new WeakMap<HTMLImageElement,ReturnType<typeof rig>>()
function piece(c:C,p:Piece,x:number,y:number,angle:number,dx=0,dy=0){
  c.save()
  c.translate(x+dx,y+dy)
  c.rotate(angle)
  c.drawImage(p.img,p.ox-x,p.oy-y)
  c.restore()
}
function blink(c:C,sit:boolean){
  for(const [x,y,w,h] of sit?[[357,444,65,48],[512,428,25,42]]:[[355,426,66,48],[506,411,25,43]]){
    c.save()
    c.translate(x,y)
    c.beginPath();c.ellipse(0,0,w,h,0,0,tau)
    c.fillStyle='#ffdec7';c.fill()
    c.beginPath();c.moveTo(-w*.72,0);c.quadraticCurveTo(0,-h*.49,w*.71,-3)
    c.strokeStyle='#713a22';c.lineWidth=9;c.lineCap='round';c.stroke()
    c.restore()
  }
}
export function xiaoman(c:C,im:HTMLImageElement,sit:boolean,x:number,y:number,h:number,t:number,p:Pose){
  // The street switches between two files on one HTMLImageElement.
  let r=parts.get(im)
  if(!r||sit!==r.sit){r=rig(im,sit);parts.set(im,r)}
  const a=p.action,u=Math.max(0,Math.min(p.phase,1)),pulse=Math.sin(Math.PI*u)
  const stride=Math.sin(tau*(p.stride??(a==='walk'?p.phase:0)))
  const jump=a==='jump'||a==='level'?Math.max(0,1-((u-.52)/.41)**2):0
  const greet=a==='greet'?pulse:0,cast=a==='cast'?Math.sin(Math.PI*Math.sqrt(u)):0
  const hurt=a==='hurt'?pulse:0,lift=a==='lift'?1:0
  const bite=a==='eat'?(.5-.5*Math.cos(6*Math.PI*u))*pulse:0
  const breath=Math.sin(t*2.55)
  const sway=Math.sin(t*1.84)
  const tilt=.016*sway+stride*.032+.065*cast-.11*hurt+.045*greet+lift*.065*Math.sin(8*t)
  const hop=jump*(a==='level'?142:174)+lift*(52+9*Math.sin(t*4))
  const origin=sit?380:352,hips=sit?797:835
  c.save()
  c.translate(x,y-hop*h/1000)
  c.scale((p.look===-1?-1:1)*h/1000,h/1000)
  c.translate(-origin,-992)
  if(r.farFoot&&r.nearFoot){
    for(const [leg,side] of [[r.farFoot,-1],[r.nearFoot,1]] as const){
      const step=side*stride
      const pivot=side===1?299:399
      const dx=step*24+side*jump*15,dy=-8-37*Math.max(0,step)-jump*12
      c.fillStyle='#edb38c'
      c.beginPath();c.ellipse(pivot+dx,866+dy,35,26,0,0,tau);c.fill()
      piece(c,leg,pivot,876,-step*.19+side*(jump+lift)*.14,dx,dy)
    }
  }
  // Breath and gait move the collar and the head pin together. The jaw
  // can nod about the neck, with no independent sideways translation.
  c.translate(origin,hips-breath*(sit?4:7)-Math.abs(stride)*17+bite*8)
  c.rotate(tilt)
  c.translate(-origin,-hips)
  c.drawImage(r.body,0,0)
  if(r.sleeve){
    const wave=greet*(.39+.12*Math.sin(3*tau*u))
    piece(c,r.sleeve,311,600,.023*breath+.135*stride+wave+.31*jump+.16*lift+.37*cast+.09*hurt)
  }
  const neckX=sit?359:369,neckY=sit?548:523
  c.save()
  c.translate(neckX,neckY)
  c.rotate(-tilt*.46+.014*Math.sin(t*2.02)+.055*bite+.052*greet+.034*cast-.043*hurt)
  c.translate(-neckX,-neckY+3)
  c.drawImage(r.head.img,0,0)
  if((t+.53)%4.9<.115||jump>.4||bite>.52||hurt>.66)blink(c,sit)
  c.restore()
  if(sit&&a==='eat'){
    c.save();c.translate(415+bite*35,729-bite*207)
    c.globalAlpha*=Math.min(1,pulse*5)
    c.fillStyle='#fff0cf';c.beginPath();c.ellipse(0,0,46,25,0,0,tau);c.fill()
    c.fillStyle='#ad5032';c.beginPath();c.arc(0,0,47,0,Math.PI);c.fill()
    c.fillStyle='#e6ad4e';c.beginPath();c.ellipse(2,-8,31,12,0,0,tau);c.fill()
    c.restore()
  }
  c.restore()
}
