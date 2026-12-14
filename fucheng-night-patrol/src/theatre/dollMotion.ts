import type {Pose} from './puppet'

// The first impulse and the hold fit inside the patrol's existing 270 ms hit.
// Freeze secondary motion as well, so the ears and sleeves don't drift.
export function impact(p:Pose){
  if(p.action!=='hurt')return 0
  const u=Math.min(1,Math.max(0,p.phase))
  if(u<.18)return 1-(1-u/.18)**3
  if(u<.49)return 1
  const v=(u-.49)/.51
  return (1-v)**2*(1-2.7*v)
}
export const wince=(p:Pose)=>p.action==='hurt'&&p.phase<.88
// Keep the existing cast duration. Draw back, snap forward, let the loose
// paper catch up a beat later. All channels settle before the next stride.
export function casting(p:Pose){
  const t=p.action==='cast'?p.phase:0
  const ease=(start:number,end:number)=>{
    const f=Math.min(1,Math.max(0,(t-start)/(end-start)))
    return f*f*(3-2*f)
  }
  const gather=ease(0,.23)*(1-ease(.23,.4))
  const release=ease(.23,.41)*(1-ease(.53,.96))
  const trail=ease(.33,.55)*(1-ease(.57,1))
  const focus=ease(0,.17)*(1-ease(.68,1))
  return {gather,release,trail,focus}
}
export const diningTime=2700
// Use the same print scale in gameplay, excluding extra transparent margins.
export const gamePrintHeight=1385
export const actorScale=(id:string)=>id==='miko'?1.15:1.1
export const seatedHeight=(id:string)=>108*actorScale(id)
export const servingWidth=51
export const servingHeight=57
export function heldDish(p:Pose,id:string,height:number,center:number,mouth:number){
  const im=p.dish
  if(p.action!=='eat'||!im?.naturalWidth)return
  const scale=height/seatedHeight(id)*Math.min(servingWidth/im.naturalWidth,servingHeight/im.naturalHeight)
  const w=im.naturalWidth*scale,h=im.naturalHeight*scale
  const top=mouth-40+Math.sin(p.phase*2*Math.PI)*5
  return {im,w,h,top,center,grip:top+h*.57}
}
export type Held=NonNullable<ReturnType<typeof heldDish>>
export function serve(c:CanvasRenderingContext2D,d:Held,mirror:boolean){
  c.save()
  c.translate(d.center,d.top)
  if(mirror)c.scale(-1,1)
  c.drawImage(d.im,-d.w/2,0,d.w,d.h)
  c.restore()
}
export function painPieces(cx:number,cy:number,mx:number,my:number){
  return [
    {name:'altPain0',label:'受擊左眼',x:cx-120,y:cy,d:'M-49 -32 L41 0 L-49 32 L-56 19 L-1 0 L-56 -19 Z'},
    {name:'altPain1',label:'受擊右眼',x:cx+120,y:cy,d:'M49 -32 L-41 0 L49 32 L56 19 L1 0 L56 -19 Z'},
    {name:'altPainMouth',label:'受擊嘴',x:mx,y:my,d:'M-35 0 Q0 -6 35 0 L35 10 Q0 6 -35 10 Z'}
  ]
}
