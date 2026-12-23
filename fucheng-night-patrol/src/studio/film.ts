// Scripted takes for the practice build. The director only sets the cast, starting
// clocks and player inputs. The patrol resolves movement, hits and cooldowns.
import { Patrol, fps } from './run'
import { locations, spirits, fortNames, bosses, weaponIds, names, effects } from './rules'
import { tours } from './outings'
import { BOSS_AT } from '../data/stages'

export const maps=[...locations,...tours.slice(1).map(t=>t[0])]
export type Clip={group:number,map:number,title:string,detail:string,tip:string,length:number,kind?:number,weapon?:number,elite?:boolean}
const fields=[
 ['電梯連爆','門縫先亮起，爆炸沿粉筆箭頭往下推進。每次只有一格會炸開。','往左或右跨出線外，等火光通過再回到原位。',4],
 ['九碑湧泉','小滿先擊中紙妖，池邊的贔屭才會回擊。三道水柱依序冒出。','往下走出圓圈，避開兩旁的水柱。',5],
 ['沙洲湧浪','粉筆箭頭標出浪頭來向。浪掃過淺水區，下方沙洲仍然安全。','越過下方橫線，等浪頭通過。',10],
 ['放學鐘','五分車沿著操場橫向駛過。車頭抵達前，軌道內仍能通行。','往上或下離開車道。',5],
 ['散場曲','內圈先響，外圈再響。兩條同心線之間才是每一波的範圍。','小滿先走入第一圈，往圓心退一步就能避開兩波。',4],
 ['樹下聽雨','五顆果實錯開落下。影子逐漸變深，果實碰地時才會命中。','從兩個落點之間穿出去。',4.5],
 ['迎海風','海浪從岸邊掃過公園，粉筆線下方的沙洲不受波及。','先往下走，再等浪頭越過角色。',9.5],
 ['五盞燈','五枚燈印依序落地。每一圈都有自己的落下時間。','走出第一圈，停在其他落印之間。',4.5],
 ['開山祭','兩班五分車相隔一段時間，分兩條車道橫越廣場。','往下閃，避開上方緊接著來的第二班車。',5.5]
] as const
export const scenes:Clip[]=fields.map(([title,detail,tip,duration],map)=>({group:0,map,title,detail,tip,length:Math.round(duration*fps)}))
const moves=[
 ['直追','靠近前，身前會出現短粉筆線。碰到角色才算命中。','向側邊持續移動，拉開距離。'],
 ['突進','短暫停下，沿平行線和箭頭衝出。起跑後維持原方向。','往箭頭的側面走，讓牠衝過頭。'],
 ['落印','邊走邊鎖定腳邊的位置。紅印蓋下去的瞬間才會命中。','粉筆圈定下來後就能離開。'],
 ['震波','懷錶仔帶著雙圈移動，發動時只打中兩條線之間。','留意移動中的外圈，往右退開。']
]
export const enemies:Clip[]=[]
for(let map=0;map<3;map++){
  for(const kind of [0,1,2,4]){
    const title=map===1?fortNames[kind===4?3:kind]:spirits[kind===4?12+map:4*map+kind]
    const move=moves[kind===4?(map===0?3:1):kind]
    enemies.push({group:1,map,kind,title,detail:move[1],tip:move[2],length:kind===0?106:kind===2?98:83})
  }
  if(map===1)enemies.push({group:1,map,kind:4,elite:true,title:fortNames[4],detail:'守衛懸空蓄力，沿箭頭快速衝出，突進距離比指南針仔更長。',tip:moves[1][2],length:88})
  enemies.push({group:1,map,kind:3,title:bosses[map],detail:[
    '掌櫃半血後，兩扇電梯門先後亮起，各自引發一列連爆。',
    '關主登場時，擊中牠也會引來池邊贔屭的三道湧泉。',
    '低血量時，浪頭與環形震波同時出現。圓心和沙洲可以分別避開兩招。'
  ][map],tip:map===0?'橫向離開第一列，停在兩列之間。':map===1?scenes[1].tip:'退到沙洲靠近水線的一側，留在震波內圈。',length:[145,139,255][map]})
}
export const weapons:Clip[]=weaponIds.map(weapon=>({group:2,map:1,weapon,title:names[weapon],detail:effects[weapon],tip:'',length:fps*8}))
export const groups=[scenes,enemies,weapons]

type Actor=Patrol['enemies'][number]
export class Take {
  frame=0
  r:Patrol
  actor?:Actor
  constructor(readonly clip:Clip,readonly dodge:boolean,readonly level:number,readonly night:boolean){
    const {map,kind,weapon,elite}=clip
    const site=map>=3?map-2:0,stage=site?2:map
    const r=this.r=new Patrol(stage,0,531,false,undefined,[],-1,site?'supply':night?'hard':'story',site)
    r.rumor=2
    r.levels.fill(0)
    const boss=kind===3
    // Discard the entrance ribbon. Boss attacks begin two seconds after arrival.
    const start=boss?BOSS_AT:weapon!==undefined?16:kind!==undefined?15:site?9:[60,9,348][stage]
    r.tick=start*fps-(boss?1:stage===1&&!site&&kind===undefined&&weapon===undefined?46:19)
    r.step(0,0)
    const sample=r.enemies[0]
    if(weapon!==undefined){
      r.levels[weapon]=Math.min(level,6)
      if(level===7)r.deck.evolved.add(weapon)
      r.enemies.forEach((m,i)=>{
        const a=i*Math.PI/5,d=116+23*(i%4)
        m.x=r.pos.x+Math.cos(a)*d
        m.y=r.pos.y+Math.sin(a)*d*.73
        m.hp=m.max=175
      })
      return
    }
    r.enemies=[]
    if(boss){
      const m=this.actor=sample
      m.x=map===1?845:978;m.y=210;m.hp=m.max*.4
      r.enemies=[m]
      for(let i=0;i<57;i++){r.step(0,0);r.enemies=[m]}
      if(map===1)r.levels[0]=1
    }else if(kind!==undefined){
      const watch=map===0&&kind===4
      const speed=[44,47,50][stage]*[1,.86,1.06,1,.91][kind]
      const distance=watch?151:kind===0?134:kind===2?206:elite?154:kind===4?116:92
      const m=this.actor={...sample,kind,elite:!!elite,r:elite?24:14,speed,cool:.55,
        x:r.pos.x-distance,y:r.pos.y,fort:stage===1?(elite?4:kind===4?3:kind):undefined}
      r.enemies=[m]
    }else if(map===1){
      // An actual projectile hit initiates the counterattack.
      this.actor={...sample,kind:0,x:686,y:417,hp:8,max:8,fort:0}
      r.enemies=[this.actor];r.levels[0]=1
    }
  }
  advance(){
    const {r,clip:{kind,map,weapon}}=this
    const n=++this.frame
    let x=0,y=0
    if(weapon!==undefined){
      if(n%120<45)x=n%240<120?1:-1
      if(n%120>=50&&n%120<72)y=n%240<120?-1:1
    }else if(kind!==undefined&&kind!==3){
      if(this.dodge&&n>=30&&n<68){
        if(kind===4&&map===0)x=1
        else y=-1
      }
    }else{
      if(map===4&&n>=19&&n<33)x=1
      if(this.dodge){
        const from=kind===3?[41,51,87][map]:[57,65,105,68,42,40,100,40,68][map]
        if(n>=from&&n<from+(kind===3&&map===2?18:map===2||map===6?26:map===4?14:map===5||map===7?12:19)){
          if(map===0||map===4)x=-1
          else y=map===3?-1:1
        }
        if(kind===3&&map===2&&n>=139&&n<185)x=-1
        if(map===0&&kind!==3&&n>=98&&n<117)x=1
      }
    }
    r.step(x,y)
    if(weapon===undefined){
      r.enemies=r.enemies.filter(m=>m===this.actor)
      if(map===1&&r.lastAttack)r.levels[0]=0
    }else r.strikes=[] // isolate weapon effects from the courtyard counterattack
    r.xp=0
  }
}
