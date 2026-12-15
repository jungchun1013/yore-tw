import {art} from './scenery'
import {timberPrint} from './ink'
import {decodeSheet} from './paper'
import {servingWidth,servingHeight} from './dollMotion'
import {diningSets,cooks,tilePitch} from './maps'
import {assignTables,cookTime,meals,type KitchenState,type Order,type Table} from '../patrol/market'
import {newDishes} from '../patrol/dishes'

const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
export const seatSelector='#objects .seat,#objects button[aria-label=長椅],#objects button[aria-label=石凳],#objects button[aria-label=包管竹椅]'
export function nearTable(seat:HTMLElement,table:HTMLElement){
  if(seat.dataset.row!==table.dataset.row)return false
  const dx=Math.abs(Number(seat.dataset.x)-Number(table.dataset.x))
  const reach=seat.classList.contains('longSeat')?5:seat.classList.contains('stool')?3:4
  return dx<=(reach+.5)*tilePitch
}

export function diningRoom(stage:HTMLElement,kitchen:KitchenState,focus:(x:number,ready:boolean)=>void,
  tables:()=>Table[],scale:()=>number,changed:()=>void){
  const stations=cooks.map(id=>stage.querySelector<HTMLElement>('[data-visit="'+id+'"]')!)
  for(const el of stations)el.classList.add('kitchen')
  const progress=document.createElement('progress')
  progress.max=cookTime
  progress.setAttribute('aria-label','烹調進度')
  const sources=new Map<string,Promise<string>>()
  const shop=(o:Order)=>diningSets[meals[o.dish].station].shop
  const tableFor=(index:number)=>stage.querySelector<HTMLElement>('[data-table="'+index+'"]:not([hidden])')
  let timer=0,following=false
  function serve(o:Order){
    const item=meals[o.dish],table=tableFor(o.table),x=o.tableX
    if(!table||x===undefined||table.querySelector('.supperDish:not(.eating)'))return
    const food=new Image()
    food.className='supperDish'
    food.draggable=false
    food.dataset.ticket=String(o.readyAt)
    food.src=newDishes[item.art]??art(item.art)
    food.alt=item.name
    table.append(food)
    if(following)focus(x,true)
    if(!reduced()&&following){
      const dx=(shop(o)-x)*scale()*(table.classList.contains('reversed')?-1:1)
      const dy=stations[item.station].getBoundingClientRect().bottom-table.getBoundingClientRect().bottom
      food.animate([{transform:'translate('+dx+'px,'+dy+'px) scale(.56)'},{transform:'translate('+dx*.42+'px,'+(dy-62)+'px)'},{transform:'none'}],
        {duration:650,easing:'ease-in-out'})
    }
  }
  function tick(){
    const now=Date.now()
    for(const o of kitchen.orders)if(o.readyAt<=now)serve(o)
    const active=kitchen.orders.find(o=>o.readyAt>now)
    const station=active?meals[active.dish].station:-1
    stations.forEach((el,i)=>el.classList.toggle('cooking',i===station))
    if(!active){progress.remove();following=false;return}
    if(progress.parentElement!==stations[station])stations[station].append(progress)
    progress.value=cookTime-(active.readyAt-now)
    timer=window.setTimeout(tick,Math.min(active.readyAt-now,60))
  }
  function render(follow=false){
    clearTimeout(timer)
    following=false
    if(stage.parentElement?.dataset.scene==='market'&&assignTables(kitchen.orders,tables()))changed()
    for(const food of stage.querySelectorAll<HTMLElement>('.supperDish:not(.eating)')){
      if(!kitchen.orders.some(o=>o.table===Number(food.parentElement?.dataset.table)&&String(o.readyAt)===food.dataset.ticket))food.remove()
    }
    tick()
    following=follow
    if(follow){
      const active=kitchen.orders.find(o=>o.readyAt>Date.now())
      if(active)focus(shop(active),false)
      else if(kitchen.orders[0]?.tableX!==undefined)focus(kitchen.orders[0].tableX,true)
    }
  }
  function layout(){
    stage.style.setProperty('--dish-width',servingWidth*scale()+'px')
    stage.style.setProperty('--dish-height',servingHeight*scale()+'px')
    for(const img of stage.querySelectorAll<HTMLImageElement>(':is(.seat,.diningTable,.fixedTable)>img:first-child:not([data-wood])')){
      img.dataset.wood=''
      const url=img.src
      if(!sources.has(url))sources.set(url,decodeSheet(img).then(()=>timberPrint(img).toDataURL()).catch(()=>url))
      void sources.get(url)!.then(src=>{if(src!==url)img.src=src})
    }
    render()
  }
  function eaten(index:number,effect:string,side:number,held:boolean){
    const table=tableFor(index)!
    const food=table.querySelector<HTMLImageElement>('.supperDish:not(.eating)')!
    const note=table.querySelector('output')!
    const end=side*104*scale()*(table.classList.contains('reversed')?-1:1)
    food.classList.add('eating')
    const done=()=>{
      food.remove()
      note.textContent=effect
      const direction=table.classList.contains('reversed')?-1:1
      const shift=side*108*scale()
      const b=table.getBoundingClientRect()
      const center=b.left+b.width/2
      const margin=note.offsetWidth/2+6
      note.style.left='calc(50% + '+direction*Math.max(margin-center,Math.min(innerWidth-margin-center,shift))+'px)'
      note.animate([{opacity:1},{opacity:1,offset:.72},{opacity:0}],{duration:2100,fill:'forwards'})
      render()
    }
    if(held||reduced())return done()
    const anim=food.animate([{transform:'none'},{transform:'translate('+end*.6+'px,-40px)'},{transform:'translate('+end+'px,-24px) scale(.15)',opacity:0}],{duration:480})
    anim.onfinish=done
  }
  return {render,eaten,layout}
}
