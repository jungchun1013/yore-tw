import {hazards,warning} from './signals'
import {impact,nightDifficulty,saltReach,tours,type Mode,type Strike} from './outings'
import { benefits, readRanks, type Ranks } from './affinity'
import { waypoints } from './path'
import { mulberry32 } from '../game/world'
import type { SfxEvent } from '../game/types'
import { BOSS_AT, ELITE_AT, RUN_SECONDS, RING_AT, PARADE_AT } from '../data/stages'
import { Deck } from './deck'
import { fortNames, spirits, supply, weaponIds, readPractice, broadcastAt, skipDuration, skipLoss, type Point, W, blocks, clamp, dist, doors, floor, foodText, top, water } from './rules'

export const fps=30
export const enemyLimit=80
export const prices={reroll:30,revive:120}
export const merchant={x:448,y:220}
const dt=1/fps,tau=2*Math.PI
type Enemy=Point & {fort?:number,gait?:number,birdHit?:number,id:number,kind:number,hp:number,max:number,r:number,speed:number,elite:boolean,boss:boolean,slow:number,flash:number,age:number,cool:number,angle:number}
type Shot=Point & {sacred?:boolean,kind:number,age:number,life:number,dir:number,r:number,dmg:number,hit:Map<number,number>,pierce:number}
type Toss=Point & {from:Point,age:number,life:number,sacred:boolean,power:number,dir:number}
export function cupPose(pair:Toss,side:number){
  // Last eight frames are a shorter, lower rebound with its own rotation.
  const bounce=8/fps,first=pair.life-bounce
  const rebounding=pair.age+1e-6>=first
  const t=clamp(rebounding?(pair.age-first)/bounce:pair.age/first,0,1)
  const arc=4*t*(1-t)
  const step=Math.min(.32,38/Math.max(1,dist(pair,pair.from)))
  const fraction=rebounding?1-step*(1-t):(1-step)*t
  const offset=side*(12+(rebounding?4:8)*arc)
  return {
    x:pair.from.x+(pair.x-pair.from.x)*fraction-offset*Math.sin(pair.dir),
    y:pair.from.y+(pair.y-pair.from.y)*fraction+offset*Math.cos(pair.dir),
    height:rebounding?(27+side*5)*arc:24*(1-t)+(64+side*14)*arc,
    angle:side*tau*t*(rebounding?.5:1),rebounding,
    face:rebounding&&side<0&&pair.sacred?Math.cos(Math.PI*t):1
  }
}
type Drop=Point & {item:number,value:number,pull:boolean}
export type Decision='level'|'box'|'rumor'|'evolve'
export type End='win'|'lost'|'quit'
const point=(p:Point)=>({x:p.x,y:p.y})
export class Patrol {
  rng:()=>number
  deck:Deck
  tick=0
  get t(){return this.tick/fps}
  pos={x:540,y:423}
  readonly growth:ReturnType<typeof benefits>
  get maxHP(){return this.growth.maxHP}
  hp:number
  inv=0
  shield=false
  moving=false
  encounters=0
  stride=0
  facing=1
  castAt=-1
  castSide=1
  #cells=new Map<number,Enemy[]>()
  #pool:Enemy[][]=[]
  hurtAt=-1
  lastAttack?:{weapon:number,at:number,amount:number,crit:boolean}
  contactNotice?:{at:number,loss:number,before:number,source:string,angle:number}
  hits:(Point & {at:number,id:number,amount:number,crit:boolean})[]=[]
  get wincing(){return this.hurtAt>=0&&this.t-this.hurtAt<.22}
  revivedAt=-1
  scraps:{m:Enemy,at:number}[]=[]
  level=1
  xp=0
  get need(){return Math.floor(10+this.level*2+this.level**2*.29)}
  get levels(){return this.deck.levels}
  decision:Decision|null=null
  end:End|null=null
  #earned=0
  #spent=0
  get coins(){return Math.floor(this.#earned*(100+this.growth.income)/100)-this.#spent}
  revived=false
  revive=false
  // Use this run's earnings first. Return only the balance payable from savings.
  purchase(item:keyof typeof prices,savings:number){
    const cost=prices[item]
    if(this.end||this.coins+savings<cost||item==='revive'&&(this.revive||this.revived))return
    const used=Math.min(cost,this.coins)
    this.#spent+=used
    if(item==='reroll')this.deck.rerolls++
    else this.revive=true
    return cost-used
  }
  earn(amount:number,drop=false){
    this.#earned+=amount
    if(drop&&this.growth.extraCoin>0&&this.rng()<this.growth.extraCoin){
      this.#earned++
      this.effects.push({...this.pos,age:0,text:'＋1 枚'})
    }
  }
  kills=0
  rumor=-1
  #reducedUntil=0
  get broadcastIn(){return this.rumor<0?Math.max(0,broadcastAt-Math.floor(this.t)):0}
  get pickupRadius(){return (74+this.growth.reach+this.levels[8]*24)*(this.t<this.#reducedUntil?1-skipLoss/100:1)}
  path:Point[]=[]
  events:SfxEvent[]=[]
  message=''
  messageTime=0
  enemies:Enemy[]=[]
  shots:Shot[]=[]
  tosses:Toss[]=[]
  #missedToss=false
  drops:Drop[]=[]
  collectedSeeds:Point[]=[]
  ticket?:Point
  recovered=false
  strikes:Strike[]=[]
  fading:{strike:Strike,at:number}[]=[]
  benefit?:{text:string,at:number}
  #warning=''
  effects:(Point & {age:number,text:string})[]=[]
  bossDown=false
  get boss(){return this.enemies.find(m=>m.boss&&m.hp>0)}
  get duration(){return this.mode==='supply'?300:this.mode==='marathon'?1800:RUN_SECONDS}
  get touring(){return this.mode==='supply'||this.mode==='marathon'}
  get surge(){return this.mode==='marathon'?clamp(this.level-22,0,20)*8:0}
  get district(){return this.mode==='marathon'?Math.min(6,Math.floor(this.t/240)):this.site}
  get tide(){
    if(this.touring||this.stage!==2||this.t<84)return -1
    return this.t>=BOSS_AT?(this.t-BOSS_AT)%16+24:(this.t-84)%40
  }
  get high(){return this.tide>=28}
  get onBridge(){return !this.touring&&this.rubbing&&Math.abs(this.pos.y-(385-.106*this.pos.x))<24}
  get fireRadius(){return (78+(this.levels[1]>=3?14:0)+(this.deck.evolved.has(1)?18:0))*(1+.08*this.levels[9])}
  get birdCount(){return !this.levels[4]?0:this.deck.evolved.has(4)?3:this.levels[4]>=3?2:1}
  bird(i:number){
    const angle=this.t*(3.2+.15*this.levels[6])+tau*i/this.birdCount
    return {x:this.pos.x+120*Math.cos(angle),y:this.pos.y+120*Math.sin(angle),angle}
  }
  delivery=0
  delivered=0
  #id=0
  #spawn=10
  #box=0
  savedBox=false
  #cool:number[]=Array(Math.max(...weaponIds)+1).fill(0)
  #shieldTime=0
  readonly practice:number[]
  #nextBoss=0
  #regen=0
  #haste=0
  #food=0
  #lastStrike=-10
  #nextSite=9
  #volley=0
  constructor(readonly stage:number,readonly hero:number,seed:number,readonly rubbing=false,ranks:Ranks=readRanks(),training:number[]=[],readonly favor=-1,readonly mode:Mode='story',readonly site=0){
    this.practice=readPractice(training)
    this.growth=benefits(ranks)
    this.growth.maxHP+=3*this.practice[0]
    this.growth.reach+=6*this.practice[2]
    this.hp=this.maxHP
    this.rng=mulberry32(seed)
    this.deck=new Deck(hero,this.rng)
    if(favor===0)this.shield=true
    if(favor===1)this.deck.rerolls++
    if(favor===2)this.xp+=6

  }
  meal=-1
  applyMeal(id:number){
    if(this.meal!==-1)return
    this.meal=id
    if(id===0)this.xp+=6
    if(id===1)this.shield=true
    if(id===2)this.deck.rerolls++
  }
  say(msg:string,sec=2){this.message=msg;this.messageTime=sec}
  #magnet(){for(const d of this.drops)if(d.item===-1)d.pull=true}
  #restore(n:number){
    const gain=Math.min(n,this.maxHP-this.hp)
    if(gain<=0)return
    this.hp+=gain
    this.benefit={text:'回復 ＋'+Number(gain.toFixed(1)),at:this.t}
  }
  #heal(n:number){this.#restore(n);this.events.push('heal')}
  pick(index:number){
    const id=this.deck.choices[index]
    if(!this.decision||id===undefined)return
    if(this.decision==='rumor'){
      this.rumor=id
      if(id===2){
        this.deck.rerolls++
        this.#reducedUntil=this.t+skipDuration
      }
    }else if(this.decision==='evolve'){
      this.deck.evolved.add(id)
      this.events.push('evolve')
    }else if(!supply(id))this.levels[id]++
    else if(id===12)this.#heal(28)
    else if(id===13)this.earn(25)
    else{this.#magnet();this.shield=true}
    this.deck.choices=[]
    this.collectedSeeds.length=0
    this.decision=null
    this.#offer()
  }
  reroll(){
    if(this.decision!=='level'||!this.deck.rerolls||this.deck.choices.every(supply))return
    this.deck.rerolls--
    this.deck.draw(true)
  }
  holdBox(){
    if(this.duration<=420||this.decision!=='box'||this.savedBox||this.t>=780)return
    this.savedBox=true
    this.collectedSeeds.length=0
    this.decision=null
    this.deck.choices=[]
    this.#offer()
  }
  #offer(){
    if(this.end||this.decision)return
    // A banked box waits for a valid build, or returns before the boss.
    if(this.savedBox&&(this.t>=780||(this.t>=420&&this.deck.ready().length))){
      this.savedBox=false
      this.#box++
    }
    if(this.#box){
      this.#box--
      const ready=this.t>=420?this.deck.ready():[]
      if(ready.length){this.decision='evolve';this.deck.choices=ready}
      else {this.decision='box';this.deck.draw()}
      this.events.push('chest')
    }else if(this.xp>=this.need){
      // Finish only nearby seeds already in flight. Distant drops stay on the ground.
      this.drops=this.drops.filter(d=>{
        if(d.item!==-1||!d.pull||dist(this.pos,d)>100)return true
        this.#collectSeed(d)
        return false
      })
      this.xp-=this.need
      this.level++
      // A low-health level is a small recovery window, not an extra life.
      const recovery=(4-this.stage)+(this.hp<=35?2:0)
      this.hp=Math.min(this.maxHP,this.hp+recovery)
      this.decision='level';this.deck.draw();this.events.push('level')
    }else if(this.t>=broadcastAt&&this.rumor<0){
      this.decision='rumor';this.deck.choices=[0,1,2]
    }
  }
  get north(){return this.touring&&this.district===0?210:top}
  #move(p:Point,x:number,y:number){
    const oldX=p.x
    p.x=clamp(p.x+x,24,W-24);p.y=clamp(p.y+y,this.north,floor)
    for(const b of blocks[this.stage]){
      const l=b.x-12,r=b.x+b.w+12,u=b.y-12,v=b.y+b.h+12
      if(p.x>l&&p.x<r&&p.y>u&&p.y<v){
        if(oldX<=l||oldX>=r)p.x=oldX<=l?l:r
        else p.y=p.y<(u+v)/2?u:v
      }
    }
  }
  walkTo(p:Point){this.path=waypoints(this.stage,this.pos,{x:p.x,y:Math.max(p.y,this.north)})}
  #walk(ix:number,iy:number){
    if(ix||iy)this.path=[]
    const target=this.path[0]
    if(target){ix=target.x-this.pos.x;iy=target.y-this.pos.y}
    const len=Math.hypot(ix,iy)
    this.moving=len>.1
    if(Math.abs(ix)>.1)this.facing=Math.sign(ix)
    const wet=this.high&&water(this.pos.x,this.pos.y)&&!this.onBridge
    const speed=158*(1+this.growth.speed+.08*this.hero+.06*this.levels[7]+(this.rumor===0?.12:0))*(wet?.75:1)
    const step=dt*speed
    if(this.moving)this.stride+=step/72
    if(target&&len<=step){this.pos=target;this.path.shift()}
    else if(this.moving)this.#move(this.pos,ix*step/len,iy*step/len)
  }
  #edge(){
    let p:Point
    do{
      const a=this.rng(),b=this.rng()
      p=a<.5?{x:a<.25?24:W-24,y:top+(floor-top)*b}:{x:24+b*(W-48),y:a<.75?top:floor}
      p.y=Math.max(p.y,this.north)
    }while(dist(p,this.pos)<250)
    return p
  }
  #enemy(kind:number,where=this.#edge(),elite=false,boss=false){
    // Preserve room for scripted arrivals even on long routes.
    if(this.enemies.length>=enemyLimit){
      if(!elite&&!boss)return
      const replace=this.enemies.findIndex(m=>!m.boss&&!m.elite)
      if(replace<0)return
      this.enemies.splice(replace,1)
    }
    if(!elite&&!boss&&this.enemies.length>=enemyLimit-ELITE_AT.length-1)return
    const min=Math.min(16,this.t/60)
    // Ease into a different pace for each street after the first elite.
    const pressure=clamp((min-4)/8,0,1)
    const hp=boss?[4400,5500,6400][this.stage]:(11+min*3.5)*(1+.07*this.stage+pressure*[.05,.20,.22][this.stage])*[1,1.3,.86,1,1.15][kind]*(elite?12:1)
    const e:Enemy={...where,id:++this.#id,kind:boss?3:kind,hp,max:hp,r:boss?38:elite?24:14,
      speed:boss?49:(44+min*2.4+this.stage*3+pressure*[5,22,22][this.stage])*[1,.86,1.06,1,.91][kind],elite,boss,age:0,slow:0,flash:0,cool:2+this.rng()*3,angle:0}
    if(this.touring){
      const pressure=this.mode==='supply'?.78:Math.min(1.22,.76+min*.018)
      e.max=e.hp*=pressure
      e.speed*=this.mode==='supply'?.89:Math.min(1,.88+min*.006)
    }else if(this.mode==='hard'){
      e.max=e.hp*=nightDifficulty
    }
    if(this.touring&&this.district===0&&!boss){
      e.fort=elite?4:kind===4?3:kind
      this.encounters|=1<<(5+e.fort)
    }else this.encounters|=1<<e.kind
    this.#move(e,0,0);this.enemies.push(e)
  }
  #burst(type:Strike['type'],x:number,y:number,radius:number,delay:number,life=.18,local=false){
    this.strikes.push({type,x,y,radius,delay,life,local})
  }
  #special(){
    const t=this.t,stage=this.stage,p=this.pos,b=this.boss
    if((t===18&&this.level===1)||t%60===0)this.#magnet()
    if(t===75)this.#enemy(4)
    if(this.touring&&t>=this.#nextSite&&(this.district!==0||t-this.#lastStrike<=2)){
      const site=this.district
      const n=this.#volley++
      this.#nextSite=t+10+Math.floor(this.rng()*8)
      if(site===0){
        // The first three monuments answer a hit, then the next three, then the last three.
        const cx=clamp(p.x,115,W-115)
        for(let i=0;i<3;i++){
          this.strikes.push({type:'spring',x:cx+(i-1)*104,y:clamp(p.y+(i===1?0:n%2?50:-50),211,565),
            turtle:(n%3)+i*3,radius:41,delay:1.55+i*.23,life:.82})
        }
      }else if(site===1||site===6){
        this.#burst('row',0,p.y,32,1.7,2.4)
        if(site===6)this.#burst('lane',p.x,top,42,2.2,1.3)
      }else if(site===2){
        for(let j=0;j<2;j++)this.#burst('halo',p.x,p.y,75+j*76,1.5+j,.4)
      }else if(site===3||site===5){
        for(let j=0;j<5;j++){
          const angle=n+j*2*Math.PI/5
          this.#burst(site===3?'fruit':'seal',p.x+(j?112:0)*Math.cos(angle),p.y+(j?112:0)*Math.sin(angle),44,1.5+j*.32,.34)
        }
      }else this.#burst('wave',0,n%2,25,2.4,6)
      this.say(site===0?'石龜回擊，走出斜紋，閃避水柱':tours[site][2],site===0?1.5:3)
      this.events.push('parade')
    }
    if(this.mode==='marathon'&&t%120===0&&t>=900)this.#enemy(4,this.#edge(),true)
    if(ELITE_AT.includes(t)){
      this.#enemy(t===ELITE_AT[1]?4:ELITE_AT.indexOf(t),this.#edge(),true)
      this.events.push('parade')
    }
    if(RING_AT.includes(t)){
      const gap=this.rng()*tau
      for(let i=2;i<=13;i++){
        const a=gap+i*tau/16
        const q={x:p.x+260*Math.cos(a),y:p.y+260*Math.sin(a)}
        if(q.x>25&&q.x<W-25&&q.y>top&&q.y<floor)this.#enemy(0,q)
      }
    }
    if(PARADE_AT.includes(t)){
      for(let i=0;i<8;i++)this.#enemy(i%2)
      this.events.push('parade')
    }
    if(t===BOSS_AT||this.mode==='marathon'&&t===1680&&!b){
      this.#enemy(0,this.#edge(),false,true);this.events.push('boss')
      this.#nextBoss=t+2
    }
    if(stage===0&&t>=60&&t<BOSS_AT&&((t-60)%32===0||PARADE_AT.includes(t))){
      const lane=t===60?1:Math.floor(this.rng()*3)
      this.#burst('lane',doors[lane],top,42,1.8,1.28)
      if(PARADE_AT.includes(t))this.#burst('lane',doors[(lane+1)%3],top,42,2.5,1.28)
      this.events.push('parade');this.say(t===60?'五分車來了，往左右閃！':'當心甘蔗五分車')
    }
    if(stage===1&&[90,300,540].includes(t)){
      this.delivery=-20;this.say('碼頭接件')
    }
    if(stage===2&&this.tide===24&&t<=BOSS_AT){
      this.say('即將漲潮',2);this.events.push('parade')
    }
    // Rehearse one boss tell at a time, between the elite encounters.
    if(stage===1&&t>=270&&t<BOSS_AT&&(t-270)%40===0){
      this.#burst('seal',p.x,p.y,77,1.7)
      this.say('腳下有紅印，快走開！',1.7)
    }
    if(!this.touring&&stage===2&&t>=348&&t<BOSS_AT&&(t-348)%80===0){
      this.#burst('wave',0,p.x>W/2?0:1,25,3,6)
      this.say('浪來了，往下走到沙洲！',4)
    }
    if(!this.touring&&b&&t>=this.#nextBoss){
      const second=b.hp<b.max/2||t>=840
      if(stage===0){
        const lane=doors.reduce((x,y)=>Math.abs(x-p.x)<Math.abs(y-p.x)?x:y)
        this.#burst('lane',lane,top,52,2,1.1)
        if(second)this.#burst('row',0,p.y,35,2.65,2.2)
      }else if(stage===1){
        this.#burst('seal',p.x,p.y,92,1.55)
        if(second)for(let j=0;j<4;j++){
          const a=Math.atan2(b.y-p.y,b.x-p.x)+j*Math.PI/2
          this.#burst('seal',p.x+118*Math.cos(a),p.y+118*Math.sin(a),64,2.1+j*.38)
        }
      }else{
        this.#burst('wave',0,0,25,2,6)
        if(second)this.#burst('halo',p.x,p.y,141,3.8,.55)
      }
      this.#nextBoss=t+(stage===2?16:second?5:7)
    }
    if(t>=45&&t%45===0){
      if(this.drops.filter(d=>d.item>=0).length>=3){
        this.drops.splice(this.drops.findIndex(d=>d.item>=0),1)
      }
      this.#food=this.hp<=35?0:Math.floor(this.rng()*6)
      // Bring emergency soup within a short detour, on the playable side of obstacles.
      const spot=this.#edge()
      if(this.hp<=35){
        const a=Math.atan2(spot.y-p.y,spot.x-p.x)
        spot.x=p.x;spot.y=p.y
        this.#move(spot,70*Math.cos(a),70*Math.sin(a))
      }
      this.drops.push({...spot,item:this.#food,value:0,pull:false})
    }
  }
  #hazards(){
    const p=this.pos
    if(this.delivery<0){
      this.delivery=Math.min(0,this.delivery+dt)
      if(dist(p,{x:530,y:174})<47){this.delivery=25;this.say('送到右下角金旗')}
    }else if(this.delivery>0){
      this.delivery=Math.max(0,this.delivery-dt)
      if(this.delivery>0&&dist(p,{x:920,y:510})<55){
        this.delivered++;this.deck.rerolls++;this.#magnet();this.delivery=0;this.say('送達　重抽 ＋1')
      }else if(this.tick%(5*fps)===0)this.#enemy(0)
    }
    this.fading=this.fading.filter(f=>this.t-f.at<.23)
    for(const a of this.strikes){
      if(a.delay>0&&a.delay<=dt)this.events.push('launch')
      a.delay-=dt
      if(a.delay<=-a.life)this.fading.push({strike:a,at:this.t})
      const damage=impact(a,p,this.onBridge)
      if(damage){
        const source=hazards[a.type][0]
        const angle=a.type==='row'?Math.PI:a.type==='wave'?(a.y?0:Math.PI):
          a.type==='halo'?Math.atan2(a.y-p.y,a.x-p.x):-Math.PI/2
        this.#hit(damage,source,angle)
      }
    }
    this.strikes=this.strikes.filter(a=>a.delay>-a.life)
  }
  #hit(dmg:number,source:string,angle:number){
    if(this.inv>0||this.t<8)return
    const before=this.hp
    if(this.shield){
      this.shield=false
      this.events.push('guard')
    }else{
      this.hp=Math.max(0,this.hp-Math.max(1,(dmg-this.levels[11]+(this.rumor===1?2:0))*this.growth.damageTaken))
      this.hurtAt=this.t
      this.events.push('hurt')
    }
    this.contactNotice={at:this.t,loss:before-this.hp,before,source,angle}
    this.inv=[1.2,1.1,.9][this.stage]+(this.hp<=35?.45:0)
  }
  #monsters(){
    const p=this.pos,min=Math.min(16,this.t/60)
    // Keep space for the boss and its telegraphed attacks.
    const crowd=this.mode==='marathon'&&this.t>=BOSS_AT?1.45:this.t>=BOSS_AT?.55:1
    this.#spawn+=dt*(1.7-(this.stage===0?.35*Math.max(0,1-min):0)+.21*min+this.stage*.1)*crowd
    const cap=(21+min*3.6)*crowd
    while(this.#spawn>=1){
      this.#spawn--
      if(this.enemies.length<cap)this.#enemy(this.t>=75&&this.#id%15===0?4:this.t<35?0:this.rng()<.56?0:this.t<115||this.rng()<.65?1:2)
    }
    const cells=this.#cells
    for(const bucket of cells.values()){bucket.length=0;this.#pool.push(bucket)}
    cells.clear()
    for(const m of this.enemies){
      if(m.hp<=0)continue
      m.age+=dt;m.slow-=dt;m.flash-=dt;m.cool-=dt
      const d=dist(m,p)
      let dx=p.x-m.x,dy=p.y-m.y
      // Route around each street block by following its nearest open end.
      for(const b of blocks[this.stage]){
        const x=b.x-12,y=b.y-12,r=x+b.w+24,v=y+b.h+24
        if(m.x>x&&m.x<r&&((m.y<=y&&p.y>y)||(m.y>=v&&p.y<v))){
          dx=(m.x+p.x<x+r?x-9:r+9)-m.x
          dy=m.y<=y?y-m.y:v-m.y
        }else if(m.y>y&&m.y<v&&((m.x<=x&&p.x>x)||(m.x>=r&&p.x<r))){
          dy=(m.y+p.y<y+v?y-9:v+9)-m.y
          dx=m.x<=x?x-m.x:r-m.x
        }
      }
      let angle=Math.atan2(dy,dx),speed=m.speed*(m.slow>0?.45:1)*(this.rumor===0?1.06:1)
      if(m.kind===1||(m.kind===4&&this.stage===2)){
        if(m.cool<=0){m.cool=4.8;m.angle=angle}
        if(m.cool>4)speed=0
        else if(m.cool>3.36){angle=m.angle;speed*=m.kind===4?(m.elite?5:4):3.4}
      }
      if(m.kind===4&&this.stage!==2&&m.cool<=0&&d<150&&(m.elite||!this.strikes.some(s=>s.local))){
        if(this.stage===0)this.#burst('halo',m.x,m.y,m.elite?112:74,1.45,.18,true)
        else for(let j=0;j<(m.elite?4:2);j++){
          this.#burst('seal',m.x+j*65*Math.cos(angle),m.y+j*65*Math.sin(angle),36,1.25+j*.42,.18,true)
        }
        m.cool=m.elite?4.5:7
      }
      if(m.kind===2){
        angle+=Math.sin(m.age*4)*.6
        if(d<265&&m.cool<=0){
          this.#burst('seal',p.x,p.y,41,1.4)
          m.cool=6
        }
      }
      let x=Math.cos(angle)*speed*dt,y=Math.sin(angle)*speed*dt
      const key=Math.floor(m.x/42)+Math.floor(m.y/42)*40
      const bucket=cells.get(key)??this.#pool.pop()??[]
      for(const other of bucket){
        const distance=dist(m,other)||1
        if(distance<28){x+=(m.x-other.x)/distance*.85;y+=(m.y-other.y)/distance*.85}
      }
      bucket.push(m);cells.set(key,bucket)
      m.gait=(m.gait??m.id*2.4)+Math.min(.78,Math.hypot(x,y)*.21)
      this.#move(m,x,y)
      if(dist(p,m)<m.r+10){
        const source=m.fort!==undefined?fortNames[m.fort]:spirits[m.kind===4?12+this.stage:4*this.stage+m.kind]
        this.#hit(m.boss?16:m.elite?12:[5,8,8][this.stage]-(this.hp<=35?2:0),source,Math.atan2(m.y-p.y,m.x-p.x))
      }
    }
  }
  #damage(m:Enemy,n:number,p:Point,k:number,weapon:number){
    if(m.hp<=0)return
    const crit=this.levels[17]&&this.rng()<.05*this.levels[17]
    if(crit)this.events.push('critical')
    const dmg=Math.round(n*(this.rumor===1?1.18:1))*this.growth.attack*(crit?2:1)*(1+this.surge/100)*
      (m.elite||m.boss?1+.04*this.practice[1]:1)
    this.lastAttack={weapon,amount:dmg,crit:!!crit,at:this.t}
    // Merge rapid hits on the same enemy. Never attach these numbers to the doll.
    const prior=this.hits.find(f=>f.id===m.id&&this.t-f.at<.14)
    if(prior){prior.amount+=dmg;prior.crit ||= !!crit}
    else{
      if(this.hits.length>=22)this.hits.shift()
      this.hits.push({...point(m),at:this.t,id:m.id,amount:dmg,crit:!!crit})
    }
    this.#lastStrike=this.t
    m.hp-=dmg;m.flash=.13
    if(m.hp<=0){
      this.kills++
      if(this.scraps.length>=24)this.scraps.shift()
      this.scraps.push({m,at:this.t})
      if(this.hp>0&&this.#regen>0&&this.kills%5===0)this.#restore(2)
      // Front-load five coins for early orders without inflating long runs.
      if(this.kills<=60?this.kills%6===0:this.kills%12===0)this.earn(1,true)
      if(m.boss){this.bossDown=true;this.strikes=[];this.earn(60);this.say('首領已擊退');this.events.push('clear')}
      if(m.elite||m.boss)this.drops.push({...point(m),item:-2,value:1,pull:false})
      const value=m.elite?12:1
      const same=this.drops.find(d=>d.item===-1&&dist(d,m)<18)
      if(same)same.value+=value
      else this.drops.push({...point(m),item:-1,value,pull:false})
      this.events.push('kill')
    }else{
      if(!m.boss){
        const push=k*(m.elite?.45:1)/(dist(m,p)||1)
        this.#move(m,(m.x-p.x)*push,(m.y-p.y)*push)
      }
      this.events.push('hit')
    }
  }
  #shot(kind:number,p:Point,dir:number,r:number,dmg:number,life:number,pierce=999){
    const shot:Shot={...point(p),age:0,hit:new Map(),kind,dir,r:r*(1+.08*this.levels[9]),dmg,life,pierce}
    this.shots.push(shot)
    return shot
  }
  // A ready weapon pulses before its next cast without delaying the simulation.
  get charging(){
    return this.enemies.length>0&&weaponIds.some(i=>i!==4&&this.levels[i]&&this.#cool[i]>0&&this.#cool[i]<=.16)
  }
  #cast(){
    const p=this.pos
    const rate=(1-.05*this.levels[6]-(this.hero?0:.08))*(this.#haste>0?.7:1)
    for(const i of weaponIds){
      const lv=this.levels[i]
      if(!lv)continue
      const evo=this.deck.evolved.has(i),multi=lv>=3,power=1+.2*(lv-1)
      // Each bird collides only at its current point on the outer orbit.
      if(i===4){
        for(let j=0;j<this.birdCount;j++){
          const bird=this.bird(j)
          for(const m of this.enemies){
            if(m.hp<=0||dist(m,bird)>22*(1+.08*this.levels[9])+m.r||this.t-(m.birdHit??-1)<.4)continue
            m.birdHit=this.t
            this.#damage(m,15*power,bird,4,i)
          }
        }
        continue
      }
      if((this.#cool[i]-=dt)>0)continue
      const targets=this.enemies
      let near:Enemy|undefined,best=Infinity
      for(const m of targets){
        const d=(m.x-p.x)**2+(m.y-p.y)**2
        if(m.hp>0&&d<best){near=m;best=d}
      }
      if(!near)continue
      const dir=Math.atan2(near.y-p.y,near.x-p.x)
      const cd=(i===15?1.2:i===16?2.6:[.82,.52,2.2,2.9,0,3.4][i])*rate
      if(i===3&&dist(near,p)>(multi?109:87)*(1+.08*this.levels[9])+near.r)continue
      this.#cool[i]=cd
      if(this.t-this.castAt>.35&&(i!==1||dist(near,p)<=this.fireRadius+near.r)){
        this.castAt=this.t
        this.castSide=near.x<p.x?-1:1
      }
      if(i===15){
        for(let j=0;j<(evo?2:1);j++)this.#shot(i,p,dir,18,16*power,1.3,multi?6:3).sacred=!!j
      }else if(i===16){
        const radius=multi?98:74
        this.#shot(i,near,0,radius,24*power,.48)
        if(evo)this.#shot(i,near,0,radius*1.35,18*power,.48).age=-.52
      }else if(i===0){
        // A single paper tag follows one bearing. Upgrades add pierce, not another tag.
        this.#shot(i,p,dir,12,18*power,evo?1.5:.75,evo?9:lv===6?6:multi?4:2)
      }else if(i===1){
        for(const m of targets){
          if(dist(m,p)>this.fireRadius+m.r)continue
          this.#damage(m,(evo?13:9)*power,p,4,i)
          if(evo)m.slow=.3
        }
      }else if(i===2){
        // One landing per pair. Lock the bearing on cast, even if the player moves.
        for(let j=0;j<(multi?2:1);j++){
          const d=dist(near,p)
          const range=j ? d+(d>155?-74:74) : d
          const sacred=evo||this.#missedToss||this.rng()<.5
          this.#missedToss=!sacred
          this.tosses.push({from:point(p),dir,x:p.x+range*Math.cos(dir),y:p.y+range*Math.sin(dir),
            age:0,life:(21+3*j)/fps,power,sacred})
        }
      }else if(i===3){
        this.#shot(i,p,0,multi?109:87,20*power,.58)
        if(evo)this.#shot(i,p,0,165,12*power,.6)
      }else if(i===5){
        const radius=multi?92:72
        this.#shot(i,near,0,radius,7*power,2.55)
        const far=evo?targets.find(m=>m.hp>0&&dist(m,near)>radius*1.5):undefined
        if(evo)this.#shot(i,far||p,0,radius,7*power,2.55)
      }
    }
  }
  #projectiles(){
    this.tosses=this.tosses.filter(pair=>{
      pair.age+=dt
      if(pair.age+1e-6<pair.life)return true
      const {sacred,power}=pair
      this.#shot(2,pair,pair.dir,sacred?84:43,(sacred?29:16)*power,.36).sacred=sacred
      return false
    })
    for(const s of this.shots){
      const i=s.kind
      s.age+=dt
      if(s.age<0)continue
      if(i===15){
        const side=(s.sacred?-1:1)*21*(Math.sin(s.age*10)-Math.sin((s.age-dt)*10))
        s.x+=330*dt*Math.cos(s.dir)-side*Math.sin(s.dir)
        s.y+=330*dt*Math.sin(s.dir)+side*Math.cos(s.dir)
      }
      if(i===0){
        const back=s.age>s.life/2&&s.life===1.5
        if(back)s.dir=Math.atan2(this.pos.y-s.y,this.pos.x-s.x)
        if(back&&dist(s,this.pos)<13){s.life=0;continue}
        const step=(back?535:400)*dt
        s.x+=step*Math.cos(s.dir);s.y+=step*Math.sin(s.dir)
      }
      if(i===2&&s.age>dt)continue
      for(const m of this.enemies){
        if(m.hp<=0||dist(m,s)>(i===3?saltReach(s.r,s.age,s.life):s.r*(i===16?Math.min(1,s.age/.36):1))+m.r)continue
        const last=s.hit.get(m.id)
        if(last!==undefined&&s.age-last<(i===0&&s.life===1.5?.5:i===1||i===5?.5:2)-.001)continue
        s.hit.set(m.id,s.age)
        this.#damage(m,s.dmg,i===0?this.pos:s,i===3?42:i===16?19:i===5?0:4,i)
        if(i===3)m.slow=1.5
        if(--s.pierce===0){s.life=0;break}
      }
    }
    this.shots=this.shots.filter(s=>s.age<s.life)
  }
  #collectSeed(d:Drop){
    this.collectedSeeds.push(point(d))
    this.xp=Math.round((this.xp+d.value*(1+.1*this.levels[10]+this.growth.experience))*100)/100
    this.events.push('gem')
  }
  #pickup(){
    if(this.ticket&&this.t>=20&&dist(this.pos,this.ticket)<38){
      this.ticket=undefined;this.recovered=true
      this.say('找到回程票・收隊後交給船伕')
      this.events.push('chest')
    }
    this.drops=this.drops.filter(d=>{
      const range=dist(d,this.pos)
      if(d.item===-1){
        if(range<this.pickupRadius)d.pull=true
        if(d.pull&&range>16){
          const k=Math.min(1,dt*570/range)
          d.x+=(this.pos.x-d.x)*k;d.y+=(this.pos.y-d.y)*k
        }
        if(range>16)return true
        this.#collectSeed(d)
      }else if(range>36)return true
      else if(d.item===-2)this.#box++
      else{
        if(d.item!==0)this.say(foodText[d.item])
        if(d.item===0)this.#heal(26)
        if(d.item===1){this.#haste=10;this.benefit={text:'↑ 加速施術',at:this.t}}
        if(d.item===2){this.shield=true;this.benefit={text:'＋ 護盾',at:this.t}}
        if(d.item===3){this.#regen=15;this.benefit={text:'↑ 擊破回血',at:this.t}}
        if(d.item===4)this.#magnet()
        if(d.item===5){this.inv=1.5;for(const m of this.enemies)if(!m.boss&&dist(m,this.pos)<160){const k=90/(dist(m,this.pos)||1);this.#move(m,k*(m.x-this.pos.x),k*(m.y-this.pos.y))}}
      }
      return false
    })
  }
  step(ix:number,iy:number){
    if(this.decision||this.end)return
    this.events.length=0
    this.collectedSeeds.length=0
    this.tick++
    while(this.hits.length&&this.t-this.hits[0].at>=.49)this.hits.shift()
    while(this.scraps.length&&this.t-this.scraps[0].at>.31)this.scraps.shift()
    if(this.levels[18]&&++this.#shieldTime>=(105-15*this.levels[18])*fps){
      this.shield=true;this.#shieldTime=0
    }
    const regen=this.growth.recovery
    if(regen&&Math.floor(this.tick*regen/(60*fps))>Math.floor((this.tick-1)*regen/(60*fps)))this.#restore(1)
    this.inv-=dt;this.#regen-=dt;this.#haste-=dt;this.messageTime-=dt
    this.effects=this.effects.filter(f=>(f.age+=dt)<.4)
    this.#walk(ix,iy)
    if(this.tick%fps===0)this.#special()
    this.#hazards()
    this.#monsters()
    if(this.hp<=0){
      if(!this.revive){this.end='lost';return}
      this.revive=false
      this.revived=true
      this.revivedAt=this.t
      this.inv=3
      this.#heal(Math.ceil(this.maxHP/2))
      this.say('復活')
    }
    this.#cast()
    this.#projectiles()
    this.enemies=this.enemies.filter(e=>e.hp>0)
    const cue=warning(this)
    if(cue&&cue!==this.#warning)this.events.push('warning')
    this.#warning=cue
    this.#pickup()
    if(this.t>=this.duration){
      this.end='win'
      this.earn(this.mode==='supply'?65:this.mode==='marathon'?220:(40+this.stage*30)*(this.mode==='hard'?2:1))
      return
    }
    this.#offer()
  }
}
