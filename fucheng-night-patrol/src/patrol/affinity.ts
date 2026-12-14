export const traits = {
  attack: ['攻擊', 1, '%'],
  defense: ['防禦', 1, '%'],
  luck: ['幸運', 1, '%'],
  reach: ['拾取範圍', 3, ''],
  speed: ['移速', 1, '%'],
  recovery: ['回血速度', 1, '／分'],
  income: ['收益', 2, '%'],
  experience: ['經驗', 2, '%'],
  health: ['血量', 2, ''],
} as const
export type Trait = keyof typeof traits
export type Ranks = Record<Trait,number>
export const keys = Object.keys(traits) as Trait[]
export const cap = 5
export const total = cap * keys.length
export function readRanks(saved?:Partial<Ranks>):Ranks {
  const result={} as Ranks
  for(const key of keys){
    const n=saved?.[key]??0
    result[key]=Number.isInteger(n)?Math.max(0,Math.min(cap,n)):0
  }
  return result
}
export function gain(ranks:Ranks,key:Trait){
  if(ranks[key]>=cap)return false
  ranks[key]++
  return true
}
export function bonus(key:Trait,rank:number){
  return '＋'+(traits[key][1]*rank)+traits[key][2]
}
export function benefits(ranks:Ranks){
  const amount=(k:Trait)=>ranks[k]*traits[k][1]
  return {
    attack:1+amount('attack')/100,
    damageTaken:1-amount('defense')/100,
    extraCoin:amount('luck')/100,
    income:amount('income'),
    experience:amount('experience')/100,
    reach:amount('reach'),
    speed:amount('speed')/100,
    recovery:amount('recovery'),
    maxHP:100+amount('health')
  }
}
