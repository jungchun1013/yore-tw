import { renderer } from './paint'
import { standingHeight } from '../theatre/maps'
import { Take, type Clip } from './film'

export function screen(canvas:HTMLCanvasElement){
  let stage=-1,view:ReturnType<typeof renderer>
  let take:Take
  function reset(clip:Clip,dodge:boolean,level:number,night:boolean){
    take=new Take(clip,dodge,level,night)
    if(take.r.stage!==stage){
      stage=take.r.stage
      view=renderer(canvas,stage,()=>canvas.clientHeight/610*78/standingHeight('miko'))
    }
  }
  function seek(frame:number,onStep?:(take:Take)=>void){
    if(frame<take.frame)reset(take.clip,take.dodge,take.level,take.night)
    while(take.frame<frame){
      take.advance()
      onStep?.(take)
    }
    view.render(take.r)
    return take
  }
  return {reset,seek}
}
