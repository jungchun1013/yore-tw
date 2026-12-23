// Opt-in build only. No save adapter or rewards. Movement, AI, contacts,
// health, rendering and weapon growth use the playable patrol modules.
import { Patrol,fps } from './run'
import { load,renderer } from './paint'
import { weaponIds,names,evolutions,locations,heroes } from './rules'
import { tours } from './outings'
import { standingHeight } from '../theatre/maps'

const scenes=[...locations,...tours.slice(1).map(t=>t[0]),'懷錶仔']
const $=<T extends HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
const cv=$<HTMLCanvasElement>('canvas')
const scene=$<HTMLSelectElement>('#scene'),weapon=$<HTMLSelectElement>('#weapon'),level=$<HTMLSelectElement>('#level')
const pause=$('#pause'),night=$('#night')
const params=new URLSearchParams(location.search)
const fill=(el:HTMLSelectElement,labels:string[],selected:number)=>{
  el.replaceChildren(...labels.map((text,i)=>new Option(text,String(i))))
  el.selectedIndex=labels[selected]?selected:0
}
fill(scene,scenes,Number(params.get('scene')))
fill(weapon,weaponIds.map(id=>names[id]),weaponIds.indexOf(Number(params.get('weapon'))))
fill(level,Array.from({length:7},(_,i)=>i===6?'進化':'Lv. '+(i+1)),Number(params.get('level')||1)-1)
let r:Patrol,view:ReturnType<typeof renderer>,paused=false,last=0,elapsed=0
let dark=params.get('night')==='1'
const keys=new Set<string>()
let pointer=-1,ox=0,oy=0,vx=0,vy=0
function release(){pointer=-1;vx=vy=0;keys.clear()}
function stop(value:boolean){
  paused=value;pause.textContent=paused?'繼續':'暫停';release()
}
function restart(){
  if(document.activeElement instanceof HTMLSelectElement)document.activeElement.blur()
  const i=scene.selectedIndex,id=weaponIds[weapon.selectedIndex],lv=level.selectedIndex+1
  const watch=i===scenes.length-1,site=i>=3&&!watch?i-2:0
  const stage=site?2:watch?0:i
  night.hidden=!!site
  night.setAttribute('aria-pressed',String(dark))
  level.options[6].text=evolutions[weapon.selectedIndex]
  r=new Patrol(stage,0,531,false,undefined,[],-1,site?'supply':dark?'hard':'story',site)
  r.levels.fill(0);r.levels[id]=Math.min(6,lv)
  if(lv===7)r.deck.evolved.add(id)
  const start=watch?75:site||i===1?9:i===2?348:60
  r.tick=start*fps-1
  r.rumor=2
  view=renderer(cv,stage,()=>cv.clientHeight/610*78/standingHeight(heroes[r.hero]))
  stop(false);elapsed=0
  r.step(0,0)
  if(watch){
    const owner=r.enemies.find(m=>m.kind===4)!
    owner.x=r.pos.x-130;owner.y=r.pos.y;owner.cool=0
  }
  view.render(r)
}
function loop(time:number){
  elapsed+=Math.min(.12,(time-last)/1000);last=time
  if(paused||document.hidden)elapsed=0
  if(elapsed>=1/fps){
    const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
    while(elapsed>=1/fps){
      elapsed-=1/fps
      r.step(vx+down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),vy+down('ArrowDown','KeyS')-down('ArrowUp','KeyW'))
      // Hold equipment constant for comparisons. No choice screen or progress.
      r.xp=0
      if(r.decision||r.end){stop(true);break}
    }
    view.render(r)
  }
  requestAnimationFrame(loop)
}
load().then(()=>{
  $('main span').remove()
  restart()
  scene.onchange=weapon.onchange=level.onchange=$('#restart').onclick=restart
  night.onclick=()=>{dark=!dark;restart()}
  pause.onclick=()=>r.end||r.decision?restart():stop(!paused)
  window.onkeydown=e=>{
    if(e.target instanceof HTMLSelectElement)return
    if(e.code.startsWith('Arrow'))e.preventDefault()
    keys.add(e.code)
  }
  window.onkeyup=e=>keys.delete(e.code)
  window.onblur=release
  window.onresize=()=>view.render(r)
  cv.onpointerdown=e=>{
    if(pointer!==-1)return
    const rect=cv.getBoundingClientRect()
    if(e.pointerType==='mouse'){r.walkTo(view.world(e.clientX-rect.left,e.clientY-rect.top));return}
    pointer=e.pointerId;ox=e.clientX;oy=e.clientY;cv.setPointerCapture(pointer);r.path=[]
  }
  cv.onpointermove=e=>{if(pointer===e.pointerId){vx=(e.clientX-ox)/32;vy=(e.clientY-oy)/32}}
  cv.onlostpointercapture=cv.onpointerup=cv.onpointercancel=release
  requestAnimationFrame(loop)
}).catch(e=>{$('main span').textContent='紙景載入失敗，請重新整理';console.error(e)})
