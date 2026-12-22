import {diningSets,gates,residents,type District} from '../theatre/maps'
import type {Journal} from './errands'
import {meals,type KitchenState} from './market'
import './firstWalk.css'

type WalkState=KitchenState & {walking:boolean,journal:Journal}
type Stop={title:string,hint:string,action:string,x?:number,table?:boolean}
const kitchen=residents.find(r=>r.id==='zaojun')!.x

// Derive the next stop from real orders and errands, even after a reload or detour.
export function nextStop(scene:District,state:WalkState,now=Date.now()):Stop{
  const job=state.journal.zaojun,order=state.orders[0]
  if(job==='done'||(!order&&job!=='ready'&&state.treated&&(!job||state.coins<3))){
    return {title:'第一次出巡',hint:job==='done'?'試味匙已入冊。選紙偶去林百貨日巡吧！':'出巡能賺香油錢，收隊後回來吃飯。',action:'去夜巡'}
  }
  if(scene==='landmarks'){
    return {title:'逛府城',hint:'滑到孔廟前，點「美食街」路牌。',action:'找路牌',x:gates.landmarks}
  }
  if(job==='ready')return {title:'領謝禮',hint:'再找灶君回報，領試味匙和六枚香油錢。',action:'找灶君',x:kitchen}
  if(order){
    const dish=meals[order.dish]
    if(now<order.readyAt)return {title:'等上菜',hint:dish.name+'正在做。黃條跑完，料理就上桌。',action:'看出餐',x:diningSets[dish.station].shop}
    return {title:'入座',hint:'點紙偶再點'+dish.name+'，吃完增加羈絆，永久加強能力。',action:'找餐桌',x:order.tableX??kitchen,table:true}
  }
  return {title:state.treated?'找灶君':'灶君請客',hint:job||state.treated?'點灶君，選一道菜再按「點餐」。':'找灶君接「試味匙」委託，第一餐免費。',action:'找灶君',x:kitchen}
}

export function firstWalk(app:HTMLElement,state:WalkState,save:()=>void,look:(x:number,table:boolean)=>void){
  const note=document.createElement('aside')
  note.id='firstWalk'
  note.setAttribute('aria-label','新手帶路')
  note.innerHTML='<div role="status"><b></b><span></span></div><button class="locate"></button><button class="dismiss" aria-label="略過街景教學">略過</button>'
  app.append(note)
  const locate=note.querySelector('button')!
  let timer=0
  function refresh(){
    clearTimeout(timer)
    note.hidden=!state.walking
    if(note.hidden)return
    const now=Date.now()
    const stop=nextStop(app.dataset.scene as District,state,now)
    note.querySelector('b')!.textContent=stop.title
    note.querySelector('span')!.textContent=stop.hint
    locate.textContent=stop.action
    locate.onclick=()=>{
      if(stop.x===undefined)document.getElementById('patrol')!.click()
      else look(stop.x,!!stop.table)
    }
    const pending=state.orders[0]
    if(pending&&pending.readyAt>now)timer=window.setTimeout(refresh,pending.readyAt-now+50)
  }
  function enable(on:boolean){
    state.walking=on
    save()
    refresh()
  }
  note.querySelector<HTMLButtonElement>('.dismiss')!.onclick=()=>enable(false)
  refresh()
  return {enable,refresh}
}
