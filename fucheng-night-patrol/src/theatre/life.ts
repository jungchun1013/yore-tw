import {promenade} from './promenade'
import {art} from './scenery'
import {type Doll,type Resident,residents} from './maps'
import {puppet,rigReady,shortMotion,type Action} from './puppet'

const greetings:Record<Resident,string>={
  luban:'長椅要擺哪邊？',bookseller:'書籤掉了喔。',mazu:'慢慢走，別急。',chef:'小心燙！',baker:'出爐囉！',ricecook:'米飯剛蒸好。',
  'fruit-seller':'芒果剛好熟了！',boatman:'來摺船嗎？',zaojun:'吃飽了嗎？','yue-lao':'袖口借我瞧瞧。'
}
const afterDark:Record<Resident,string>={
  luban:'留盞燈給晚歸的人吧。',bookseller:'再一頁就打烊。',mazu:'船回來了。',chef:'湯還熱著。',baker:'甜湯留了一碗。',ricecook:'晚點來也有飯。',
  'fruit-seller':'最後兩顆，一起拿吧。',boatman:'今晚月亮真圓。',zaojun:'要不要吃點宵夜？','yue-lao':'月光下才看得清這條線。'
}
export function hello(el:HTMLElement,id:Resident){
  const root=el.closest('#stage')!
  const old=root.querySelector('.hello:not(.exchange)')
  if(old?.parentElement){
    delete old.parentElement.dataset.talk
    if(el!==old.parentElement)delete old.parentElement.dataset.face
  }
  old?.remove()
  const tag=document.createElement('output')
  tag.className='hello';tag.textContent=el.closest('[data-light=night]')?afterDark[id]:greetings[id]
  el.append(tag)
  const rect=tag.getBoundingClientRect()
  tag.style.marginLeft=Math.max(10-rect.left,Math.min(0,innerWidth-10-rect.right))+'px'
  el.dataset.talk='true'
  setTimeout(()=>{
    if(!tag.isConnected)return
    tag.remove();delete el.dataset.talk;delete el.dataset.face
  },2150)
}
export function touchPlant(stage:HTMLElement,x:number,y:number){
  for(const el of stage.querySelectorAll<HTMLElement>('#objects .duck,#objects .foliage,#objects .light,.shopPlant,.hedge,.canopy')){
    const b=el.getBoundingClientRect()
    if(!b.width||x<b.left||x>b.right||y<b.top||y>b.bottom)continue
    if(el.classList.contains('canopy')){
      if(Math.hypot((x-b.left-b.width*.5)/(.44*b.width),(y-b.top-b.height*.29)/(.27*b.height))>=1)continue
      rustle(el)
    }else if(el.classList.contains('light')){
      el.classList.toggle('lit')
    }else if(!shortMotion.matches){
      const plant=el.querySelector('img')??el
      plant.animate([{rotate:'0deg'},{rotate:'-4deg'},{rotate:'3deg'},{rotate:'-1deg'},{rotate:'0deg'}],{duration:690})
    }
    return true
  }
  return false
}

function surface(el:HTMLElement){
  const cv=document.createElement('canvas')
  cv.setAttribute('aria-hidden','true')
  cv.className='actor'
  cv.width=420;cv.height=420
  el.prepend(cv)
  return cv
}
export function life(stage:HTMLElement,nodes:Map<Doll,HTMLButtonElement>,view:Parameters<typeof promenade>[1]){
  const stroll=promenade(stage,view)
  const dancers=new Map<Doll,{cv:HTMLCanvasElement,im:HTMLImageElement,offset:number}>()
  const events=new Map<Doll,{action:Action,start:number,duration:number,look:number,dish?:HTMLImageElement}>()
  const locals=new Map<Resident,{el:HTMLElement,cv:HTMLCanvasElement,im:HTMLImageElement,offset:number}>()
  for(const [id,node] of nodes){
    const im=node.querySelector('img')
    if(im)dancers.set(id,{cv:surface(node),im,offset:dancers.size*2.21})
  }
  for(const {id,h,x} of residents){
    const el=stage.querySelector<HTMLElement>('[data-visit="'+id+'"]')!
    const im=new Image()
    im.src=art(id)
    const cv=surface(el)
    cv.style.height=cv.style.width=h*1.5+'px'
    cv.style.top=-h*.25+'px'
    locals.set(id,{el,cv,im,offset:x*.016})
  }
  function act(id:Doll,action:Action,duration=700,look=events.get(id)?.look??(id==='fox'?-1:1),dish?:HTMLImageElement){
    const node=nodes.get(id)!
    node.dataset.action=action
    node.dataset.facing=look<0?'left':'right'
    delete node.dataset.stride
    events.set(id,{action,start:performance.now(),duration,look,dish})
  }
  function pose(cv:HTMLCanvasElement,im:HTMLImageElement,key:string,action:Action,t:number,phase:number,look:number,dish?:HTMLImageElement){
    if(!im.complete||!im.naturalWidth)return
    const facing=look<0?'left':'right'
    if(shortMotion.matches&&cv.dataset.still===key&&cv.dataset.facing===facing)return
    if(cv.dataset.facing!==facing)cv.dataset.facing=facing
    if(shortMotion.matches&&rigReady(key))cv.dataset.still=key
    else if(cv.dataset.still)delete cv.dataset.still
    const ctx=cv.getContext('2d')!
    ctx.clearRect(0,0,420,420)
    puppet(ctx,key,im,210,350,280,t,{action,phase,look,dish})
  }
  const visible=new Set<Element>()
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target)
  },{root:stage,rootMargin:'60px'})
  for(const el of nodes.values())observer.observe(el)
  for(const {el} of locals.values())observer.observe(el)
  let last=0,lastIdle=0
  function tick(now:number){
    requestAnimationFrame(tick)
    if(now-last<1000/32||document.hidden||document.querySelector('#night[open]'))return
    last=now
    const idleFrame=now-lastIdle>=49
    if(idleFrame)lastIdle=now
    stroll.tick(now)
    const t=now*.001
    for(const [id,{im,cv,offset}] of dancers){
      const el=nodes.get(id)!
      if(el.hidden||!visible.has(el))continue
      const seated=el.classList.contains('seated')
      const e=events.get(id)
      const elapsed=now-(e?.start??0)
      const finished=!e||elapsed>=e.duration
      const nap=id==='huye'&&stage.parentElement!.dataset.light==='night'&&!el.matches(':hover,[aria-pressed=true]')
      const action=el.classList.contains('held')?'lift':finished?(nap?'nap':seated?'rest':'idle'):e.action
      if(el.dataset.action!==action)el.dataset.action=action
      if(!idleFrame&&finished&&!el.classList.contains('held'))continue
      pose(cv,im,id+(seated&&id!=='huye'?'-sit':''),action,t+offset,finished?0:action==='walk'?Number(el.dataset.stride??0):elapsed/e.duration,e?.look??(id==='fox'?-1:1),action==='eat'?e?.dish:undefined)
    }
    for(const [id,{el,cv,im,offset}] of locals){
      if(el.hidden||!visible.has(el))continue
      const speaking=el.dataset.talk==='true'||el.matches(':hover')
      const m=stroll.motion(id)
      const action=el.classList.contains('cooking')?'cook':speaking&&m.action==='idle'?'talk':m.action
      if(!idleFrame&&action==='idle')continue
      const look=el.dataset.talk&&el.dataset.face?(el.dataset.face==='left'?-1:1):m.look
      pose(cv,im,id,action,t+offset,m.phase,look)
    }
  }
  requestAnimationFrame(tick)
  return act
}

function rustle(tree:HTMLElement){
  if(shortMotion.matches||tree.querySelector('i'))return
  tree.querySelector('img')!.animate([{rotate:'0deg'},{rotate:'-2.3deg'},{rotate:'1.4deg'},{rotate:'-.6deg'},{rotate:'0deg'}],{duration:760,easing:'ease-out'})
  for(let i=0;i<7;i++){
    const p=document.createElement('i')
    p.style.left=(16+i*10)+'%'
    p.style.top=(14+(i*13)%34)+'%'
    tree.append(p)
    const wind=i%2?1:-1,fall=tree.clientHeight-p.offsetTop+30+i*5
    const animation=p.animate([0,.25,.5,.75,1].map(v=>({
      transform:'translate('+(Math.sin(v*8+i)*20*wind+v*19)+'px,'+(v*fall)+'px) rotate('+(wind*v*420)+'deg)',
      opacity:v===1?0:1
    })),{delay:i*60,duration:1300+i*108,fill:'both'})
    animation.onfinish=()=>p.remove()
  }
}
