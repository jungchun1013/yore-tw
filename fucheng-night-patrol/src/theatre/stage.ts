import {companions,say} from './companions'
import {playful} from './workshop'
let outings:ReturnType<typeof companions>|undefined
import {mapScroll} from './mapScroll'
import {decodeSheet} from './paper'
import './theatre.css';
import {clock,lightStreet} from './daylight'
import {diningTime,seatedHeight} from './dollMotion'
import {life,hello,touchPlant} from './life'
let act:ReturnType<typeof life>|undefined
import { diningRoom, nearTable, seatSelector } from './dining'
import {preparePath} from './path'
import { furnishings, strip, type FurnitureAction } from './furnishings'
import { colourSky, base, art, headroom, sidewalkDepth, landscape, loadScenery, paintStreet, livingStreet, paintQuay, scatter } from './scenery';
import { isCook, streets, standingHeight, templeDepth, origin, centre, districts, dolls, ids, initial, widths, gates, residents, type Resident, type District, type Doll, type Positions } from './maps';

const app = document.getElementById('app')!;
const params = new URLSearchParams(location.search);
const ridgeStyle = params.get('ridge')==='soft' ? 'soft' : 'angular';
const playable=!params.has('demo')
const previousFox = params.get('foxStyle') === 'eyes';
const source = (id:Doll) => previousFox && id==='fox' ? base + 'theatre/fox-original.png' : art(id);
function icon(path:string) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
const arrow = icon('M4 12h16m-7-7 7 7-7 7');
const reset = icon('M3 5v6h6 M3.4 10A8.8 8.8 0 1 1 5 18');
const controls=`<div id="pan"><button aria-label="向左看">${arrow}</button><div id="track"><i></i></div><button id="panRight" aria-label="向右看">${arrow}</button></div>`
app.innerHTML = `
<main id="stage" aria-label="府城街景">
  <canvas id="backdrop"></canvas><canvas id="moonSky"></canvas><canvas id="blueHour"></canvas><canvas id="morning"></canvas>
  <div id="street"><canvas id="quay"></canvas><canvas id="scraps"></canvas><div id="passage" aria-hidden="true"><canvas></canvas></div><canvas id="shops"></canvas></div><div id="cast"></div>
  <button id="sign">${playable?'':'<img alt="" draggable="false" src="'+art('sign')+'">'}<span></span></button>
</main>
<header>
  <h1>府城夜巡<em>臺南</em></h1>
  <h2 aria-live="polite"></h2>
  ${playable?'':`<nav><button id="reset" aria-label="重設人物位置和視角" title="重設人物位置和視角">${reset}</button></nav>`}
</header>
<footer>
  <div id="rack" role="group" aria-label="選擇紙偶">
    ${ids.map(id=>`<button data-doll="${id}" aria-pressed="false"><span><img draggable="false" src="${source(id)}" alt=""></span>${dolls[id]}</button>`).join('')}
    ${playable?'<button id="castDone">完成</button>':''}
  </div>
  ${playable?mapScroll(controls):controls}
  ${playable?strip():''}
</footer>
<div id="notice" role="status"></div>
`;

const get = <E extends HTMLElement = HTMLElement>(sel:string) => app.querySelector<E>(sel)!;
let visit:((id:Resident)=>void)|undefined
if(playable)for(const {id,name,x,w,h,label,scene:district} of residents){
  const shop=document.createElement('button')
  shop.dataset.visit=id
  shop.dataset.district=district
  shop.setAttribute('aria-label',name+'・'+label)
  shop.style.cssText=`left:${x-w/2}px;top:${27-h}px;width:${w}px;height:${h+20}px`
  if(id==='zaojun'||id==='yue-lao'||id==='luban')shop.innerHTML='<span>'+label+'</span>'
  shop.onclick=e=>{if(e.detail===0)converse(id)}
  get('#street').append(shop)
}
const stage = get('#stage'), street = get('#street'), sign = get<HTMLButtonElement>('#sign');
const rack = get('#rack'), cast = get('#cast'), notice = get('#notice');
const backdrop = get<HTMLCanvasElement>('#backdrop');
const shops = get<HTMLCanvasElement>('#shops'), scraps = get<HTMLCanvasElement>('#scraps');
const quay=get<HTMLCanvasElement>('#quay')
const passage=get('#passage')
const prev = get<HTMLButtonElement>('#pan button:first-child'), next = get<HTMLButtonElement>('#panRight');
const mapToggle=playable?get<HTMLButtonElement>('#mapToggle'):null
const track=get('#track'), frame=get('#track i')
const miniature=document.createElement('canvas')
const scrubber=document.createElement('input')
if(mapToggle){
  scrubber.type='range'
  scrubber.min='0'
  scrubber.max='1000'
  scrubber.setAttribute('aria-label','街景小地圖')
  scrubber.oninput=()=>pan(visible/2+(width-visible)*scrubber.valueAsNumber/1000)
  track.append(miniature,scrubber)
  mapToggle.onclick=()=>{
    const open=mapToggle.getAttribute('aria-expanded')!=='true'
    mapToggle.setAttribute('aria-expanded',String(open))
    mapToggle.title=open?'收起地圖繪卷':'展開地圖繪卷'
  }
}
let scene:District = params.get('street')==='market' ? 'market' : 'landmarks';
let width=widths[scene]
let selected:Doll|null = null;
const layouts:Record<District,Positions> = { landmarks:initial('landmarks'), market:initial('market') };
const cameras = { ...centre };
if(params.get('entry')==='temple')cameras[scene]=gates[scene]
if(scene==='landmarks'&&params.get('entry')==='hayashi')cameras.landmarks=widths.landmarks
let gridEnd=0, scale=1, curb=0, road=0, left=0, visible=0, pathEnd=0, roadStart=0

const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max));
const nodes = new Map<Doll,HTMLButtonElement>();
const storage = 'fucheng.street.paper.v1';
try {
  const saved = JSON.parse(localStorage.getItem(storage) || 'null');
  for(const key of ['market','landmarks'] as const) {
    if(!saved?.[key] || typeof saved[key]!=='object') continue;
    layouts[key]={};
    for(const id of ids) {
      const p=saved[key][id];
      if(Array.isArray(p) && p.length===2 && p.every(Number.isFinite)) layouts[key][id]=[clamp(p[0]+origin[key],65,widths[key]-65),clamp(p[1],0,1)];
    }
  }
} catch { /* Private browsing may disable local storage. */ }
function remember(){
  const saved={...layouts,[scene]:{...layouts[scene],...Object.fromEntries(outings?.homes??[])}}
  const landmarks=Object.fromEntries(Object.entries(saved.landmarks).map(([id,[x,d]])=>[id,[x-origin.landmarks,d]]))
  try { localStorage.setItem(storage,JSON.stringify({...saved,landmarks})); } catch { /* Session only. */ }
}
function feet(depth:number){return curb+road*(.20+depth*.72)}
let dining:ReturnType<typeof diningRoom>|undefined
let patrol:ReturnType<typeof import('../patrol/main').mount>|undefined
const seats=new Map<Doll,{el:HTMLElement,part:number}>()
// The layout tracks the feet, never a future destination. Re-targeting, panning
// and picking up a moving doll all start from the last frame actually drawn.
const journeys=new Map<Doll,number>()
let playing:{id:Doll,timer?:number}|undefined
type Reservation={el?:HTMLElement,part:number,food?:HTMLImageElement}
const reservations=new Map<Doll,Reservation>()
function taken(id:Doll,el:HTMLElement,part:number){
  return [...seats,...reservations].some(([other,s])=>other!==id&&s.el===el&&s.part===part)
}
function stopWalk(id:Doll){
  if(playing?.id===id){
    window.clearTimeout(playing.timer)
    playing=undefined
  }
  reservations.delete(id)
  const frame=journeys.get(id)
  if(frame===undefined)return
  cancelAnimationFrame(frame)
  journeys.delete(id)
  act?.(id,'idle',0)
}
function approach(id:Doll,x:number,depth:number,arrive?:()=>void){
  const stride=journeys.has(id)?Number(nodes.get(id)!.dataset.stride??0):0
  stopWalk(id)
  const pos=layouts[scene][id]
  if(!pos)return
  const node=nodes.get(id)!
  if(seats.has(id)||node.classList.contains('held')){
    const b=node.getBoundingClientRect()
    pos[0]=left+(b.left+b.width/2)/scale
    pos[1]=clamp(((b.bottom-curb)/road-.2)/.72,0,1)
    seats.delete(id)
    place(id)
  }
  const [sx,sy]=pos,dx=x-sx,dy=depth-sy
  const distance=Math.hypot(dx,dy*.72*road/scale)
  const look=Math.abs(dx)>1?Math.sign(dx):undefined
  const duration=Math.max(1,distance*5.4)
  let elapsed=0,previous=performance.now()
  act?.(id,'walk',Infinity,look)
  function step(now:number){
    elapsed+=clamp(now-previous,0,75)
    previous=now
    const u=Math.min(1,elapsed/duration)
    layouts[scene][id]=[sx+dx*u,sy+dy*u]
    node.dataset.stride=String(stride+u*distance/(id==='huye'?65:91))
    place(id)
    if(u<1){journeys.set(id,requestAnimationFrame(step));return}
    journeys.delete(id)
    act?.(id,'idle',0)
    arrive?.()
    remember()
  }
  journeys.set(id,requestAnimationFrame(step))
}
function sit(id:Doll,px:number,py:number){
  if(!playable||app.dataset.tools==='yard')return false
  const hit=(el:HTMLElement,pad:number)=>{
    const r=el.getBoundingClientRect()
    return r.width&&px>=r.left-pad&&px<=r.right+pad&&py>=r.top-12&&py<=r.bottom+6
  }
  const tables=Array.from(app.querySelectorAll<HTMLElement>('.supper:not([hidden])'))
  const ready=(t:HTMLElement)=>t.querySelector<HTMLImageElement>('.supperDish:not(.eating)')??undefined
  const options=Array.from(app.querySelectorAll<HTMLElement>(seatSelector))
  const target=tables.find(t=>{const dish=ready(t);return dish&&hit(dish,0)})??tables.find(t=>hit(t,0))
  const direct=options.find(el=>hit(el,6))
  const table=target??(direct&&tables.find(t=>nearTable(direct,t)&&ready(t)))
  const food=table&&ready(table)
  if(food&&[...reservations].some(([other,r])=>other!==id&&r.food===food))return true
  if(!table&&!direct)return false
  const box=table?.getBoundingClientRect()
  const center=box?box.left+box.width/2:px
  const candidates=options.filter(el=>el===direct&&!target||table&&nearTable(el,table))
    .flatMap(el=>(el.classList.contains('longSeat')?[.24,.76]:[.5]).map(part=>{
      const b=el.getBoundingClientRect(),x=b.left+b.width*part
      return {el,part,x,bottom:b.bottom,dist:Math.abs(x-px)}
    })).filter(s=>!taken(id,s.el,s.part)).sort((a,b)=>a.dist-b.dist)
  const seat=candidates[0]
  if(!seat&&!food)return !!direct
  let side=(seat?.x??((layouts[scene][id]?.[0]??left)-left)*scale)<center?-1:1
  if(table?.classList.contains('fixedTable')){
    // Approach from the street, keeping the cook and the storefront clear.
    side=0
  }else if(!seat&&box){
    // Prefer a free side. With two occupied chairs, stand in front.
    const blocked=(sign:number)=>options.some(el=>nearTable(el,table!)&&Math.sign(el.getBoundingClientRect().left-center)===sign)
    if(blocked(side))side=blocked(-side)?0:-side
    const spot=left+(center+side*(box.width/2+30*scale))/scale
    if(spot<40||spot>width-40)side=0
  }
  const x=seat?.x??center+side*(box!.width/2+30*scale)
  const y=seat?.bottom??box!.bottom+(side?0:28*scale)
  select(id)
  approach(id,left+x/scale,clamp(((y-curb)/road-.2)/.72,0,1),()=>{
    reservations.delete(id)
    if(seat&&seat.el.isConnected&&!taken(id,seat.el,seat.part)){
      seats.set(id,{el:seat.el,part:seat.part})
      act?.(id,'rest',0,table?-side:undefined)
      place(id)
    }
    if(table&&food&&food.isConnected&&ready(table)===food){
      const index=Number(table.dataset.table)
      const meal=patrol?.eat(id,index)
      if(meal){
        const hold=id!=='huye'
        act?.(id,'eat',hold?diningTime:1510,-side||1,food)
        dining?.eaten(index,meal,side,hold)
        if(seat)outings?.share(id,table)
      }
    }
  })
  if(journeys.has(id))reservations.set(id,{el:seat?.el,part:seat?.part??.5,food})
  remember()
  return true
}
function focusKitchen(x:number,ready:boolean){
  if(scene!=='market'||drag||app.dataset.tools||document.querySelector('#night[open]'))return
  if(ready){
    const id=selected??ids.find(key=>layouts.market[key])??'miko'
    const pos=layouts.market[id]
    if(journeys.has(id)||seats.has(id)||nodes.get(id)?.dataset.action==='eat'){glideTo(x);return}
    if(!pos||Math.abs(pos[0]-x)>visible*.44){
      const side=x+visible*.5>width?-1:1
      if(!pos){
        layouts.market[id]=[x+side*visible*.59,.55]
        place(id)
      }
      approach(id,x+side*Math.min(211,visible*.39),.61)
      remember()
    }
    select(id)
  }
  glideTo(x)
}
function place(id:Doll) {
  const node=nodes.get(id)!, pos=layouts[scene][id];
  node.hidden=!pos;
  if(playable)get('#rack [data-doll="'+id+'"]').classList.toggle('placed',!!pos)
  if(!pos)seats.delete(id)
  const seat=seats.get(id)
  const image=node.querySelector('img')
  node.classList.toggle('seated',!!seat)
  if(image&&id!=='huye'){
    const url=seat?art(id+'-sit'):source(id)
    if(image.getAttribute('src')!==url)image.src=url
  }
  if(!pos)return
  if(seat){
    const box=seat.el.getBoundingClientRect()
    const height=(id==='huye'?standingHeight(id)*.8:seatedHeight(id))*scale
    const ratio=id==='fox'?.858:Number(node.dataset.ratio)
    const seatY=seat.el.getAttribute('aria-label')==='長椅'?.62:seat.el.dataset.kind==='8'?.56:.15
    node.style.height=height+'px'
    node.style.aspectRatio=String(ratio)
    node.style.left=box.left+box.width*seat.part-height*ratio/2+'px'
    node.style.top=box.top+box.height*seatY-height*(id==='huye'?.98:.81)+'px'
    node.style.zIndex='112'
    return
  }
  node.style.aspectRatio=node.dataset.ratio!
  const [x,depth]=pos;
  const size=standingHeight(id)
  // Place at display resolution, keeping the cut edge sharp at fractional zoom.
  const height=Math.round(size*scale);
  node.style.height=height+'px';
  node.style.left=Math.round((x-left)*scale-height*Number(node.dataset.ratio)/2)+'px';
  node.style.top=Math.round(feet(depth)-height)+'px';
  node.style.zIndex=String(Math.round(depth*100));
}
function select(id:Doll|null){
  if(playing&&playing.id!==id)stopWalk(playing.id)
  selected=id;
  if(id==='huye')patrol?.recordStreet(['huye'])
  if(playable&&id)get<HTMLImageElement>('#showCast img').src=art(id)
  for(const key of ids){
    get(`#rack [data-doll="${key}"]`).setAttribute('aria-pressed',String(key===id));
    nodes.get(key)!.setAttribute('aria-pressed',String(key===id));
  }
}
let glide=0, destinationX=0
function stopGlide(){
  if(glide)cancelAnimationFrame(glide)
  glide=0
}
function pan(x:number,sliding=false) {
  if(!sliding)stopGlide()
  left=clamp(x-visible/2,0,width-visible);
  cameras[scene]=left+visible/2;
  street.style.transform=`translateX(${-left*scale}px) scale(${scale})`;
  yard?.pan();ids.forEach(place)
  if(playable){
    // Both signs follow the stone path, at the end facing the other street.
    const market=scene==='market'
    const signX=(gates[scene]-left)*scale
    sign.hidden=signX<0||signX>stage.clientWidth
    if(!sign.hidden){
      sign.style.left=signX+'px'
      sign.style.top=(market?curb-templeDepth*scale-6:pathEnd-Math.max(8,Math.round(12*scale)))+'px'
    }
  }
  recordStreet()
  prev.disabled=left<=.01; next.disabled=left+visible>=width-.01;
  frame.style.width=visible/width*100+'%'
  frame.style.left=left/width*100+'%'
  if(playable){
    scrubber.disabled=width<=visible
    scrubber.valueAsNumber=width>visible?Math.round(1000*left/(width-visible)):0
  }
}
function recordStreet(){
  if(!patrol)return
  const seen=streets[scene].filter(([,x])=>x>=left&&x<=left+visible).map(([key])=>key)
  const tiger=layouts[scene].huye
  if(tiger&&tiger[0]>=left&&tiger[0]<=left+visible)seen.push('huye')
  patrol.recordStreet(seen)
}
function resize(){
  const w=stage.clientWidth, h=stage.clientHeight-(playable?get("footer").offsetHeight:0);
  road=clamp(h*.315,Math.min(h*.38,130),245);
  curb=h-road;
  const sky = h<450 ? 48 : Math.min(h*.165,138);
  // Frame both districts like Food Street. Its shorter width sets the
  // minimum zoom even on wide displays, so crossing the gate never rescales.
  const fit=Math.min((curb-sky)/358,Math.max(w/1430,Math.min(w/510,1.09)))
  const framing=clamp(.97-(w/curb-.7)*.08,.82,.95)
  scale=Math.max(w/widths.market,fit*framing)
  visible=Math.min(width,w/scale);
  street.style.top=curb+'px';
  const market=scene==='market'
  roadStart=Math.ceil(curb+sidewalkDepth(stage.clientHeight-curb))
  quay.hidden=!market
  if(market){
    const room=stage.clientHeight-curb
    road=playable?room*.465:room*.67
    paintQuay(quay,road,room-road,scale)
  }
  // The foreground extends below the walking lanes, up to the furniture tray.
  const trayHeight=playable?parseFloat(getComputedStyle(get('#furniture')).getPropertyValue('--tray-reserve')):0
  const safeBottom=parseFloat(getComputedStyle(get('footer')).paddingBottom)
  gridEnd=market?curb+road:stage.clientHeight-trayHeight-safeBottom
  passage.style.left=gates[scene]+'px'
  // Keep the last course tappable above the menu when it covers this end of the street.
  if(market){
    passage.style.height=templeDepth+'px'
    passage.style.top=-templeDepth+'px'
  }else{
    // On narrow layouts the path finishes just above the lower controls.
    const reserve=playable&&w<=790&&stage.clientHeight>530
      ? parseFloat(getComputedStyle(get('footer')).getPropertyValue('--map-base'))+safeBottom+50 : 0
    pathEnd=Math.max(roadStart+70,stage.clientHeight-reserve-4)
    road=Math.min(road,(pathEnd-curb-6)/.92)
    passage.style.top=(roadStart-curb)/scale+'px'
    passage.style.height=(pathEnd+4-roadStart)/scale+'px'
  }
  stage.style.setProperty('--road',road+'px');
  scraps.style.height=Math.max(1,road/scale-29)+'px';
  landscape(backdrop,scene,curb,ridgeStyle,scale);
  if(playable){
    for(const [id,light] of [['#moonSky','night'],['#morning','day'],['#blueHour','blue']] as const){
      const layer=get<HTMLCanvasElement>(id)
      layer.width=w;layer.height=stage.clientHeight
      colourSky(layer,scene,curb,ridgeStyle,scale,light)
    }
  }
  yard?.render()
  patrol?.resize()
  // Frame the gate on the left third on narrow screens, keeping the route east visible.
  const camera=cameras[scene]
  pan(playable&&!market&&camera===gates.landmarks&&visible<2*camera?camera+visible*.19:camera);
}
function show(){
  ids.forEach(stopWalk)
  seats.clear()
  street.querySelectorAll('.hello').forEach(el=>{delete el.parentElement!.dataset.talk;el.remove()})
  for(const id of ids)act?.(id,'idle',0)
  app.dataset.scene=scene;
  patrol?.walk.refresh()
  for(const node of app.querySelectorAll<HTMLButtonElement>('[data-visit]'))node.hidden=node.dataset.district!==scene
  width=widths[scene]
  street.style.width=width+'px'
  const market=scene==='market';
  const destination = market ? districts.landmarks : districts.market;
  get('h2').textContent=districts[scene];
  sign.setAttribute('aria-label','前往'+destination);
  sign.querySelector('span')!.innerHTML=destination+arrow;
  document.title=`府城夜巡｜${districts[scene]}`;
  select(null);yard?.close()
  paintStreet(shops,scene); scatter(scraps,scene)
  // Reuse the painted street, including the wall, trees and stalls, once per scene.
  if(playable){
    miniature.width=820
    miniature.height=Math.round(miniature.width*(headroom+25)/width)
    const ctx=miniature.getContext('2d')!
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(shops,0,0,shops.width,(headroom+25)*2,0,0,miniature.width,miniature.height)
    livingStreet(shops,scene)
    lightStreet(shops,scene)
  }
  setPath(scene)
  shops.style.top=-headroom+'px';
  resize();
}
type Gesture = {
  pointer:number; wasSelected:boolean; id:Doll|null; fromRack:boolean; moving:boolean;
  startX:number; startY:number; camera:number; offsetX:number; offsetY:number;
  before?:[number,number]; visitor?:Resident; yardTap?:PointerEvent;
};
let drag:Gesture|null=null;
const yard=playable?furnishings(app,()=>({scene,left,curb,roadStart,roadEnd:gridEnd,scale}),()=>select(null)):null
if(playable){
  app.classList.add('live')
  get('#castDone').onclick=yard!.close
  get('#showCast').onclick=()=>{
    const show=app.dataset.tools!=='cast'
    yard!.close()
    if(show)app.dataset.tools='cast'
    get('#showCast').setAttribute('aria-expanded',String(show))
  }
}

function begin(e:PointerEvent){
  if(drag || !e.isPrimary || e.button!==0 || !app.classList.contains('ready')) return;
  const target=e.target as HTMLElement;
  outings?.interrupt(target.closest<HTMLElement>('[data-doll]')?.dataset.doll as Doll|undefined,!!target.closest('footer,#arrange,#showCast'))
  if(stage.contains(target)||target.closest('#track,.street-strip,#patrol'))stopGlide()
  // A swipe on the grid scrolls the street even when a piece is in hand.
  // Keep the original hit target because pointer capture retargets pointerup.
  if(e.pointerType==='touch'&&app.dataset.tools==='yard'&&stage.contains(target)){
    drag={pointer:e.pointerId,wasSelected:false,id:null,fromRack:false,moving:false,yardTap:e,
      startX:e.clientX,startY:e.clientY,camera:cameras[scene],offsetX:0,offsetY:0}
    stage.setPointerCapture(e.pointerId)
    return
  }
  if(yard?.press(e)||target.closest('#objects button'))return
  // The bowl can overlap another doll or the cook in a shallow row.
  // Keep the current diner selected on a tap, while still allowing a pan.
  const plate=selected&&scene==='market'&&stage.contains(target)&&!app.dataset.tools&&
    Array.from(stage.querySelectorAll('.supperDish:not(.eating)')).some(el=>{
      const r=el.getBoundingClientRect()
      return r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom
    })
  const item=plate?null:target.closest<HTMLButtonElement>('[data-doll]');
  if(!item && (!stage.contains(target) || sign.contains(target))) return;
  const id=item?.dataset.doll as Doll|undefined;
  const fromRack=rack.contains(target);
  const before=id && layouts[scene][id];
  const box=item?.getBoundingClientRect();
  drag={pointer:e.pointerId,visitor:target.closest<HTMLElement>('[data-visit]')?.dataset.visit as Resident|undefined,wasSelected:id===selected,id:id??null,fromRack,moving:false,before,
    startX:e.clientX,startY:e.clientY,camera:cameras[scene],
    offsetX:box&&!fromRack ? box.left+box.width/2-e.clientX : 0,
    offsetY:box&&!fromRack ? box.bottom-e.clientY : 0};
  if(id){
    stopWalk(id)
    act?.(id,'idle',0)
    select(id)
  }
  (item??stage).setPointerCapture(e.pointerId);
}
// Only adjust the drop, never change saved positions when the camera pans.
function clearControls(id:Doll,position=layouts[scene][id]!){
  const center=(position[0]-left)*scale;
  const radius=(id==='huye'?55:66)*scale;
  for(const control of [sign,prev,next,track,mapToggle]){
    if(!control||getComputedStyle(control).visibility==='hidden')continue
    const box=control.getBoundingClientRect();
    if(!box.width || box.top>=stage.clientHeight || center<box.left-radius || center>box.right+radius) continue;
    const limit=((box.top-7-curb)/road-.20)/.72;
    position[1]=Math.min(position[1],Math.max(0,limit));
  }
}
function streetPoint(id:Doll,x:number,y:number):[number,number]{
  const edge=Math.min(68,visible/5);
  const spot=clamp(left+x/scale,left+edge,left+visible-edge);
  const depth=clamp(((y-curb)/road-.20)/.72,0,1);
  const point:[number,number]=[spot,depth]
  clearControls(id,point)
  return point
}
function playAt(id:Doll,toy:FurnitureAction){
  const pos=layouts[scene][id]
  if(!pos)return
  const {el,kind,activate}=toy
  const b=el.getBoundingClientRect(),x=Number(el.dataset.x)
  const gap=b.width/2+48*scale
  const center=(x-left)*scale
  let face=pos[0]<x?1:-1
  if(center-gap<65*scale)face=-1
  else if(center+gap>stage.clientWidth-65*scale)face=1
  const present=()=>el.isConnected&&selected===id&&!app.dataset.tools&&
    !document.hidden&&!document.querySelector('#night[open]')&&Number(el.dataset.x)===x
  approach(id,...streetPoint(id,center-face*gap,b.bottom),()=>{
    if(!present()){playing=undefined;return}
    activate()
    const duration=1250
    act?.(id,'play',duration,face)
    // A new walk, a change of doll, editing or leaving the street cancels this turn.
    playing!.timer=window.setTimeout(()=>{
      playing=undefined
      if(!present())return
      const note=patrol?.playWith(id,kind)
      if(note)say(nodes.get(id)!,note)
    },duration)
  })
  playing={id}
}
function moveTo(id:Doll,x:number,y:number){
  seats.delete(id)
  const point=streetPoint(id,x,y)
  const dx=point[0]-(layouts[scene][id]?.[0]??point[0])
  if(dx)act?.(id,'idle',0,Math.sign(dx))
  layouts[scene][id]=point
  place(id);
}
function progress(e:PointerEvent){
  const g=drag;
  if(!g || e.pointerId!==g.pointer) return;
  if(!g.moving && Math.hypot(e.clientX-g.startX,e.clientY-g.startY)<5) return;
  g.moving=true;
  if(g.id){
    const el=nodes.get(g.id)!;
    if(!layouts[scene][g.id]){
      layouts[scene][g.id]=[left+visible/2,.5];
      place(g.id);
    }
    el.classList.add('held');
    // Keep the cutout under the pointer until its feet settle on the road.
    el.style.top=Math.round(e.clientY+(g.fromRack ? 48*scale : g.offsetY)-el.offsetHeight)+'px';
    el.style.left=Math.round(e.clientX+g.offsetX-el.offsetWidth/2)+'px';
    rack.classList.toggle('returning',!playable&&e.clientY>=curb+road);
  } else {
    stage.classList.add('panning');
    pan(g.camera+(g.startX-e.clientX)/scale);
  }
}
function choose(id:Doll){
  select(id);
  const pos=layouts[scene][id];
  if(!pos){
    const lanes=[.50,.32,.66,.18,.81];
    const best=lanes.map(r=>left+r*visible).sort((a,b)=>clearance(b)-clearance(a))[0];
    layouts[scene][id]= [best,.67]; clearControls(id); place(id); remember();
  }else if(pos[0]<left+60 || pos[0]>left+visible-60) pan(pos[0]);
}
function clearance(x:number) {
  return Math.min(width,...Object.values(layouts[scene]).map(p=>Math.abs(p[0]-x)));
}
function greetNeighbour(id:Doll,jump=true){
  if(!playable)return
  const pos=layouts[scene][id]!
  for(const {id:local,scene:dist} of residents){
    if(dist!==scene)continue
    const el=get<HTMLElement>('[data-visit="'+local+'"]')
    const box=el.getBoundingClientRect(),dx=box.left+box.width/2-(pos[0]-left)*scale
    if(!box.width||Math.hypot(dx,feet(pos[1])-box.bottom)>132*scale)continue
    el.dataset.face=dx>0?'left':'right'
    hello(el,local)
    act?.(id,'greet',1150,Math.sign(dx)||1)
    return
  }
  for(const key of ids){
    const other=layouts[scene][key]
    if(id===key||!other||Math.hypot(other[0]-pos[0],(other[1]-pos[1])*road/scale)>126)continue
    const side=other[0]<pos[0]?-1:1
    act?.(id,'greet',980,side)
    if(!seats.has(key)&&!journeys.has(key))act?.(key,'greet',1220,-side)
    return
  }
  if(jump)act?.(id,'jump',570)
}
function converse(id:Resident){
  const shop=get<HTMLElement>('[data-visit="'+id+'"]')
  const b=shop.getBoundingClientRect()
  const near=selected
  if(near&&!seats.has(near)){
    const target=clamp(b.left+b.width/2+(b.left>innerWidth/2?-102:102)*scale,56*scale,innerWidth-56*scale)
    const dx=b.left+b.width/2-(layouts[scene][near]![0]-left)*scale
    const far=Math.abs((layouts[scene][near]![0]-left)*scale-target)>90*scale
    shop.dataset.face=(far?target<b.left+b.width/2:dx>0)?'left':'right'
    if(far){
      approach(near,left+target/scale,.25,()=>act?.(near,'greet',900,target<b.left+b.width/2?1:-1))
      remember()
    }else {stopWalk(near);act?.(near,'greet',900,Math.sign(dx)||1)}
  }
  shop.dataset.talk='true'
  visit?.(id)
  document.querySelector('#night')?.addEventListener('close',()=>{delete shop.dataset.talk;delete shop.dataset.face},{once:true})
}
function finish(e?:PointerEvent){
  const g=drag;
  if(!g || (e && e.pointerId!==g.pointer)) return;
  drag=null;
  const touched=e&&(!g.id||g.wasSelected)&&!g.moving&&!app.dataset.tools?yard?.actionAt(e.clientX,e.clientY):undefined
  rack.classList.remove('returning'); stage.classList.remove('panning');
  if(!e || e.type==='pointercancel'){
    if(g.id){
      if(g.before) layouts[scene][g.id]=g.before; else delete layouts[scene][g.id];
    }else pan(g.camera);
  }else if(g.yardTap&&!g.moving){
    yard?.press(g.yardTap)
    return
  }else if(!g.id&&!g.moving&&selected&&!app.dataset.tools&&sit(selected,e.clientX,e.clientY)){
    return
  }else if(touched&&selected&&playful(touched.kind)){
    playAt(selected,touched)
    return
  }else if(g.visitor&&!g.moving){
    converse(g.visitor)
    return
  }else if(g.id){
    if(!g.moving){
      if(playable&&g.fromRack&&g.before&&g.wasSelected){
        delete layouts[scene][g.id];select(null)
      }else {
        choose(g.id)
        const excited=(patrol?.bond(g.id)??0)>=8
        act?.(g.id,excited?'play':'jump',excited?1480:640)
      }
    }
    else if(sit(g.id,e.clientX,e.clientY)||sit(g.id,e.clientX+g.offsetX,e.clientY+g.offsetY)){
      nodes.get(g.id)!.classList.remove('held')
      return
    }
    else if(playable&&e.clientY>=curb+road){
      if(g.before)layouts[scene][g.id]=g.before
      else {delete layouts[scene][g.id];select(null)}
    }
    else if(e.clientY>=curb+road){
      if(g.fromRack && g.before) layouts[scene][g.id]=g.before;
      else delete layouts[scene][g.id];
      select(null);
    }else {
      moveTo(g.id,e.clientX+g.offsetX,e.clientY+(g.fromRack ? 48*scale : g.offsetY))
      greetNeighbour(g.id)
    }
  }else if(!g.moving&&playable&&!app.dataset.tools&&(touched||touchPlant(stage,e.clientX,e.clientY))){
    touched?.activate()
    if(selected&&!seats.has(selected)&&!journeys.has(selected))act?.(selected,'greet')
  }else if(!g.moving && selected && e.clientY>=curb-40 && e.clientY<curb+road) {
    const walker=selected
    approach(walker,...streetPoint(walker,e.clientX,e.clientY),()=>{
      if(playable&&selected===walker&&!drag&&!app.dataset.tools&&!seats.has(walker)&&!document.querySelector('#night[open]'))greetNeighbour(walker,false)
    })
  }else if(!g.moving)select(null)
  if(g.id){
    nodes.get(g.id)!.classList.remove('held'); place(g.id);
  }
  remember();
}

for(const id of ids){
  const node=document.createElement('button');
  node.className='doll'; node.dataset.doll=id;
  node.setAttribute('aria-label',dolls[id]);
  node.innerHTML=`<img draggable="false" alt="" src="${source(id)}">`;
  node.hidden=true;
  nodes.set(id,node); cast.append(node);
  for(const target of [node,get(`#rack [data-doll="${id}"]`)]){
    target.onclick=e=>{
      if(e.detail!==0)return
      if(playable&&selected===id&&rack.contains(target)&&layouts[scene][id]){
        delete layouts[scene][id];place(id);select(null);remember()
      }else choose(id)
    };
  }
}
app.addEventListener('pointerdown',begin);
app.addEventListener('pointermove',progress);
app.addEventListener('pointerup',finish);
app.addEventListener('pointercancel',finish);
window.addEventListener('blur',()=>finish());
stage.onwheel=e=>{
  if(drag || e.ctrlKey) return;
  e.preventDefault();
  pan(cameras[scene]+(e.deltaX || e.deltaY)*(e.deltaMode ? 16 : 1)/scale);
};
function slide(dir:number){
  if(drag)return
  glideTo((glide?destinationX:cameras[scene])+dir*visible*.55)
}
function glideTo(x:number){
  const start=cameras[scene]
  destinationX=clamp(x,visible/2,width-visible/2)
  stopGlide()
  if(!playable||matchMedia('(prefers-reduced-motion: reduce)').matches){pan(destinationX);return}
  const began=performance.now()
  const duration=clamp(800*Math.abs(destinationX-start)/visible+280,320,950)
  function step(now:number){
    const t=clamp((now-began)/duration,0,1)
    pan(start+(destinationX-start)*(t*t*(3-2*t)),true)
    glide=t<1?requestAnimationFrame(step):0
  }
  glide=requestAnimationFrame(step)
}
prev.onclick=()=>slide(-1); next.onclick=()=>slide(1);
window.addEventListener('keydown',e=>{
  if(params.has('poses')||document.querySelector('#night[open]'))return;
  if(e.key==='Escape'){
    if(mapToggle?.getAttribute('aria-expanded')==='true'&&!app.dataset.tools){
      mapToggle.click()
      mapToggle.focus({preventScroll:true})
      return
    }
    finish();yard?.close();select(null);return
  }
  if(e.target===scrubber||!e.key.startsWith('Arrow') || drag || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault();
  const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
  const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
  const pos=selected && layouts[scene][selected];
  if(selected && pos){
    if(!dx&&!dy)return
    const point:[number,number]=[clamp(pos[0]+dx*38,60,width-60),clamp(pos[1]+dy*.16,0,1)]
    if(point[0]<left+60 || point[0]>left+visible-60) glideTo(point[0])
    clearControls(selected,point)
    approach(selected,...point)
  }else pan(cameras[scene]+dx*65);
});
sign.onclick=()=>{
  if(drag)return
  const id=playable?selected:null
  changeStreet(playable)
  if(id){
    layouts[scene][id]=[gates[scene]+(scene==='market'?-42:145),.48]
    select(id);place(id);remember()
  }
}
function changeStreet(viaPath=false){
  outings?.interrupt(undefined,true)
  if(selected)stopWalk(selected)
  scene=scene==='market'?'landmarks':'market';
  const url=new URL(location.href);
  url.searchParams.set('street',scene);
  if(viaPath){
    cameras[scene]=gates[scene]
    url.searchParams.set('entry','temple')
  }
  else url.searchParams.delete('entry')
  history.replaceState(null,'',url);
  show();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    stage.animate([{opacity:.35},{opacity:1}],{duration:320,easing:'ease-out'});
};
if(!playable)get('#reset').onclick=()=>{
  finish();yard?.close(); layouts[scene]=initial(scene); cameras[scene]=centre[scene];
  select(null);resize();remember();
};
let setPath:(scene:District)=>void
async function start(){
  try{
    const pathCanvas=get<HTMLCanvasElement>('#passage canvas')
    const [paint]=await Promise.all([preparePath(pathCanvas),loadScenery(),...[...app.querySelectorAll<HTMLImageElement>('img[src]')].map(im=>decodeSheet(im))]);
    setPath=paint
    for(const node of nodes.values()){
      const image=node.querySelector('img')!;
      node.dataset.ratio=String(image.naturalWidth/image.naturalHeight);
      node.style.aspectRatio=image.naturalWidth+' / '+image.naturalHeight;
    }
    if (previousFox) await (await import('./fox')).mountFoxEyes(app);
    const chapter=playable?await import('../patrol/main'):null
    show();
    const destination=residents.find(r=>r.id===params.get('entry'))
    if(playable&&destination?.scene===scene)pan(destination.id==='yue-lao'?gates.market:destination.x)
    let size=stage.clientWidth+','+stage.clientHeight
    new ResizeObserver(()=>{
      const next=stage.clientWidth+','+stage.clientHeight
      if(next!==size){size=next;resize()}
    }).observe(stage);
    if(playable){
      const {mount}=chapter!
      patrol=mount(get('#patrol'),()=>selected, (market,hero)=>{
        if((scene==='market')!==market)changeStreet()
        if(hero)choose(hero)
      },()=>dining?.render(true),yard!,()=>scale,(x,table)=>table?focusKitchen(x,true):glideTo(x))
      visit=patrol.visit
      yard!.onPlace(patrol.recordPiece)
      recordStreet()
      dining=diningRoom(stage,patrol.kitchen,focusKitchen,yard!.tables,()=>scale,()=>{
        patrol!.save()
        patrol!.walk.refresh()
      })
      yard!.onLayout(dining.layout)
      dining.layout()
      dining.render(scene==='market'&&patrol.kitchen.orders.length>0&&(!destination||destination.id==='zaojun'||isCook(destination.id)))
      clock(app)
      act=life(stage,nodes,()=>({lane:road/scale,paused:!!drag,dolls:layouts[scene],orders:patrol!.kitchen.orders}))
      outings=companions({
        app,nodes,seats,taken,walk:approach,stop:stopWalk,moving:id=>journeys.has(id),place,act,bond:patrol.bond,encounter:patrol.encounter,
        view:()=>({scene,positions:layouts[scene],left,scale,selected,curb,road,busy:!!drag||!!glide})
      })
      get('#arrange').addEventListener('click',()=>{
        ids.forEach(stopWalk)
        seats.clear()
        ids.forEach(id=>{act?.(id,'idle',0);place(id)})
      })
    }
    app.classList.add('ready');
  }catch(error){
    console.error(error);
    notice.innerHTML='街景載入失敗　<a href="">重新載入</a>';
  }
}
if(params.has('poses'))void import('./poseBook').then(m=>m.openBook(app))
else void start();
