import {timberColor} from './ink'
import {hash,type C} from '../render/kit'
import {tilePitch} from './maps'

// Light seat stock above, darker leg stock on the weathered ends.
const wood={
  boards:[124,133,120,128].map(timberColor),rim:timberColor(164),
  foot:timberColor(96),opacity:.72,beam:timberColor(69)
}
// Original brick-red garden fence with a weathered grey wash at the base.
const brick={
  boards:['#a66443','#ad7049','#995738','#a36040'],rim:'transparent',
  foot:'#aca49894',opacity:1,beam:'#884b32'
}
export const fenceHeight=38

// The garden and movable sections share the same paper grain.
export function paperLayer(c:C){
  const paper=document.createElement('canvas')
  paper.width=240;paper.height=144
  const fibres=paper.getContext('2d')!
  fibres.scale(2,2)
  for(let i=0;i<5600;i++){
    fibres.fillStyle=hash(i,3)>.49?'#ffffd222':'#43281519'
    fibres.fillRect(hash(i,1)*120,hash(i,2)*72,.3+hash(i,4)*1.15,.38+hash(i,5)*.55)
  }
  const grain=c.createPattern(paper,'repeat')!
  grain.setTransform(new DOMMatrix().scale(.5))
  function sheet(shape:Path2D,color:string){
    c.save()
    c.shadowColor='#42301969';c.shadowOffsetY=3;c.shadowOffsetX=1;c.shadowBlur=4
    c.fillStyle=color;c.fill(shape);c.shadowColor='transparent'
    c.fillStyle=grain;c.fill(shape)
    c.restore()
  }
  return sheet
}

type Sheet=ReturnType<typeof paperLayer>

// Both styles use the same cut edge, sun-bleached foot and paper stock.
function post(c:C,sheet:Sheet,x:number,seed:number,width:number,mirror=false,finish=wood){
  const h=31+hash(seed,56)*6,w=width/2
  c.save()
  c.translate(x,3+hash(seed,117))
  if(mirror)c.scale(-1,1)
  c.rotate((hash(seed,12)-.5)*.095)
  const board=new Path2D()
  board.moveTo(-w,0);board.lineTo(-w+.3,-h);board.lineTo(w,-h+.35);board.lineTo(w-.3,0);board.closePath()
  sheet(board,finish.boards[Math.floor(hash(seed,76)*finish.boards.length)])
  c.clip(board)
  c.fillStyle=finish.rim
  c.fillRect(-w,-h,2*w,1.25)
  c.fillStyle=finish.foot
  c.globalAlpha=finish.opacity
  const wear=8+hash(seed,90)*7
  c.beginPath();c.moveTo(-w,0)
  for(let j=-w;j<=w+1;j+=.55)c.lineTo(j,-wear-.37*j+hash(seed,Math.round(j*10))*3)
  c.lineTo(w,0);c.fill()
  c.restore()
}

function bar(sheet:Sheet,x0:number,x1:number,y:number,thickness:number,beam=wood.beam){
  const top=y-thickness/2,bottom=y+thickness/2
  const rail=new Path2D()
  rail.moveTo(x0,top);rail.lineTo(x1,top);rail.lineTo(x1,bottom)
  rail.lineTo((x0+x1)/2,bottom-.3);rail.lineTo(x0,bottom);rail.closePath()
  sheet(rail,beam)
}

function drawPickets(c:C,width:number,count:number,offset:number,finish:typeof wood){
  const sheet=paperLayer(c)
  bar(sheet,0,width,-21,10*.95,finish.beam)
  for(let i=0;i<count;i++){
    const seed=i+offset
    const x=(i+.5)*width/count+(hash(seed,5)-.5)*3
    post(c,sheet,x,seed,(8.2+hash(seed,82)*3)*.95,false,finish)
  }
}

export function drawTempleFence(c:C){
  drawPickets(c,232,17,0,brick)
}

function drawRails(c:C,left:boolean,right:boolean,flip:boolean,variant:number){
  const sheet=paperLayer(c)
  const width=8.5*1.2
  const start=left?0:width/2+1,end=right?tilePitch:tilePitch-width/2-1
  for(const y of [-23,-8])bar(sheet,start,end,y,6*1.1)
  // The two halves at a shared edge use the same cut even if one tile is flipped.
  post(c,sheet,start,left?variant:flip?2:1,width,!left&&flip)
  post(c,sheet,end,right?(variant+1)%4:flip?1:2,width,!right&&flip)
}

const prints=new Map<string,string>()
export function fenceArt(key:string,{left=false,right=false,flip=false,col=0}={}){
  if(key!=='fencePiece'&&key!=='pickets')return
  const variant=col%4
  const id=[key,left,right,flip,variant].join('/')
  const cached=prints.get(id)
  if(cached)return cached
  const sheet=document.createElement('canvas')
  sheet.width=Math.round(tilePitch*3)
  sheet.height=fenceHeight*3
  const c=sheet.getContext('2d')!
  c.scale(sheet.width/tilePitch,3)
  c.translate(0,fenceHeight-4)
  if(key==='pickets')drawPickets(c,tilePitch,3,variant*3,wood)
  else drawRails(c,left,right,flip,variant)
  const url=sheet.toDataURL()
  prints.set(id,url)
  return url
}
