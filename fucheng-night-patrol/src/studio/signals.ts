import type { Patrol } from './run'
import type { Strike } from './outings'
import {dist,sandY,water} from './rules'

export const hazards={
  lift:['電梯連爆','往左或右閃'],row:['五分車','往上或下閃'],
  spring:['水柱','離開粉筆圈'],fruit:['落果','離開粉筆圈'],seal:['落印','離開粉筆圈'],
  halo:['音波','避開兩圈之間'],wave:['浪頭','往下走到沙洲']
} as const
// Distance to the threatened footprint, including the safe hole in a sound wave.
export function gap(a:Strike,r:Pick<Patrol,'pos'|'onBridge'>){
  const p=r.pos
  switch(a.type){
    case 'lift':return Math.abs(p.x-a.x)-a.radius
    case 'row':return Math.abs(p.y-a.y)-a.radius
    case 'wave':return r.onBridge||p.y>=sandY?Infinity:0
    case 'halo':return Math.abs(dist(p,a)-a.radius)-24
    default:return dist(p,a)-a.radius
  }
}
export function warning(r:Patrol){
  let next:Strike|undefined,score=Infinity
  for(const a of r.strikes){
    if(a.delay<=0)continue
    const d=gap(a,r),s=a.delay+Math.max(0,d)/40
    if(d<(a.type==='halo'?28:55)&&s<score){next=a;score=s}
  }
  if(next){
    const [name,action]=hazards[next.type]
    return '！'+name+'將至・'+action
  }
  for(const m of r.enemies)if(m.cool>4&&(m.kind===1||m.kind===4&&(r.stage===2||r.fort))&&dist(m,r.pos)<150)
    return '！衝撞・往箭頭兩側閃'
  return ''
}
export function slowed(r:Patrol){return r.high&&!r.onBridge&&water(r.pos.x,r.pos.y)}
