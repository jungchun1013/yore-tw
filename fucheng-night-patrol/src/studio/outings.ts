import {sandY,clamp,dist,H,W,top,type Point} from './rules'
export type Mode='story'|'hard'|'supply'|'marathon'
// Keep 'hard' as the saved night route. Only enemy health scales at night.
export const nightDifficulty=1.5
export const tours=[
  ['赤崁樓','九碑湧泉','打中紙妖後，池畔的石龜會回擊。走出粉筆圈，當心水柱！'],
  ['臺南一中','放學鐘','鐘聲一響，沿操場橫衝的五分車就來了。'],
  ['臺南文化中心','散場曲','兩道音波依序響起，穿過第一圈後留在圈內。'],
  ['巴克禮公園','樹下聽雨','落葉報信，走出樹下的落果影子。'],
  ['林默娘公園','迎海風','看浪頭從哪邊來，往南邊沙洲避浪。'],
  ['五妃廟','五盞燈','五枚燈印跟著腳步落下，別走回頭路。'],
  ['延平郡王祠','開山祭','五分車分兩路橫越，注意第二班車。']
] as const
export type Strike=Point & {initial?:number,ownerId?:number,turtle?:number,local?:boolean,radius:number,delay:number,life:number,type:'lift'|'seal'|'wave'|'row'|'halo'|'spring'|'fruit'}
export const turtleX=(index:number)=>388+index*38
// Draw and resolve the same moving shape. During windup there is no collider.
export function springRadius(a:Strike){
  return a.radius*clamp(Math.min(-a.delay,a.life+a.delay)/.12,0,1)
}
// The flash advances one tile at a time. The trailing scraps have no collider.
export const liftCells=6
export const liftPitch=(H-top)/liftCells
export const liftY=(i:number)=>top+(i+.5)*liftPitch
export function liftBeat(a:Strike){
  const step=a.life/liftCells
  const phase=-a.delay/step+1e-8
  return {cell:clamp(Math.floor(phase),0,liftCells-1),phase}
}
export function contact(a:Strike){
  const u=clamp(-a.delay/a.life,0,1)
  const x=a.type==='row'? -45+(W+90)*u:a.type==='wave'?W*(a.y?1-u:u):a.x
  const y=a.type==='lift'?liftY(liftBeat(a).cell):a.y
  const halfW=a.type==='row'?33:a.radius
  const halfH=a.type==='lift'?liftPitch/2:a.radius
  return {x,y,halfW,halfH,u}
}
export function impact(a:Strike,p:Point,bridge=false){
  if(a.delay>0||a.delay<=-a.life)return 0
  const {x,y,halfW,halfH}=contact(a)
  switch(a.type){
    case 'lift':return Math.abs(p.x-x)<=halfW&&p.y>=y-halfH&&p.y<y+halfH?12:0
    case 'row':{
      // Map the foot point into the same 84 × 58 paper cutout as caneTrain.
      const u=(p.x-x)*42/halfW,v=(p.y-y)*29/halfH
      if(Math.abs(u)>42||Math.abs(v)>29)return 0
      const body=v>=9&&v<=22
      const wheel=[-30,-16,16,30].some(i=>(u-i)**2+(v-22)**2<=49)
      return body||wheel||v<9&&v>=(u<0?-9:u<28?-21:-9)?12:0
    }
    case 'spring':return dist(a,p)<springRadius(a)?14:0
    case 'wave':return Math.abs(p.x-x)<=halfW&&p.y<sandY&&!bridge?16:0
    case 'halo':return Math.abs(dist(a,p)-a.radius)<24?(a.local?4:14):0
    case 'fruit':case 'seal':return dist(a,p)<a.radius?(a.local?6:13):0
  }
}
export function saltReach(r:number,age:number,life:number){
  return r*Math.min(1,Math.max(0,age)/(life*.72))
}
