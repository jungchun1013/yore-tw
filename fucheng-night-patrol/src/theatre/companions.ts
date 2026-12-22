import {nearTable} from './dining'
import {ids,type Positions,type Doll,type District} from './maps'
import {shortMotion,type Action} from './puppet'
import {art} from './scenery'
import {furnishingArt} from './workshop'
import {paper} from './paper'

type Point=[number,number]
type Seat={el:HTMLElement,part:number}
type View={scene:District,positions:Positions,selected:Doll|null,left:number,scale:number,curb:number,road:number,busy:boolean}
type Control={
  app:HTMLElement,nodes:Map<Doll,HTMLButtonElement>,seats:Map<Doll,Seat>,view:()=>View,
  walk:(id:Doll,x:number,y:number,done:()=>void)=>void,
  taken:(id:Doll,el:HTMLElement,part:number)=>boolean,
  moving:(id:Doll)=>boolean,stop:(id:Doll)=>void,place:(id:Doll)=>void,
  act:(id:Doll,a:Action,time:number,look?:number,dish?:HTMLImageElement)=>void,
  encounter:()=>string[]
  bond:(id:Doll)=>number
}
const stories=[
  ['聽，巷子裡有腳步聲。','是你的木屐啦。'],
  ['來玩一二三木頭人！','尾巴也不能動嗎？'],
  ['今天的雲像什麼？','剛蒸好的米糕！']
]
const bird=paper(`<path fill="#394c65" d="M53 34Q68 8 91 4L75 33 59 43 85 71 57 62 42 54 25 41 8 39 16 32Q20 19 35 24Z"/>
<path fill="#f9e5bf" d="M18 34Q46 31 61 54Q34 59 18 34"/>
<path fill="#ac4e39" d="M19 33L35 34 28 44Z"/><path fill="#5c7385" d="M38 36L50 4 59 24 54 42Z"/>
<circle cx="24" cy="29" r="3" fill="#fff3cd"/><path fill="#b77b39" d="M18 32L4 37 17 38Z"/>
<path fill="#945735" d="M11 36L17 54 23 45 35 53 27 40Z"/>`)
export function say(el:HTMLElement,message:string){
  const b=document.createElement('output')
  b.className='chatter';b.textContent=message
  el.querySelector('.chatter')?.remove()
  el.append(b)
  const rect=b.getBoundingClientRect(),zoom=el.getBoundingClientRect().width/el.offsetWidth||1
  b.style.marginLeft=Math.max(8-rect.left,Math.min(0,innerWidth-8-rect.right))/zoom+'px'
  setTimeout(()=>b.remove(),message.includes('\n')?4400:2300)
}
export function companions(api:Control){
  const {nodes,view,app,seats,act,walk}=api
  const homes=new Map<Doll,Point>()
  const free=(id:Doll)=>{
    const v=view(),x=v.positions[id]?.[0],el=nodes.get(id)!
    return x!==undefined&&id!==v.selected&&!homes.has(id)&&!api.moving(id)&&!seats.has(id)&&
      !el.matches('.held,:hover')&&['idle','nap'].includes(el.dataset.action||'idle')&&
      (x-v.left)*v.scale>35&&(x-v.left)*v.scale<innerWidth-35
  }
  let cycle=0,story=0,due=performance.now()+11000
  const snack=new Image()
  snack.src=art('pastry')
  const guest=document.createElement('button')
  guest.className='visitor'
  guest.innerHTML='<span><img alt="" draggable="false"></span>'
  app.querySelector('#street')!.append(guest)
  let current='',line=0
  function visit(){
    const light=app.dataset.light,v=view()
    const top=Math.max(-322,Math.round((48-v.curb)/v.scale))
    if(guest.style.top!==top+'px')guest.style.top=top+'px'
    guest.classList.toggle('quiet',shortMotion.matches)
    const event=light==='day'?'燕仔':light==='night'?'引路燈籠':''
    if(current===event+v.scene)return
    current=event+v.scene
    guest.hidden=!event
    guest.querySelector('output')?.remove()
    if(!event)return
    const night=event==='引路燈籠'
    guest.classList.toggle('lanternVisitor',night)
    guest.setAttribute('aria-label',event)
    guest.querySelector('img')!.src=night?new URL('art/patrol/spirits.png',document.baseURI).href:bird
    guest.style.left=(v.scene==='market'?(night?1138:965):(night?1040:1380))+'px'
    line=0
  }
  guest.addEventListener('pointerdown',e=>e.stopPropagation())
  guest.onclick=()=>{
    const night=app.dataset.light==='night'
    const lines=night?['跟著我，別踩到影子。','咦？多了一個影子！','是虎爺的尾巴。']:['接住這片花瓣！','屋簷下還有一窩小燕子。','明天也來玩。']
    const [god,gift,story]=api.encounter()
    lines.splice(1,0,story)
    say(guest,lines[line++%lines.length]+'\n'+god+'　'+gift)
    if(!shortMotion.matches){
      guest.querySelector('span')!.animate([{translate:'0 0'},{translate:'0 -18px'},{translate:'0 0'}],{duration:520})
      const id=view().selected??ids.find(free)
      if(id&&!api.moving(id)&&!seats.has(id))act(id,api.bond(id)>=8?'play':'greet',1400)
      const tree=guest.parentElement!.querySelector<HTMLElement>('.canopy')
      for(let i=0;i<7;i++){
        const petal=document.createElement('i')
        petal.className='visitorPetal'
        petal.style.background=night?'#ffcf65':tree?'#f4a48d':'#ffe4b2'
        guest.append(petal)
        const anim=petal.animate([{opacity:1},{transform:'translate('+(i-3)*31+'px, '+(night?-95:140)+'px) rotate(300deg)',opacity:0}],{duration:1450,delay:i*70})
        anim.onfinish=()=>petal.remove()
      }
    }
  }
  // A companion can play with a shop sample without changing the owner's
  // chosen variant, playing audio, or leaving an item switched on.
  let resetSample:(()=>void)|undefined
  function inspect(el:HTMLElement){
    const kind=Number(el.dataset.kind),img=el.querySelector('img')
    const lines:Record<number,string>={
      9:'茶涼了，我來添一杯。',10:'風把頭髮吹亂啦！',11:'還有一枝芋頭冰！',
      13:'開燈等你回來。',14:'這朵花剛好。',16:'好像外婆家的味道。',17:'水好涼！',
      22:'劍獅在看我耶。',23:'好酸，還想吃！',24:'像一顆暖暖的月亮。'
    }
    if(img&&lines[kind]){
      const original=img.src
      img.src=furnishingArt(kind,Number(el.dataset.step||0)===0?1:0)
      resetSample=()=>{img.src=original;resetSample=undefined}
    }
    img?.animate([{rotate:'0deg'},{rotate:'-5deg'},{rotate:'3deg'},{rotate:'0deg'}],{duration:750})
    return lines[kind]??'這個擺這裡剛好。'
  }
  const timers=new Set<number>()
  function later(ms:number,fn:()=>void){
    const id=window.setTimeout(()=>{timers.delete(id);fn()},ms)
    timers.add(id)
  }
  function reserve(id:Doll){
    homes.set(id,[...view().positions[id]!])
    nodes.get(id)!.dataset.outing='true'
  }
  function release(id:Doll){
    homes.delete(id)
    delete nodes.get(id)!.dataset.outing
  }
  function back(id:Doll){
    const home=homes.get(id)
    if(home)walk(id,...home,()=>release(id))
  }
  // A player may take over any excursion. Save the original spot for every
  // other doll, even when another player action triggers a save mid-walk.
  function interrupt(taken?:Doll,reset=false){
    due=performance.now()+12000
    resetSample?.()
    timers.forEach(clearTimeout);timers.clear()
    for(const id of [...homes.keys()]){
      api.stop(id)
      const el=nodes.get(id)!
      el.querySelector('.chatter')?.remove()
      act(id,'idle',0)
      if(taken===id)release(id)
      else if(reset||shortMotion.matches){
        view().positions[id]=homes.get(id)!
        seats.delete(id);release(id);api.place(id)
      }else back(id)
    }
  }
  function meet(id:Doll,other:Doll){
    const v=view(),p=v.positions[id]!,q=v.positions[other]!
    const face=p[0]<q[0]?1:-1
    const destination=q[0]-face*112
    if(destination<65||destination>innerWidth/v.scale+v.left-46||destination<v.left+46)return false
    reserve(id);reserve(other)
    const lines=stories[story++%stories.length]
    walk(id,destination,q[1],()=>{
      const tiger=id==='huye'||other==='huye'
      act(id,'greet',1320,face);act(other,'idle',0,-face)
      say(nodes.get(id)!,id==='huye'?'嗷嗚？':tiger?'虎爺，換你抓我！':lines[0])
      later(2350,()=>{
        say(nodes.get(other)!,other==='huye'?'嗷嗚！':id==='huye'?'再陪你玩一回。':lines[1])
        act(other,api.bond(other)>=8?'play':'jump',900,-face)
        later(500,()=>act(id,api.bond(id)>=8?'play':'jump',940,face))
      })
      later(4950,()=>{release(other);back(id)})
    })
    return true
  }
  function furniture(id:Doll){
    const v=view(),p=v.positions[id]!
    const choices=Array.from(app.querySelectorAll<HTMLElement>('#objects button:not(.float,.ground)'))
      .map(el=>{
        const b=el.getBoundingClientRect()
        const rightTaken=[...seats.values()].some(s=>s.el===el&&s.part===.76)
        const part=el.classList.contains('longSeat')?(rightTaken?.24:.76):.5
        const x=v.left+(b.left+b.width*part)/v.scale
        const depth=Math.min(1,Math.max(0,((b.bottom-v.curb)/v.road-.2)/.72))
        return {el,x,part,depth,dist:Math.abs(x-p[0]),visible:b.width&&b.left>5&&b.right<innerWidth-5}
      }).filter(o=>o.visible&&o.dist<520&&!api.taken(id,o.el,o.part))
      .sort((a,b)=>a.dist-b.dist)
    if(!choices.length)return false
    const {el,x,depth,part}=choices[Math.floor(cycle/2)%choices.length]
    const sit=el.classList.contains('seat')||['0','2','8'].includes(el.dataset.kind!)
    const side=p[0]<x?1:-1
    reserve(id)
    walk(id,sit?x:x-80*side,depth,()=>{
      if(sit&&el.isConnected&&!api.taken(id,el,part)){
        seats.set(id,{el,part});api.place(id)
        act(id,id==='huye'?'nap':'rest',4600,side)
      }else{
        act(id,'greet',1100,side)
        const line=inspect(el)
        say(nodes.get(id)!,id==='huye'?'呼嚕嚕……':line)
      }
      later(sit?4700:2500,()=>{resetSample?.();back(id)})
    })
    return true
  }
  // Only the diner explicitly seated by the player consumes an order.
  function share(diner:Doll,table:HTMLElement){
    if(shortMotion.matches||homes.size)return
    const v=view(),p=v.positions[diner]!
    const friend=ids.filter(free).find(id=>id!==diner&&id!=='huye'&&Math.abs(v.positions[id]![0]-p[0])<540)
    if(!friend)return
    const chair=Array.from(app.querySelectorAll<HTMLElement>('.stool')).find(el=>nearTable(el,table)&&!api.taken(friend,el,.5))
    if(!chair)return
    const b=chair.getBoundingClientRect(),x=v.left+(b.left+b.width/2)/v.scale
    if(b.left<0||b.right>innerWidth)return
    reserve(friend)
    walk(friend,x,p[1],()=>{
      if(!seats.has(diner)||api.taken(friend,chair,.5)){back(friend);return}
      seats.set(friend,{el:chair,part:.5});api.place(friend)
      act(friend,'eat',2700,Math.sign(p[0]-x),snack)
      // Let the meal bonus clear before the companion speaks.
      later(2100,()=>say(nodes.get(friend)!,'我帶了椪餅。'))
      later(3500,()=>back(friend))
    })
  }
  setInterval(()=>{
    if(document.hidden)return
    visit()
    const v=view()
    if(v.busy||app.dataset.tools||shortMotion.matches||document.querySelector('#night[open]')){
      if(homes.size)interrupt(undefined,true)
      due=performance.now()+10000
      return
    }
    if(performance.now()<due||homes.size)return
    due=performance.now()+16500
    const around=ids.filter(free)
    if(!around.length)return
    const id=around[Math.floor(cycle/2)%around.length]
    const other=around.find(k=>k!==id&&Math.abs(v.positions[k]![0]-v.positions[id]![0])<480)
    const pairFirst=cycle++%2===0
    if(pairFirst&&other&&meet(id,other))return
    if(furniture(id))return
    if(other&&meet(id,other))return
    act(id,api.bond(id)>=8?'play':'jump',900)
  },350)
  visit()
  return {interrupt,homes,share}
}
