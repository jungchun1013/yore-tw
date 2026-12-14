import { blocks, W, top, floor, clamp, dist, type Point } from './rules'

// Expand counters by the same clearance as movement, then link visible corners.
export function waypoints(stage:number,from:Point,to:Point){
  const walls=blocks[stage].map(b=>({l:b.x-12,r:b.x+b.w+12,t:b.y-12,b:b.y+b.h+12}))
  let goal={x:clamp(to.x,24,W-24),y:clamp(to.y,top,floor)}
  for(const w of walls)if(goal.x>w.l&&goal.x<w.r&&goal.y>w.t&&goal.y<w.b){
    const edges=[{...goal,x:w.l},{...goal,x:w.r},{...goal,y:w.t},{...goal,y:w.b}]
    goal=edges.sort((a,b)=>dist(a,goal)-dist(b,goal))[0]
  }
  function visible(a:Point,b:Point){
    return !walls.some(w=>{
      let lo=0,hi=1
      for(const [x,dx,l,r] of [[a.x,b.x-a.x,w.l,w.r],[a.y,b.y-a.y,w.t,w.b]]){
        if(!dx){if(x<=l||x>=r)return false;continue}
        const t1=(l-x)/dx,t2=(r-x)/dx
        lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2))
      }
      return hi-lo>1e-7
    })
  }
  if(visible(from,goal))return [goal]
  const points=[from,goal,...walls.flatMap(w=>[w.l,w.r].flatMap(x=>[w.t,w.b].map(y=>({x,y}))))]
  const cost=points.map(()=>Infinity),prev=points.map(()=>-1),used=new Set<number>()
  cost[0]=0
  while(used.size<points.length){
    let k=-1
    for(let i=0;i<points.length;i++)if(!used.has(i)&&(k<0||cost[i]<cost[k]))k=i
    if(k===1)break
    used.add(k)
    for(const [i,p] of points.entries()){
      const d=cost[k]+dist(points[k],p)
      if(d<cost[i]&&visible(points[k],p)){cost[i]=d;prev[i]=k}
    }
  }
  const path:Point[]=[]
  for(let i=1;i>0;i=prev[i])path.unshift(points[i])
  return path
}
