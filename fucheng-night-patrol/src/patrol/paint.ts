import {coast,shoreArt,surf} from './coast'
import {channel} from './rules'
import {spiritSheet} from './spiritPaper'
import pavilion from './haishen.webp'
import {court,spring,caneTrain} from './garden'
import {contact,saltReach,type Strike} from './outings'
import {banners,grounds} from './sights'
import {loadPieces,charms} from './festivalArt'
import {BOSS_AT} from '../data/stages'
import {bosses} from './rules'
import {puppet,plant,shortMotion} from '../theatre/puppet'
import {standingHeight} from '../theatre/maps'
import {drawSpirit} from './spiritMotion'
import {nightBoard,enemyPool,moonHero,footing} from './moonlight'
import seedUrl from './heart-seed.svg'
import {art} from '../theatre/scenery'
import {paperFill,hash,type C} from '../render/kit'
import {W,H,top,blocks,heroes,foods,clamp,type Point} from './rules'
import {cupPose,merchant,type Patrol} from './run'

// Preserve the merchant's size relative to the playable characters.
const merchantHeight=standingHeight('fox')*55/67
export const asset=(name:string)=>import.meta.env.BASE_URL+'art/patrol/'+name+'.png'
const images=new Map<string,HTMLImageElement>()
const tau=Math.PI*2
const ink='#3b4357',vermilion='#ae402b',cream='#fff2d3'
const sprites=['spirits','charms','lobby','flight']
const shop=['rice-shop','brick-townhouse','pastry-shop','shophouse','market-shop','woodhouse']
const seedSheet=document.createElement('canvas')
seedSheet.width=seedSheet.height=96
let task:Promise<void>|undefined
export function load(){
  return task??=Promise.all([loadPieces(),...banners.map(async(src,i)=>{const im=new Image();im.src=src;await im.decode();images.set('site'+i,im)}),...[...Object.keys(shoreArt),...sprites,...heroes,...foods,...shop,'haishen','counter','banyan','seed','tudigong'].map(async k=>{
    const im=new Image()
    im.src=shoreArt[k]??(k==='haishen'?pavilion:k==='seed'?seedUrl:sprites.includes(k)?asset(k):art(k))
    await im.decode()
    if(k==='spirits'){
      const dialog=document.getElementById('night')
      if(dialog)spiritSheet(im).toBlob(blob=>{
        if(blob&&dialog.isConnected)dialog.style.setProperty('--spirits','url("'+URL.createObjectURL(blob)+'")')
      },'image/webp',.96)
    }
    if(k==='seed')seedSheet.getContext('2d')!.drawImage(im,0,0)
    else images.set(k,im)
  })]).then(()=>{}).catch(err=>{task=undefined;throw err})
}
function ellipse(c:C,x:number,y:number,w:number,h:number,color:string){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=color;c.fill()
}
function ring(c:C,x:number,y:number,r:number,color:string,width=1,end=tau){
  c.beginPath();c.arc(x,y,r,-Math.PI/2,end-Math.PI/2);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function pic(c:C,key:string,x:number,y:number,h:number,w?:number){
  const im=key==='seed'?seedSheet:images.get(key)!
  w??=im.width/im.height*h
  c.drawImage(im,x-w/2,y-h,w,h)
}
function sprite(c:C,key:string,i:number,x:number,y:number,size:number){
  const im=images.get(key)!,n=key==='flight'?2:4,s=im.width/n
  c.drawImage(im,(i%n)*s,Math.floor(i/n)*s,s,s,x-size/2,y-size/2,size,size)
}
function line(c:C,points:Point[],color:string,w:number){
  if(points.length===0)return
  c.beginPath();c.moveTo(points[0].x,points[0].y)
  for(const p of points)c.lineTo(p.x,p.y)
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function path(c:C,d:string,color:string){c.fillStyle=color;c.fill(new Path2D(d))}
function board(stage:number,site=-1){
  const cv=document.createElement('canvas')
  cv.width=W*2;cv.height=H*2
  const c=cv.getContext('2d')!
  c.scale(2,2);c.imageSmoothingQuality='high'
  paperFill(c,0,0,W,H,'#f0dfc1')
  if(site===0){court(c,images);return cv}
  if(site===4||(stage===2&&site<0)){coast(c,images,site===4);return cv}
  if(site>0){
    paperFill(c,0,0,W,H,grounds[site])
    c.drawImage(images.get('site'+site)!,0,0,W,120)
    c.strokeStyle='#fff5db70';c.lineWidth=3
    if(site===1)for(let i=0;i<4;i++){
      c.beginPath();c.ellipse(540,362,410+i*24,144+i*22,0,0,tau);c.stroke()
    }
    if(site===3||site===5)for(let i=0;i<90;i++){
      const x=hash(i,8)*W,y=130+hash(i,17)*470
      ellipse(c,x,y,5,2,site===3?'#7c883c66':'#c0504766')
    }
    if(site===2||site===6){
      for(let x=0;x<W;x+=90)for(let y=120;y<H;y+=54){
        c.fillStyle='#9358371c';c.fillRect(x+(y%108?45:0),y,87,1);c.fillRect(x+(y%108?45:0),y,1,52)
      }
    }
    return cv
  }

  if(stage===0){
    const im=images.get('lobby')!
    // Line up the three sills and the two counters with their collision geometry.
    // Only the empty strips of terrazzo between them absorb the extra space.
    const strips=[[40,0],[240,129],[555,305],[671,377],[941,H]]
    for(let i=1;i<strips.length;i++){
      const [src,y]=strips[i-1],[next,bottom]=strips[i]
      c.drawImage(im,0,src,im.width,next-src,0,y,W,bottom-y)
    }
    return cv
  }else if(stage===1){
    paperFill(c,0,0,W,92,'#638a8c')
    for(let i=0;i<36;i++){
      c.fillStyle=i%2?'#ecdcab9f':'#acc5b0';c.fillRect(hash(i,7)*W,hash(i,8)*86,11+hash(i,9)*50,2)
    }
    c.fillStyle='#9a6646';c.fillRect(0,92,W,15)
    for(let i=0;i<2;i++){
      const x=blocks[1][i].x
      for(let j=0;j<3;j++)pic(c,shop[3*i+j],x+47+j*95,382,[130,129,107,133,115,116][3*i+j],97)
    }

    path(c,'M471 54L571 54 543 79H495Z M513 13L548 53 486 53Z','#fff6de')
  }
  for(let i=0;i<480;i++){
    const x=hash(i,5)*W,y=top+hash(i,3)*(H-top)
    c.fillStyle=i%3===0?'#a8714222':'#fff8dd50';c.fillRect(x,y,1+hash(i,8)*6,1.5)
  }
  return cv
}
function label(c:C,s:string,x:number,y:number,color=ink){
  c.font='bold 15px system-ui';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#fff1d4de'
  c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y)
}
const hpBar={width:44,height:3,offset:15}
function levelEffect(c:C,r:Patrol,t:number,reduced:boolean){
  const {x,y}=r.pos
  c.save()
  c.translate(x,y-28)
  if(t<.46){
    const u=clamp((t-.1)/.36,0,1)
    r.collectedSeeds.forEach((seed,i)=>{
      const side=seed.x<x?-1:1
      const arc=reduced?0:Math.sin(u*Math.PI)
      const dx=(seed.x-x)*(1-u)+side*arc*(28+6*(i%3))
      const dy=(seed.y-y+28)*(1-u)-arc*(11+6*(i%2))
      const size=18+arc*8
      c.globalAlpha=Math.min(1,5*(1-u))
      ellipse(c,dx,dy,size*.65,size*.65,'#ffe390ad')
      pic(c,'seed',dx,dy+size/2,size)
    })
  }else{
    const u=(t-.46)/.54
    const ease=reduced?.7:1-(1-u)**3
    c.globalAlpha=Math.min(1,(1-u)*3)
    ring(c,0,0,26+ease*32,'#d58a32',3)
    ring(c,0,0,24+ease*32,cream,3)
    for(let i=0;i<10;i++){
      c.rotate(tau/10)
      c.save()
      c.translate(0,-(34+ease*(i%2?42:31)))
      const size=(i%2?1:.6)*(reduced?1:Math.sin(Math.PI*u)**.5)
      c.scale(size,size)
      path(c,'M0 -14 Q2 -2 10 0 Q2 2 0 14 Q-2 2 -10 0 Q-2 -2 0 -14','#c47c32')
      path(c,'M0 -11 Q1 -1 8 0 Q1 1 0 11 Q-1 1 -8 0 Q-1 -1 0 -11','#fff4ba')
      c.restore()
    }
  }
  c.restore()
}
function pathAt(c:C,x:number,y:number,d:string,color:string){
  c.save();c.translate(x,y);path(c,d,color);c.restore()
}
function crystals(c:C,s:Patrol['shots'][number],night:boolean){
  const r=saltReach(s.r,s.age,s.life),t=s.age/s.life
  c.save();c.translate(s.x,s.y)
  c.globalAlpha=Math.min(1,(1-t)*4)
  for(let i=0;i<14;i++){
    c.rotate(tau/14)
    c.save();c.translate(0,-r)
    const k=(i%2?.72:1)*Math.min(1,r/50)
    c.scale(k,k)
    if(night){
      c.save();c.rotate(-tau*(i+1)/14)
      footing(c,0,7,26,.6);c.restore()
    }
    path(c,'M0 -17L10 -3L5 9L0 15L-9 4L-9 -5Z','#a37933')
    path(c,'M0 -17L9 -4L0 10L-9 -5Z','#f6ffff')
    path(c,'M0 -17L9 -4L0 10Z','#ffe4a0')
    path(c,'M-9 -5L0 10L-1 13L-8 4Z','#e3ae48')
    c.restore()
  }
  c.restore()
}
function dangerPrint(c:C,a:Strike,night:boolean){
  const r=a.radius,band=a.type==='halo'
  const area=new Path2D()
  area.arc(a.x,a.y,band?r+24:r,0,tau)
  if(band){area.moveTo(a.x+r-24,a.y);area.arc(a.x,a.y,r-24,0,tau)}
  c.save()
  c.clip(area,'evenodd')
  c.translate(a.x,a.y)
  const edge=r+(band?24:0)
  c.fillStyle='#bc351729';c.fillRect(-edge,-edge,2*edge,2*edge)
  c.strokeStyle=night?'#ff8b7299':'#aa291f88';c.lineWidth=4;c.beginPath()
  for(let x=-2*edge;x<2*edge;x+=15){c.moveTo(x-edge,edge);c.lineTo(x+edge,-edge)}
  c.stroke();c.restore()
  c.save();c.strokeStyle=night?'#ff987c':'#a73421';c.lineWidth=2;c.stroke(area)
  // The fuse empties above the footprint without changing its collision boundary.
  c.translate(a.x,a.y+edge+14<H?a.y+edge+10:a.y-edge-10)
  path(c,'M-23 -4H23L21 4H-24Z','#82291e')
  c.fillStyle=cream;c.fillRect(-20,-1.6,40*Math.min(1,a.delay/1.5),3.2)
  c.restore()
}
function goldBurst(c:C,r:number){
  c.save()
  for(let j=0;j<16;j++){
    c.rotate(tau/16)
    pathAt(c,r,0,'M-11 -3L6 0L-10 4Z','#c88514')
    pathAt(c,r,0,'M-10 -2L5 0L-10 1Z','#fff0a5')
  }
  c.restore()
}
function drawStrike(c:C,a:Strike,now:number,night:boolean){
  if(a.delay>0&&!['lane','row','wave'].includes(a.type))dangerPrint(c,a,night)
  if(a.type==='spring'){spring(c,a,now,shortMotion.matches);return}
  const {x,y,halfW:w,halfH:h}=contact(a)
  const warn=a.delay>0,red='#b53028'
  c.save()
  if(a.type==='lane'||a.type==='row'){
    const row=a.type==='row'
    if(warn){
      // Short chevrons show movement, never a solid damaging column.
      c.translate(row?0:x,row?y:top)
      if(row)c.rotate(-Math.PI/2)
      c.fillStyle='#c3422716';c.fillRect(row?-h:-w,-2,2*(row?h:w),row?W:H)
      c.fillStyle=night?'#ff987cb3':'#a437264a'
      for(const side of [-1,1])c.fillRect(side*(row?h:w),0,2,row?W:H-top)
      for(let j=0;j<(row?W:H-top);j+=88){
        const d=j+(shortMotion.matches?0:now*52%88)
        pathAt(c,0,d,'M-10 -7L0 -1L10 -7L10 -1L0 6L-10 -1Z',night?'#ff987c':red)
      }
    }else caneTrain(c,x,y,w,h,row)
  }else if(a.type==='wave'){
    surf(c,warn?(a.y?W-18:18):x,w,a.y?-1:1,warn)
  }else if(a.type==='halo'){
    if(!warn){
      ring(c,x,y,w,red,48);ring(c,x,y,w,'#ed8c31',38);ring(c,x,y,w,cream,12)
    }
  }else if(warn){
    // A descending stamp stops above the ground until the strike lands.
    const k=Math.min(1,a.delay/.7)
    ellipse(c,x,y,12,6,'#74342677')
    if(a.type==='fruit')ellipse(c,x,y-54*k,12,14,'#c55025')
    else pathAt(c,x,y-54*k,'M-17 0V-10H-7V-24H7V-10H17V0Z',red)
  }else{
    c.translate(x,y);c.scale(w/40,w/40)
    ellipse(c,0,0,40,40,red)
    ring(c,0,0,36,cream,2)
    c.font='bold 39px serif';c.textAlign='center';c.fillStyle=cream
    c.fillText(a.type==='fruit'?'果':'封',0,13)
  }
  c.restore()
}

// Impacts are anchored to the target at the instant of contact, never the weapon origin.
function hitPaper(c:C,r:Patrol,reduced:boolean,pixel:number){
  const busy=r.hits.length>9
  let count=0
  c.save()
  c.textAlign='center';c.lineJoin='round'
  for(let i=r.hits.length-1;i>=0;i--){
    const hit=r.hits[i],age=r.t-hit.at
    const x=hit.x,y=hit.y-5
    if(age<.23){
      const u=reduced?.45:age/.23
      c.save()
      c.translate(x,y);c.rotate(hit.id*1.9)
      c.globalAlpha=Math.min(1,(1-u)*2)
      const rays=busy?4:6
      for(let j=0;j<rays;j++){
        c.rotate(tau/rays)
        const k=5+u*(j%2?13:21)
        c.beginPath();c.moveTo(k,-3);c.lineTo(k+9,-4);c.lineTo(k+7,3);c.lineTo(k,2)
        c.fillStyle='#fffdf5';c.strokeStyle='#a25c17';c.lineWidth=1.8
        c.closePath();c.stroke();c.fill()
      }
      c.restore()
    }
    if(count>=(busy?7:10)&&!hit.crit)continue
    const rise=reduced?0:Math.min(1,age/.34)*18
    const side=x<r.pos.x?-1:1
    const near=Math.abs(x-r.pos.x)<40&&Math.abs(y-r.pos.y)<85
    const tx=near?r.pos.x+side*74:x
    const ty=y-19-rise
    c.globalAlpha=clamp((.49-age)*7,0,1)
    const text=(hit.crit?'✦ ':count===0?'命中 ':'')+Math.round(hit.amount)
    c.font='900 '+Math.max(hit.crit?23:17,13*pixel)+'px system-ui'
    c.strokeStyle='#633811';c.lineWidth=3.8
    c.strokeText(text,tx,ty)
    c.fillStyle=hit.crit?'#ffdd41':'#fff2a1';c.fillText(text,tx,ty)
    count++
  }
  c.restore()
}

// Screen-space typography stays readable on portrait and landscape phones.
function damageSlip(c:C,r:Patrol,x:number,y:number,h:number,w:number,height:number,reduced:boolean){
  const hit=r.contactNotice
  if(!hit)return
  const age=r.t-hit.at
  if(age>=1.05)return
  const guard=hit.loss===0
  const key=guard?'#236957':'#ac241e',paper='#fff3cd'
  const text=hit.source+(guard?'　擋下':'  −'+Number(hit.loss.toFixed(1)))
  c.save()
  c.globalAlpha=clamp((1.05-age)*6,0,1)
  c.font='bold '+clamp(Math.round(h*.26),15,21)+'px system-ui'
  c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
  const half=c.measureText(text).width/2+13
  const lift=reduced?0:Math.min(1,age/.22)*9
  const above=y-h-18-lift
  const ty=above<100&&y+64<height?y+45+lift:above
  c.translate(clamp(x,half+3,w-half-3),clamp(ty,18,height-18))
  c.beginPath();c.moveTo(-half+5,-15);c.lineTo(half,-16);c.lineTo(half-4,0)
  c.lineTo(half,15);c.lineTo(-half,16);c.lineTo(-half+3,0);c.closePath()
  c.strokeStyle=paper;c.lineWidth=3;c.stroke();c.fillStyle=key;c.fill()
  c.fillStyle='#fff9dd';c.fillText(text,0,0)
  c.restore()
  if(age>.42)return
  c.save()
  c.globalAlpha=clamp((.42-age)*6,0,1)
  if(!guard){
    c.save();c.translate(x,y-h*.35)
    for(let j=0;j<8;j++){
      c.rotate(tau/8)
      pathAt(c,h*.38+(reduced?14:age*(j%2?75:110)),0,'M-3 -3L8 -4L6 2L-4 4Z',key)
    }
    c.restore()
  }
  c.translate(x,y-h*.35);c.rotate(hit.angle)
  c.translate(Math.max(32,h*.53)+(reduced?0:9*Math.max(0,1-age*6)),0)
  c.beginPath();c.moveTo(-8,0);c.lineTo(9,-11);c.lineTo(6,0);c.lineTo(9,11);c.closePath()
  c.strokeStyle=paper;c.lineWidth=3;c.stroke();c.fillStyle=key;c.fill()
  c.restore()
}

function field(c:C,r:Patrol,levelTime:number,reduced:boolean,pixel:number,actorUnit:number,minX:number,maxX:number){
  const night=r.mode==='hard'
  c.lineCap='round';c.lineJoin='round'
  if(r.stage===2&&r.tide>=24){
    for(let y=140;y<488;y+=28)for(const side of [-1,1]){
      const x=540+side*(channel(y))
      line(c,[{x:x-37,y},{x:x+6,y:y-5},{x:x+44,y}],r.high?'#fff8dba0':'#33657799',3)
    }
    if(r.rubbing){
      const route=[{x:130,y:371},{x:950,y:284}]
      line(c,route,'#bc8b58',46);line(c,route,'#f9e6bd',42)
    }
  }
  // Keep the merchant under actors, pickups and hazard markers.
  const tree=images.get('banyan')!
  if(r.stage===1&&!night)plant(c,tree,98,372,93,r.t)
  const vendor=merchantHeight*actorUnit
  puppet(c,'tudigong',images.get('tudigong')!,merchant.x,merchant.y,vendor,r.t,{action:'idle',phase:0})
  sprite(c,'flight',3,merchant.x+vendor*.38,merchant.y-vendor*.84,vendor*.31)
  if(r.delivery){
    const active=r.delivery>0,x=active?920:530,y=active?510:174
    pathAt(c,x,y,'M-38 -30H38L31 0L38 30H-38L-31 0Z','#e1aa43')
    sprite(c,'charms',active?4:10,x,y,48)
    label(c,active?'送達':'接件',x,y-44)
  }
  const destination=r.path[r.path.length-1]
  if(destination){
    ring(c,destination.x,destination.y,10,vermilion,2)
    ellipse(c,destination.x,destination.y,3,3,vermilion)
  }
  for(const d of r.drops){
    if(d.x<minX||d.x>maxX)continue
    if(d.item===-1){
      const size=d.value>3?21:16
      pic(c,'seed',d.x,d.y+size/2,size)
    }else if(d.item===-2){
      ring(c,d.x,d.y,30+2*Math.sin(r.t*4),'#da9c34',2)
      c.fillStyle='#ad4230';c.fillRect(d.x-17,d.y-12,34,27)
      c.fillStyle='#ffda80';c.fillRect(d.x-19,d.y-9,38,5);c.fillRect(d.x-2,d.y-12,4,27)
      label(c,'供盒',d.x,d.y-32)
    }else pic(c,foods[d.item],d.x,d.y+12,32)
  }
  if(r.ticket&&r.t>=20){
    const x=clamp(r.ticket.x,minX+110,maxX-110),y=r.ticket.y
    if(x===r.ticket.x){
      pathAt(c,x,y,'M-21 -12H21V-4L16 0L21 4V12H-21V4L-16 0L-21 -4Z','#8d532b')
      pathAt(c,x,y,'M-17 -9H17L13 0L17 9H-17L-13 0Z','#ffe79f')
    }
    label(c,x===r.ticket.x?'回程票':x<r.ticket.x?'回程票 →':'← 回程票',x,y-20)
  }
  if(r.levels[1]){
    const {x,y}=r.pos,rad=r.fireRadius

    for(let i=0;i<3;i++){
      const a=r.t*1.9+tau*i/3
      if(night)footing(c,x+rad*.84*Math.cos(a),y+rad*.84*Math.sin(a)+15,25,.75)
      for(let j=4;j>=0;j--){
        const angle=a-j*.13
        ellipse(c,x+rad*.84*Math.cos(angle),y+rad*.84*Math.sin(angle),8-j,9-j,'#edb531a8')
      }
      sprite(c,'charms',1,x+rad*.84*Math.cos(a),y+rad*.84*Math.sin(a),36)
    }
  }
  for(let i=0;i<r.birdCount;i++){
    const bird=r.bird(i)
    if(night)footing(c,bird.x,bird.y+44,36,.63)
    c.save();c.translate(bird.x,bird.y)
    if(Math.sin(bird.angle)>0)c.scale(-1,1)
    c.rotate(Math.cos(bird.angle)*.42)
    pathAt(c,0,0,'M-33 -6L-6 0L-39 5L-18 0Z','#e9aa21')
    sprite(c,'flight',1,0,0,55)
    c.restore()
  }
  for(const s of r.shots){
    if(s.age<0||s.kind===3)continue
    c.save()
    c.translate(s.x,s.y)
    if(night&&s.kind!==5)footing(c,0,s.kind===2?9:19,32,.66*Math.min(1,(s.life-s.age)*6))
    if(s.kind===0||s.kind===15){
      c.globalAlpha=clamp((s.life-s.age)*10,.25,1)
      c.save();c.rotate(s.dir);path(c,'M-48 0L-5 -6V6Z','#ffd24cce');c.restore()
    }
    if(s.kind===15){
      c.rotate(s.dir+Math.PI/2+Math.cos(s.age*10)*(s.sacred?-.46:.46))
      c.drawImage(charms[0],-25,-22,50,44)
    }else if(s.kind===16){
      const radius=s.r*Math.min(1,s.age/.36)
      c.globalAlpha=1-s.age/s.life
      goldBurst(c,radius)
      c.drawImage(charms[1],-25,-22,50,44)
    }else if(s.kind===5){
      c.globalAlpha=Math.min(1,(s.life-s.age)*3)
      ellipse(c,0,0,s.r,s.r,'#f1ba2932')
      goldBurst(c,s.r)
      c.globalAlpha*=.58
      sprite(c,'charms',5,0,0,s.r*1.6)
    }else if(s.kind===2){
      const t=s.age/s.life,blast=s.sacred,rad=s.r*(1-(1-t)**3)
      c.globalAlpha=1-t
      if(blast){
        ellipse(c,0,0,rad,rad,'#e6a32a48')
        ring(c,0,0,rad,'#c68622',3)
        ring(c,0,0,rad*.89,cream,2)
        for(let j=0;j<8;j++){
          c.rotate(tau/8)
          c.fillStyle=j%2?cream:'#c98a2f'
          c.fillRect(rad*.94,-2,9,4)
        }
      }else goldBurst(c,rad)
      for(const side of [-1,1]){
        c.save()
        c.translate(-side*12*Math.sin(s.dir),side*12*Math.cos(s.dir))
        c.scale(-1,blast?-side:-1)
        sprite(c,'flight',2,0,0,33);c.restore()
      }
    }else{
      c.rotate(s.dir+Math.PI/2)
      sprite(c,'flight',0,0,0,43)
    }
    c.restore()
  }
  const atlas=images.get('spirits')!
  if(!shortMotion.matches)for(const {m,at} of r.scraps){
    drawSpirit(c,atlas,r.stage,m,m.boss?99:m.elite?63:46,Math.min(1,(r.t-at)/.31),false,night)
  }
  for(const m of r.enemies){
    if((m.x<minX||m.x>maxX)&&m.cool<=4)continue
    const size=m.boss?99:m.elite?63:46

    if((m.kind===1||m.kind===4&&r.stage===2)&&m.cool>4){
      c.save();c.translate(m.x,m.y);c.rotate(m.angle)
      for(let dx=28;dx<=125;dx+=24)pathAt(c,dx,0,'M0 -8L11 0L0 8H-6L4 0L-6 -8Z',night?'#ff987c':'#b53028')
      c.restore()
    }
    if(night){
      enemyPool(c,m.x,m.y,size)
      footing(c,m.x,m.y+size*.31,size*.86)
    }else ellipse(c,m.x,m.y+size*.31,size*.35,size*.105,'#63391e30')
    if(m.elite||m.boss){

      c.fillStyle=ink;c.fillRect(m.x-size/2,m.y-size*.69,size,6)
      c.fillStyle='#c94931';c.fillRect(m.x-size/2+1,m.y-size*.69+1,(size-2)*m.hp/m.max,4)
    }
    drawSpirit(c,atlas,r.stage,m,size,0,false,night)
  }
  // Resolve hostile prints above the crowd so a contact cannot hide behind a sprite.
  for(const f of r.fading){
    const {x,y}=contact(f.strike),age=r.t-f.at
    c.save();c.globalAlpha=.65*(1-age/.23);c.translate(x,y)
    for(let j=0;j<8;j++){
      c.rotate(tau/8)
      pathAt(c,f.strike.radius+(reduced?0:age*38),0,'M0 0L6 -2L9 2L0 3Z','#866d54')
    }
    c.restore()
  }
  for(const a of r.strikes)drawStrike(c,a,r.t,night)
  for(const shot of r.shots)if(shot.kind===3)crystals(c,shot,night)
  hitPaper(c,r,reduced,pixel)
  const p=r.pos
  if(night)footing(c,p.x,p.y+4,49)
  else ellipse(c,p.x,p.y+4,22,7,'#5b381f47')

  if(r.charging){
    for(const side of [-1,1])pathAt(c,p.x+side*32,p.y-26,'M-5 0L0 -9L5 0L0 8Z','#e0a022')
  }
  if(r.shield){
    pathAt(c,p.x-26,p.y-46,'M0 -14L13 -9V1Q12 11 0 16Q-12 11 -13 1V-9Z','#1c6866')
    pathAt(c,p.x-26,p.y-46,'M0 -10L9 -6V0Q8 8 0 12Z','#b5dfbd')
  }
  if(levelTime>=.46){
    const pulse=Math.sin((levelTime-.46)/.54*Math.PI)
    c.globalAlpha=pulse*.65
    ellipse(c,p.x,p.y-28,47,47,'#ffe290')
  }
  c.globalAlpha=1
  const id=heroes[r.hero]
  const glow=levelTime>0?(levelTime-.46)/.54:(r.t-r.revivedAt)/.55
  const cast=(r.t-r.castAt)/.32
  const action=levelTime>0||glow<1?'level':cast<1?'cast':r.moving?'walk':'idle'
  const phase=action==='level'?glow:action==='cast'?cast:0
  const actor=night&&r.deck.evolved.size?moonHero:puppet
  actor(c,id,images.get(id)!,p.x,p.y+4,standingHeight(id)*actorUnit,r.t+levelTime*.9,{
    action,phase,wincing:action!=='level'&&r.wincing,
    look:action==='cast'?r.castSide:r.facing,
    stride:r.moving&&action!=='level'?r.stride:0,quiet:reduced
  })
  for(const pair of r.tosses){
    for(const side of [-1,1]){
      const cup=cupPose(pair,side)
      if(night)footing(c,cup.x,cup.y,28,.76)
      else ellipse(c,cup.x,cup.y,10-cup.height*.055,3,'#62251a45')
      c.save();c.translate(cup.x,cup.y-cup.height)
      c.rotate(cup.angle)
      c.scale(1,cup.face)
      sprite(c,'flight',2,0,0,33)
      c.restore()
    }
  }
  const barX=p.x-hpBar.width/2,barY=p.y+hpBar.offset
  c.fillStyle='#70432888';c.fillRect(barX,barY,hpBar.width,hpBar.height)
  const hit=r.contactNotice
  if(hit&&hit.loss>0&&r.t-hit.at<.6){
    const rest=clamp((.6-r.t+hit.at)/.35,0,1)
    c.fillStyle='#ffda77';c.fillRect(barX,barY,hpBar.width*(r.hp+Math.max(0,hit.before-r.hp)*rest)/r.maxHP,hpBar.height)
  }
  c.fillStyle=vermilion;c.fillRect(barX,barY,hpBar.width*r.hp/r.maxHP,hpBar.height)
  // Keep the outline at one CSS pixel as the arena scales to the viewport.
  c.strokeStyle='#fff';c.lineWidth=pixel
  c.strokeRect(barX-pixel/2,barY-pixel/2,hpBar.width+pixel,hpBar.height+pixel)
  if(r.benefit&&r.t-r.benefit.at<.95){
    c.save();c.globalAlpha=Math.min(1,(.95-r.t+r.benefit.at)*5)
    label(c,r.benefit.text,p.x,p.y+35,'#476347');c.restore()
  }
  if(levelTime>0){levelEffect(c,r,levelTime,reduced);return}
  // Keep the hero and the health bar legible when a whole pack takes a hit.
  const busy=r.effects.length>7
  for(const f of r.effects){
    const y=f.y-25-f.age*56
    if(f.x<minX||f.x>maxX||busy&&Math.abs(f.x-p.x)<45&&y>p.y-106&&y<p.y+32)continue
    c.globalAlpha=1-f.age/.4
    label(c,f.text,f.x,y)
  }
  c.globalAlpha=1
}
export function renderer(canvas:HTMLCanvasElement,stage:number,streetScale:()=>number){
  const c=canvas.getContext('2d')!
  let bg:HTMLCanvasElement,site=-2,night=false
  let left=0,up=0,scale=1,dense=false
  function render(r:Patrol,levelTime=0,reduced=false){
    // Keep the HUD at native resolution and avoid reallocations at the threshold.
    if(r.enemies.length>=50)dense=true
    if(r.enemies.length<32)dense=false
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,dense?1.25:2)
    if(!w||!h)return
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    }
    // Cover the arena without distorting the paper cutouts.
    scale=Math.max(w/W,h/H)
    left=scale*W>w?clamp(r.pos.x*scale-w/2,0,W*scale-w):(W*scale-w)/2
    up=clamp(r.pos.y*scale-Math.min(.79*h,h/2+170*scale),0,Math.max(0,H*scale-h))
    c.setTransform(dpr,0,0,dpr,0,0)
    c.clearRect(0,0,w,h)
    c.save();c.translate(-left,-up);c.scale(scale,scale)
    c.imageSmoothingQuality=dense?'low':'medium'
    c.beginPath();c.rect(0,0,W,H);c.clip()
    const next=r.touring?r.district:-1
    if(next!==site||night!==(r.mode==='hard')){
      site=next;night=r.mode==='hard';bg=board(stage,site)
      if(night){
        if(stage===1)plant(bg.getContext('2d')!,images.get('banyan')!,98,372,93,0)
        nightBoard(bg,stage)
      }
    }
    c.drawImage(bg,0,0,W,H);field(c,r,levelTime,reduced,1/scale,streetScale()/scale,left/scale-64,(left+w)/scale+64)
    c.restore()
    damageSlip(c,r,r.pos.x*scale-left,r.pos.y*scale-up,standingHeight(heroes[r.hero])*streetScale(),w,h,reduced)
    const arrival=r.t-BOSS_AT
    if(arrival>=0&&arrival<1.9&&r.boss){
      const u=reduced?1:Math.min(1,arrival*4,(1.9-arrival)*3)
      c.save()
      c.globalAlpha=u
      c.translate(w/2-(1-u)*44,r.pos.y*scale-up>h*.56?Math.min(h*.41,165):h-101)
      const k=Math.min(1,w/390,h/470)
      c.scale(k,k)
      for(const [offset,color] of [[7,'#d59b51'],[0,'#963a2b']] as const){
        c.save();c.translate(0,offset);c.rotate(offset?.018:-.018)
        c.beginPath();c.moveTo(-162,-32);c.lineTo(164,-32);c.lineTo(143,0);c.lineTo(161,32);c.lineTo(-162,32);c.lineTo(-146,0);c.closePath()
        c.fillStyle=color;c.fill();c.restore()
      }
      drawSpirit(c,images.get('spirits')!,r.stage,{...r.boss,x:-96,y:3},103)
      c.fillStyle=cream;c.font='bold 25px serif';c.textAlign='center';c.textBaseline='middle'
      c.fillText(bosses[r.stage],41,9)
      c.font='bold 12px serif';c.fillStyle='#fbd696';c.fillText('◆　首 領 登 場　◆',41,-17)
      c.restore()
    }
    if(scale*W>w||scale*H>h){
      for(const target of [...r.drops.filter(d=>d.item===-2),...r.enemies.filter(e=>e.elite||e.boss),...(r.delivery?[r.delivery<0?{x:530,y:174}:{x:920,y:510}]:[])]){
        const x=target.x*scale-left,y=target.y*scale-up
        if(x<0||x>w||y<0||y>h)label(c,x<0?'◀':x>w?'▶':y<0?'▲':'▼',clamp(x,15,w-15),clamp(y,20,h-15),vermilion)
      }
    }
  }
  function healthBar(p:Point){
    return {x:p.x*scale-left,y:(p.y+hpBar.offset+hpBar.height/2)*scale-up,
      width:hpBar.width*scale,height:hpBar.height*scale}
  }
  return {render,healthBar,merchantHeight:()=>merchantHeight*streetScale(),world:(x:number,y:number)=>({x:(x+left)/scale,y:(y+up)/scale}),player:(p:Point)=>({x:p.x*scale-left,y:p.y*scale-up})}
}
