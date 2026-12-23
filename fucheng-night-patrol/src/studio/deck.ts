import {weaponIds,passiveIds,isWeapon,supply,mate,effects,evolutions,evoEffects,names} from './rules'


export class Deck {
  levels:number[]=Array(names.length).fill(0)
  evolved=new Set<number>()
  choices:number[]=[]
  rerolls=2
  missed=0
  constructor(hero:number,readonly rng:()=>number){this.levels[hero]=1}
  owned(start:number){return (start?passiveIds:weaponIds).filter(i=>this.levels[i])}
  ready(){return this.owned(0).filter(i=>this.levels[i]===6 && this.levels[mate(i)] && !this.evolved.has(i))}
  label(i:number){return this.evolved.has(i)?evolutions[weaponIds.indexOf(i)]:names[i]}
  benefit(i:number){
    if(i===18)return '每 '+(90-this.levels[i]*15)+' 秒補盾。護盾不疊加。'
    if(!isWeapon(i)||!this.levels[i])return effects[i]
    const l=this.levels[i]+1
    const perk=l===3?['','鬼火增至三團','同時拋出兩對','結晶半徑增加','第二隻藍鵲加入','窗花停留更久','穿透增加至六隻','迴響範圍增加','突刺時間延長'][weaponIds.indexOf(i)]:''
    return (perk?perk+'。':'')+'提升傷害。'+(l===6?'配'+names[mate(i)]+'可進化。':'')
  }
  preview(i:number){return evoEffects[weaponIds.indexOf(i)]}
  draw(replace=false){
    const pool:{id:number,w:number}[]=[]
    const weapons=this.owned(0),passives=this.owned(6)
    for(const i of [...weaponIds,...passiveIds]){
      const level=this.levels[i],weapon=isWeapon(i)
      if(level>=(weapon?6:3)||(!level&&(weapon?weapons:passives).length>=3))continue
      const pair=!weapon&&weapons.some(w=>mate(w)===i)
      pool.push({id:i,w:weapon?(level?2.8:1.4):(pair&&!level?2:.8)})
    }
    const offers:number[]=[]
    const take=(i:number)=>offers.push(pool.splice(i,1)[0].id)
    const missing=pool.findIndex(p=>!isWeapon(p.id)&&!this.levels[p.id]&&weapons.some(w=>mate(w)===p.id))
    if(missing!==-1&&this.missed>=3)take(missing)
    const wi=pool.findIndex(p=>isWeapon(p.id)&&this.levels[p.id])
    if(wi!==-1&&(!this.owned(6).length||this.rng()<.6))take(wi)
    while(offers.length<3&&pool.length){
      let n=this.rng()*pool.reduce((sum,p)=>sum+p.w,0)
      take(pool.findIndex(p=>(n-=p.w)<=0))
    }
    for(const id of [12,13,14])if(offers.length<3)offers.push(id)
    // Keep the first hand representative of both categories.
    if(this.levels.reduce((sum,n)=>sum+n,0)===1&&offers.every(isWeapon)){
      const passive=pool.find(p=>!isWeapon(p.id))
      if(passive)offers[2]=passive.id
    }
    if(replace&&pool.length&&offers.every(id=>this.choices.includes(id))){
      const other=pool.find(p=>!this.choices.includes(p.id))
      if(other){
        const slot=offers.findIndex((id,i)=>i>0&&isWeapon(id)===isWeapon(other.id))
        offers[slot<0?2:slot]=other.id
      }
    }
    if(!replace)this.missed=offers.some(id=>!isWeapon(id)&&!supply(id)&&!this.levels[id]&&weapons.some(w=>mate(w)===id))?0:this.missed+1
    this.choices=offers
  }
}
