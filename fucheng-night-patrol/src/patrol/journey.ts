import type {Doll} from '../theatre/maps'
import type {Mode} from './outings'
import {keys,type Ranks} from './affinity'

export const stages=['hayashi','ports','anping'] as const
type Stage=typeof stages[number]
export type ChapterMode=Extract<Mode,'story'|'hard'>
export type Progress={
  cleared:string[], hard:string[], best:number[], nightBest:number[]
}
export type PlayHistory=Partial<Record<Doll,string[]>>
export const stampTotal=stages.length*2

// Old saves used one best time for both versions. Night attempts required
// a day clear, so the combined record is also the best daytime record.
export function readProgress(saved:Partial<Progress>):Progress{
  const times=(values?:number[])=>stages.map((_,i)=>{
    const t=values?.[i]
    return typeof t==='number'&&Number.isFinite(t)&&t>0?Math.floor(t):0
  })
  const stamps=(ids?:string[])=>stages.filter(id=>Array.isArray(ids)&&ids.includes(id))
  return {cleared:stamps(saved.cleared),hard:stamps(saved.hard),
    best:times(saved.best),nightBest:times(saved.nightBest)}
}

export function unlocked(p:Progress,i:number,mode:ChapterMode){
  if(!stages[i])return false
  return mode==='hard'?p.cleared.includes(stages[i]):i===0||p.cleared.includes(stages[i-1])
}
export const marks=(p:Progress,mode:ChapterMode)=>mode==='hard'?p.hard:p.cleared
export const stampCount=(p:Progress)=>p.cleared.length+p.hard.length
export const bestTimes=(p:Progress,mode:ChapterMode)=>mode==='hard'?p.nightBest:p.best
export function finishChapter(p:Progress,i:number,mode:ChapterMode,seconds:number,won:boolean){
  if(!unlocked(p,i,mode))return false
  const best=bestTimes(p,mode),done=marks(p,mode)
  best[i]=Math.max(best[i],Math.floor(seconds))
  if(!won||done.includes(stages[i]))return false
  done.push(stages[i])
  return true
}

export const mealsTaken=(ranks:Ranks)=>keys.reduce((n,key)=>n+ranks[key],0)
export function firstPlay(played:PlayHistory,id:Doll,key:string){
  const items=played[id] ??= []
  if(items.includes(key))return false
  items.push(key)
  return true
}

// Story conditions are derived from saved accomplishments, even on a replay
// or after a reload. A later scene can combine several without replaying rewards.
export type StoryCondition=
  | {clear:Stage,mode:ChapterMode}
  | {doll:Doll,bond:number}
  | {doll:Doll,played:string}
  | {doll:Doll,meal:keyof Ranks}
type History=Progress & {affinity:Partial<Record<Doll,Ranks>>,played:PlayHistory}
export function bondOf(h:History,id:Doll){
  const ranks=h.affinity[id]
  return (ranks?mealsTaken(ranks):0)+(h.played[id]?.length??0)
}
export function reached(h:History,c:StoryCondition){
  if('clear' in c)return marks(h,c.mode).includes(c.clear)
  if('bond' in c)return bondOf(h,c.doll)>=c.bond
  if('played' in c)return !!h.played[c.doll]?.includes(c.played)
  return !!h.affinity[c.doll]?.[c.meal]
}
