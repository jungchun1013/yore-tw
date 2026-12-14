import type {Patrol} from './run'
import {shortMotion} from '../theatre/puppet'
type C=CanvasRenderingContext2D
type Spirit=Pick<Patrol['enemies'][number],'id'|'x'|'y'|'gait'|'flash'|'kind'|'age'|'cool'>
type Joint={x:number,y:number,side:number,image:HTMLCanvasElement}
const cache=new Map<number,{body:HTMLCanvasElement,joints:Joint[]}>()
// Local coordinates are 130 square, independent of the atlas resolution.
function cutSpirit(atlas:HTMLImageElement,id:number){
  const tile=atlas.naturalWidth/4
  function surface(){
    const cv=document.createElement('canvas')
    cv.width=cv.height=260
    return cv
  }
  const body=surface(),c=body.getContext('2d')!
  c.scale(2,2)
  c.drawImage(atlas,id%4*tile,Math.floor(id/4)*tile,tile,tile,0,0,130,130)
  const joints:Joint[]=[]
  function cut(x:number,y:number,side:number,d:string){
    const image=surface(),part=image.getContext('2d')!,path=new Path2D(d)
    part.scale(2,2);part.clip(path);part.drawImage(body,0,0,130,130)
    c.save();c.globalCompositeOperation='destination-out';c.fill(path);c.restore()
    joints.push({x,y,side,image})
  }
  if([1,3,4,6].includes(id)){
    const y=[0,106.5,0,106,102,0,101][id]
    for(const s of [-1,1])cut(65+s*16,y,s,'M'+(s<0?0:65)+' '+y+'h65v34h-65Z')
  }
  if(id===0)cut(67,100,1,'M46 99H86V130H46Z')
  if(id===9){
    cut(36,53,-1,'M0 0H43V47L33 62H0Z')
    cut(83,45,1,'M65 0H130V59H96L78 50Z')
  }
  if(id===11)cut(100,57,1,'M81 0H130V71L103 75L90 70L81 49Z')
  return {body,joints}
}
export function drawSpirit(c:C,atlas:HTMLImageElement,stage:number,m:Spirit,size:number,vanish=0,preview=false){
  const id=stage*4+m.kind
  let parts=cache.get(id)
  if(!parts){parts=cutSpirit(atlas,id);cache.set(id,parts)}
  const still=!preview&&shortMotion.matches
  const t=still?0:m.age+m.id*1.83,breath=Math.sin(t*3.4)
  const waiting=m.kind===1&&m.cool>4
  const cycle=still?0:Math.sin(m.gait??0)
  const bob=id===0?Math.sin(t*4)*6:id===11?Math.sin(t*3.4)*5:Math.abs(cycle)*(id===2||id===5?11:4)
  const recoil=still?0:Math.max(0,m.flash/.13)
  const crushed=waiting&&!still?.085:0
  const tilt=still?0:cycle*(id===9?.04:.08)+.024*breath+(m.id%2?1:-1)*(.23*recoil+vanish*.45)
  c.save();c.translate(m.x,m.y-5-size*(bob/130+vanish*.32))
  c.scale(size/130,size/130)
  c.rotate(tilt)
  c.translate(0,37)
  c.scale((1+.017*breath+crushed+recoil*.13)*(1-vanish*.66),(1-.026*breath-crushed-recoil*.14)*(1-vanish*.72))
  c.translate(-65,-102)
  c.globalAlpha=(m.flash>0?.68:1)*(1-vanish)
  for(const j of parts.joints){
    c.save()
    c.translate(j.x,j.y)
    const foot=[1,3,4,6].includes(id)
    c.rotate(foot?j.side*cycle*.34:id===0?.32*Math.sin(t*6):j.side*(cycle*.22+.09*breath))
    if(foot){
      c.fillStyle='#89502d';c.fillRect(-4,-4,8,7)
    }
    c.drawImage(j.image,-j.x,-j.y-(foot?Math.max(0,j.side*cycle)*4:0),130,130)
    c.restore()
  }
  c.drawImage(parts.body,0,0,130,130)
  c.restore()
  if(vanish&&!still){
    c.save();c.translate(m.x,m.y-6)
    c.globalAlpha=1-vanish
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2)
      c.fillStyle=i%2?'#fff0c2':'#c58750'
      c.save();c.translate(size*(.16+vanish*.44),-6*vanish);c.rotate(vanish*5)
      c.fillRect(-3,-2,6,4);c.restore()
    }
    c.restore()
  }
}
