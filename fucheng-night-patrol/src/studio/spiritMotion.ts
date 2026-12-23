import {fortPrint} from '../patrol/fort'
import {nightInk} from './moonlight'
import {pieces} from '../patrol/festivalArt'
import {spiritParts,animateParts} from '../patrol/spiritParts'
import type {Patrol} from './run'
import {shortMotion} from '../theatre/puppet'
type C=CanvasRenderingContext2D
type Spirit=Pick<Patrol['enemies'][number],'id'|'x'|'y'|'gait'|'flash'|'kind'|'age'|'cool'|'fort'>&{angle?:number}
const cache=new Map<number,ReturnType<typeof spiritParts>>()
const darkPieces=new Map<number,HTMLCanvasElement[]>()
function nightPieces(stage:number){
  if(!darkPieces.has(stage))darkPieces.set(stage,pieces[stage].map(layer=>{
    const copy=layer.cloneNode() as HTMLCanvasElement
    copy.getContext('2d')!.drawImage(layer,0,0)
    nightInk(copy)
    return copy
  }))
  return darkPieces.get(stage)!
}
export function drawSpirit(c:C,atlas:HTMLImageElement,stage:number,m:Spirit,size:number,vanish=0,preview=false,night=false){
  const id=m.kind===4?12+stage:stage*4+m.kind
  const key=night?-id-1:id
  let parts=cache.get(key)
  if(m.fort===undefined&&m.kind!==4&&!parts){
    parts=spiritParts(atlas,id)
    if(night){
      nightInk(parts.body)
      for(const joint of parts.joints)nightInk(joint.face)
    }
    cache.set(key,parts)
  }
  const still=!preview&&shortMotion.matches
  const t=still?0:m.age+m.id*1.83,breath=Math.sin(t*3.4)
  const waiting=(m.kind===1||id===14||m.fort===3)&&m.cool>4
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
  c.globalAlpha=1-vanish
  if(m.flash>.055&&!still)c.filter='brightness(1.75) saturate(.32)'
  else if(night&&m.fort!==undefined)c.filter='brightness(.97)'
  if(m.fort!==undefined)fortPrint(c,m.fort,t,cycle,m.angle??0,waiting)
  else if(m.kind===4){
    const [body,trim]=night?nightPieces(stage):pieces[stage]
    c.drawImage(body,0,8,130,114)
    const pivot=stage===0?49*114/84:51
    c.translate(65,8+pivot)
    c.rotate(stage===0?-Math.floor(t*2)*Math.PI/30:.09*breath+.10*cycle+.21*recoil)
    c.drawImage(trim,-65,-pivot-vanish*25,130,114)
  }else animateParts(c,parts!,t,cycle,recoil,waiting&&!still,vanish)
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
