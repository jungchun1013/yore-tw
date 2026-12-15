import {nearTable} from './dining'
import {residents,type Resident,type Positions} from './maps'
import {art} from './scenery'
import {shortMotion,type Action} from './puppet'

type Stop={x:number,y?:number,wait:number,sit?:boolean,meal?:boolean,chat?:[Resident,string,string]}
type View={lane:number,paused:boolean,dolls:Positions,orders:{table:number}[]}
// Durations are active street seconds. Seats and dishes always belong to the
// player first. Visitors carry their own lunch and never touch kitchen state.
export function promenade(stage:HTMLElement,view:()=>View){
  const street=stage.querySelector<HTMLElement>('#street')!
  const lunch=new Image()
  lunch.src=art('milkfish');lunch.alt='';lunch.className='lunch';lunch.hidden=true
  stage.append(lunch)
  const people=new Map(residents.map(r=>[r.id,stage.querySelector<HTMLElement>('[data-visit="'+r.id+'"]')!]))
  function itinerary(id:Resident,x:number):Stop[]{
    const home={x,wait:9}
    switch(id){
      case 'bookseller':return [{x,wait:3},{x:x+186,wait:5},{x:x+280,wait:2},home,
        {x:x-65,wait:4},{x:x+92,wait:3},home]
      case 'fruit-seller':return [{x,wait:4},{x:276,y:.49,wait:2},
        {x:0,wait:8,sit:true},home,
        {x:292,y:.49,wait:5},home]
      case 'mazu':return [{x,wait:2},{x:735,wait:6,chat:['chef','今天煮什麼？','虱目魚湯，剛起鍋。']},
        {x:550,wait:4},{x:465,wait:6},home,{x:713,wait:3},home]
      case 'boatman':return [{x,wait:1.5},{x:0,wait:7,meal:true,sit:true},
        home,{x:2002,wait:7,chat:['yue-lao','還有船要等嗎？','等一個忘了帶傘的人。']},
        {x:1760,wait:4},home]
      default:return []
    }
  }
  const routes=residents.flatMap(({id,x})=>{
    const route=itinerary(id,x)
    if(!route.length)return []
    return [{id,el:people.get(id)!,home:x,route,index:0,x,y:27,wait:0,phase:0,look:1,action:'idle' as Action}]
  })
  let conversation:{id:Resident,other:Resident,lines:string[],time:number,tag:HTMLElement}|undefined
  function silence(){
    conversation?.tag.remove()
    conversation=undefined
  }
  const hover=matchMedia('(hover:hover)')
  let last=0,scene='',suspended=false
  function tick(now:number){
    const v=view(),app=stage.parentElement!
    const district=app.dataset.scene!
    const dt=Math.min(.08,(now-last)/1000)
    last=now
    const paused=shortMotion.matches||!!app.dataset.tools
    if(suspended&&paused&&scene===district)return
    suspended=paused
    const reset=scene!==district||paused
    if(reset){
      scene=district
      silence();lunch.hidden=true
      for(const r of routes){
        r.index=r.phase=r.wait=0;r.action='idle';r.x=r.home;r.y=27
        r.el.style.translate='';r.el.style.zIndex='';r.el.dataset.motion='idle'
      }
      return
    }
    if(v.paused||document.querySelector('#night[open]'))return
    if(conversation){
      const chat=conversation
      const before=chat.time
      chat.time+=dt
      if(chat.time>=4.4||stage.querySelector('.hello:not(.exchange)')||chat.other==='chef'&&people.get('chef')!.classList.contains('cooking'))silence()
      else if(before<2.2&&chat.time>=2.2){
        chat.tag.textContent=chat.lines[1]
        people.get(chat.other)!.append(chat.tag)
      }
    }
    for(const r of routes){
      if(r.el.hidden)continue
      const stop=r.route[r.index]
      let busy=false
      if(stop.sit){
        const table=stage.querySelector<HTMLElement>('[data-table="1"]')
        const seat=stop.meal
          ?table&&Array.from(stage.querySelectorAll<HTMLElement>('.stool')).find(s=>nearTable(s,table)&&Number(s.dataset.x)>Number(table.dataset.x))
          :stage.querySelector<HTMLElement>('.longSeat')
        busy=!seat||!!stop.meal&&v.orders.some(o=>o.table===1)
        if(seat&&!busy){
          const b=seat.getBoundingClientRect(),base=street.getBoundingClientRect()
          const scale=base.width/street.offsetWidth
          stop.x=Number(seat.dataset.x)-(stop.meal?0:b.width*.26/scale)
          stop.y=(b.bottom-base.top)/scale/v.lane
          if(stop.meal&&table&&lunch.parentElement!==table)table.append(lunch)
        }
      }
      const claimed=stop.sit&&Object.values(v.dolls).some(p=>Math.abs(p[0]-stop.x)<78)
      if(busy||claimed){
        r.index++;r.wait=0;r.action='idle'
        if(stop.meal)lunch.hidden=true
        continue
      }
      if((hover.matches&&r.el.matches(':hover')||r.el.dataset.talk)&&r.action!=='eat'){
        if(r.action==='walk')r.action='idle'
        continue
      }
      const dx=stop.x-r.x,dy=(stop.y?v.lane*stop.y-13:27)-r.y
      const dist=Math.hypot(dx,dy),speed=r.id==='mazu'?38:49
      if(dist>.2){
        const step=Math.min(dist,speed*dt)
        r.x+=dx*step/dist;r.y+=dy*step/dist;r.phase+=step/35
        r.look=Math.sign(dx)||r.look
        r.action='walk'
      }else{
        if(!r.wait&&stop.chat&&!conversation){
          const [other,line,reply]=stop.chat,partner=people.get(other)!
          if(!partner.classList.contains('cooking')&&!partner.dataset.talk){
            const tag=document.createElement('div')
            tag.className='hello exchange';tag.textContent=line;r.el.append(tag)
            const night=app.dataset.light==='night'
            const lines=night&&r.id==='mazu'?['還有熱湯嗎？','幫妳留了一碗。']:[line,reply]
            tag.textContent=lines[0]
            conversation={id:r.id,other,lines,time:0,tag}
          }
        }
        r.wait+=dt
        r.action=stop.sit?'rest':'idle'
        if(stop.meal)r.look=-1
        if(stop.meal){
          const eating=r.wait>.6&&r.wait<stop.wait-.7
          lunch.hidden=!eating
          if(eating){r.action='eat';r.phase=(r.wait-.6)/(stop.wait-1.3)}
        }
        if(r.wait>=stop.wait){r.wait=0;r.index=(r.index+1)%r.route.length}
      }
      r.el.style.translate=(r.x-r.home).toFixed(2)+'px '+(r.y-27).toFixed(2)+'px'
      r.el.style.zIndex=r.y>32?'2':''
      if(r.el.dataset.motion!==r.action)r.el.dataset.motion=r.action
    }
  }
  function motion(id:Resident){
    const actor=routes.find(r=>r.id===id)
    const speaker=conversation&&(conversation.time<2.2?conversation.id:conversation.other)
    let look=actor?.look??(id==='chef'||id==='yue-lao'?-1:1)
    if(conversation&&(id===conversation.other||id===conversation.id)){
      const partner=id===conversation.id?conversation.other:conversation.id
      const x=(key:Resident)=>people.get(key)!.getBoundingClientRect().left
      look=Math.sign(x(partner)-x(id))||look
    }
    return {action:speaker===id?'talk' as const:actor?.action??'idle',phase:actor?.phase??0,look}
  }
  return {tick,motion}
}
