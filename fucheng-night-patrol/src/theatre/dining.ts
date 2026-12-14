import {servingWidth,servingHeight} from './dollMotion'
import {art} from './scenery'
import {benchXs,diningSets} from './maps'
import {cookTime,meals,type KitchenState,type Order} from '../patrol/market'
import {newDishes} from '../patrol/dishes'

const home=diningSets[0].shop
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const tag=(id:string)=>'<img draggable="false" alt="" src="'+art(id)+'">'
export function diningRoom(street:HTMLElement,kitchen:KitchenState,focus:(x:number,ready:boolean)=>void){
  const chef=street.querySelector<HTMLElement>('[data-visit=chef]')!
  chef.innerHTML=tag('chef')+'<progress hidden aria-label="烹調進度" max="'+cookTime+'"></progress>'
  const progress=chef.querySelector('progress')!
  const area=document.createElement('div')
  area.id='dining'
  area.style.setProperty('--dish-width',servingWidth+'px')
  area.style.setProperty('--dish-height',servingHeight+'px')
  area.innerHTML=benchXs.map(x=>'<div class="seat longSeat" style="left:'+x+'px">'+tag('low-bench')+'</div>').join('')+
    diningSets.map(({x},i)=>'<div class="supper" data-table="'+i+'" style="left:'+x+'px">'+tag('dining-table')+
      '<div class="seat stool">'+tag('round-stool')+'</div><div class="seat stool">'+tag('round-stool')+'</div><output></output></div>').join('')
  street.append(area)
  const tables=area.querySelectorAll<HTMLElement>('.supper')
  const shop=(o:Order)=>diningSets[meals[o.dish].station].shop
  let timer=0,following=false
  function serve(o:Order){
    const item=meals[o.dish],table=tables[o.table],x=diningSets[o.table].x
    if(table.querySelector('.supperDish'))return
    const food=new Image()
    food.className='supperDish'
    food.draggable=false
    food.src=newDishes[item.art]??art(item.art)
    food.alt=item.name
    table.append(food)
    if(following)focus(x,true)
    if(!reduced()&&following){
      const dx=shop(o)-x
      food.animate([{transform:'translate('+dx+'px,-104px) scale(.56)'},{transform:'translate('+dx*.42+'px,-172px)'},{transform:'none'}],
        {duration:650,easing:'ease-in-out'})
    }
  }
  function tick(){
    const now=Date.now()
    for(const o of kitchen.orders)if(o.readyAt<=now)serve(o)
    const active=kitchen.orders.find(o=>o.readyAt>now)
    chef.style.left=(active?shop(active):home)-50+'px'
    chef.classList.toggle('cooking',!!active)
    progress.hidden=!active
    if(!active){following=false;return}
    progress.value=cookTime-(active.readyAt-now)
    timer=window.setTimeout(tick,Math.min(active.readyAt-now,60))
  }
  function render(follow=false){
    clearTimeout(timer)
    following=false
    tick()
    following=follow
    if(follow){
      const active=kitchen.orders.find(o=>o.readyAt>Date.now())
      if(active)focus(shop(active),false)
      else if(kitchen.orders.length)focus(diningSets[kitchen.orders[0].table].x,true)
    }
  }
  function eaten(index:number,effect:string,side:number,held:boolean){
    const table=tables[index],food=table.querySelector<HTMLImageElement>('.supperDish')!
    const note=table.querySelector('output')!
    const end=side*104
    food.classList.add('eating')
    const done=()=>{
      food.remove()
      note.textContent=effect
      note.animate([{opacity:1},{opacity:1,offset:.72},{opacity:0}],{duration:2100,fill:'forwards'})
    }
    if(held||reduced())return done()
    const anim=food.animate([{transform:'none'},{transform:'translate('+end*.6+'px,-40px)'},{transform:'translate('+end+'px,-24px) scale(.15)',opacity:0}],{duration:480})
    anim.onfinish=done
  }
  function resize(height:number){area.style.setProperty('--lane',height+'px')}
  return {render,eaten,resize}
}
