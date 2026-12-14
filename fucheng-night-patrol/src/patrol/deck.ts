import {effects,evolutions,evoEffects,names} from './rules'

// Item indices in the art sheet: weapons 0–5, their matching keepsakes 6–11.
export class Deck {
  levels:number[]=Array(12).fill(0)
  evolved=new Set<number>()
  choices:number[]=[]
  rerolls=2
  missed=0
  constructor(hero:number,readonly rng:()=>number){this.levels[hero]=1}
  owned(start:number){return this.levels.slice(start,start+6).flatMap((l,i)=>l?[i+start]:[])}
  ready(){return this.owned(0).filter(i=>this.levels[i]===6 && this.levels[i+6] && !this.evolved.has(i))}
  label(i:number){return this.evolved.has(i)?evolutions[i]:names[i]}
  benefit(i:number){
    if(i>=6||!this.levels[i])return effects[i]
    const l=this.levels[i]+1
    return (l===3?['穿透增加至四隻','火圈擴大','同向拋出兩對，共四枚','結晶半徑增加 22','增加一隻藍鵲','花磚範圍擴大'][i]+'。':'')+
      '基礎傷害增加 20%。'+(l===6?'配'+names[i+6]+'可進化。':'')
  }
  preview(i:number){return evoEffects[i]}
  draw(replace=false){
    const pool:{id:number,w:number}[]=[]
    const weapons=this.owned(0),passives=this.owned(6)
    for(let i=0;i<12;i++){
      const level=this.levels[i],weapon=i<6
      if(level>=(weapon?6:3)||(!level&&(weapon?weapons:passives).length>=3))continue
      const pair=!weapon&&weapons.includes(i-6)
      pool.push({id:i,w:weapon?(level?2.8:1.4):(pair&&!level?2:.8)})
    }
    const offers:number[]=[]
    const take=(i:number)=>offers.push(pool.splice(i,1)[0].id)
    const missing=pool.findIndex(p=>p.id>=6&&!this.levels[p.id]&&weapons.includes(p.id-6))
    if(missing!==-1&&this.missed>=3)take(missing)
    const wi=pool.findIndex(p=>p.id<6&&this.levels[p.id])
    if(wi!==-1&&(!this.owned(6).length||this.rng()<.6))take(wi)
    while(offers.length<3&&pool.length){
      let n=this.rng()*pool.reduce((sum,p)=>sum+p.w,0)
      take(pool.findIndex(p=>(n-=p.w)<=0))
    }
    for(const id of [12,13,14])if(offers.length<3)offers.push(id)
    // Keep the first hand representative of both categories.
    if(this.levels.reduce((sum,n)=>sum+n,0)===1&&offers.every(i=>i<6)){
      const passive=pool.find(p=>p.id>=6)
      if(passive)offers[2]=passive.id
    }
    if(replace&&pool.length&&offers.every(id=>this.choices.includes(id))){
      const other=pool.find(p=>!this.choices.includes(p.id))
      if(other){
        const slot=offers.findIndex((id,i)=>i>0&&(id<6)===(other.id<6))
        offers[slot<0?2:slot]=other.id
      }
    }
    if(!replace)this.missed=offers.some(id=>id>=6&&id<12&&!this.levels[id]&&weapons.includes(id-6))?0:this.missed+1
    this.choices=offers
  }
}
