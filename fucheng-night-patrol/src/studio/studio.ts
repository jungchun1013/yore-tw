import reel from './tour.mp4'
import webm from './tour.webm'
import { load, board, asset } from './paint'
import { prints } from '../patrol/festivalArt'
import { fps } from './run'
import { evolutions,evoEffects,weaponIds,mate,names } from './rules'
import { setSound,sfx,unlockAudio } from '../core/audio'
import { Take,maps,groups,scenes,enemies } from './film'
import { screen } from './screen'

const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const canvas=$<HTMLCanvasElement>('cv'),time=$<HTMLInputElement>('time'),player=screen(canvas)
const tabs=$('tabs'),cuts=$('cuts')
const current=[0,0,0],thumbs:string[]=[]
let group=0,clip=scenes[0],frame=0,marks:number[]=[]
let dodge=true,night=false,close=false,level=1
let playing=!matchMedia('(prefers-reduced-motion:reduce)').matches,auto=false,slow=false,sound=false
let last=0,carry=0
const sec=(n:number)=>(n/fps).toFixed(2)
const press=(el:Element,on:boolean)=>el.setAttribute('aria-pressed',String(on))
function button(text:string,run:()=>void){
  const b=document.createElement('button')
  b.textContent=text
  b.onclick=run
  return b
}
function select(id:string,labels:string[],index:number,pick:(i:number)=>void){
  const parent=$(id)
  parent.replaceChildren(...labels.map((label,i)=>{
    const b=button(label,()=>{
      pick(i)
      const selected=parent.children[i]
      if(selected instanceof HTMLButtonElement)selected.focus({preventScroll:true})
    })
    press(b,i===index)
    return b
  }))
}
function locationImage(i:number){
  if(!thumbs[i]){
    const paper=board(Math.min(i,2),i===1?0:i>=3?i-2:-1)
    const cv=document.createElement('canvas')
    cv.width=308;cv.height=112
    const ctx=cv.getContext('2d')!
    ctx.imageSmoothingQuality='high'
    const h=[128,192,139,120,120,120,146,120,120][i]
    const center=i===6?748:i===2?827:540
    ctx.drawImage(paper,2*center-h*2.75,0,h*5.5,h*2,0,0,308,112)
    thumbs[i]=cv.toDataURL()
    paper.width=paper.height=0
  }
  const img=new Image()
  img.alt='';img.src=thumbs[i]
  return img
}
function weaponImage(i:number){
  const id=weaponIds[i],icon=document.createElement('span')
  icon.className='icon'
  const flight=id===0||id===4
  const url=prints[id]||asset(flight?'flight':'charms')
  icon.style.backgroundImage='url("'+url+'")'
  icon.style.backgroundSize=prints[id]?'contain':flight?'200% 200%':'400% 300%'
  icon.style.backgroundPosition=prints[id]?'center':flight?(id?'100% 0':'0 0'):(id%4*100/3)+'% 0'
  return icon
}
function categories(){
  select('groups',['場景機關','紙妖與首領','武器試映'],group,i=>choose(i,current[i]))
  const items=group===0?maps:group===1?maps.slice(0,3):groups[2].map(c=>c.title)
  tabs.classList.toggle('short',group===1)
  select('tabs',items,group===2?current[group]:clip.map,i=>choose(group,group===1?enemies.findIndex(e=>e.map===i):i))
  Array.from(tabs.children).forEach((b,i)=>b.prepend(group===2?weaponImage(i):locationImage(i)))
}
function options(){
  select('action',group===2?[]:[clip.map===4?'入圈':'原地','閃避'],+dodge,i=>{dodge=!!i;refresh()})
  select('light',clip.map<3?['日景','夜景']:[],+night,i=>{night=!!i;refresh()})
  select('lens',['全景','近景'],+close,i=>{
    close=!!i
    $('stage').classList.toggle('close',close)
    Array.from($('lens').children).forEach((el,j)=>press(el,i===j))
  })
  if(group===2){
    select('menu',['Lv. 1','2','3','4','5','6','進化'],level-1,i=>{level=i+1;refresh()})
  }else if(group===1){
    const local=enemies.filter(c=>c.map===clip.map)
    select('menu',local.map(c=>c.title),local.indexOf(clip),i=>choose(group,enemies.indexOf(local[i])))
  }else $('menu').replaceChildren()
}
function describe(){
  const i=current[group],evo=group===2&&level===7
  $('location').textContent=maps[clip.map]+'　／　'+(group===2?'武器':group===1?(clip.kind===3?'首領':'紙妖'):clip.map<3?'主線':'副本')
  $('index').textContent=String(i+1).padStart(2,'0')+' / '+String(groups[group].length).padStart(2,'0')
  $('title').textContent=evo?evolutions[i]:clip.title
  $('detail').textContent=evo?evoEffects[i]:clip.detail
  $('lead').textContent=group===2?'合成':'閃避'
  $('tip').textContent=group===2?clip.title+' ＋ '+names[mate(clip.weapon!)]+' → '+evolutions[i]:clip.tip
  canvas.setAttribute('aria-label',maps[clip.map]+'・'+$('title').textContent)
  const link=document.querySelector('header a')!
  const url=new URL(link.getAttribute('href')!,location.href)
  url.search=new URLSearchParams({scene:String(clip.kind===4&&clip.map===0?9:clip.map),weapon:String(clip.weapon??0),level:String(group===2?level:1),night:night?'1':'0'}).toString()
  link.setAttribute('href',url.href)
}
// Find cue points in the actual unavoided take. Both takes use that clock, so
// switching between them at the impact frame compares identical attack phases.
function cues(){
  if(group===2)return [24,90,174]
  const ref=new Take(clip,false,level,night)
  let launch=0,hit=0
  while(ref.frame<clip.length-1){
    ref.advance()
    if(!launch&&ref.r.strikes.some(a=>a.delay<=0))launch=ref.frame
    if(ref.r.contactNotice){hit=ref.frame;break}
  }
  const rush=clip.kind===1||clip.kind===4&&clip.map!==0
  const start=launch||(rush?41:hit-9)
  return [Math.max(1,start-(rush?12:clip.kind===0?20:17)),start+1,Math.min(clip.length-1,hit+4)]
}
function bookmarks(){
  marks=cues()
  const labels=group===2?['起手','連擊','後段']:clip.kind===0?['追擊','逼近',dodge?'閃開':'接觸']:['預告','發動',dodge?'閃開':'命中']
  cuts.replaceChildren(...marks.map((n,i)=>{
    const take=player.seek(n)
    const img=new Image(),stamp=document.createElement('canvas')
    stamp.width=190;stamp.height=100
    const x=take.r.pos.x,y=take.r.pos.y
    const origin=clip.weapon!==undefined?310:clip.map===0&&clip.kind===undefined&&i<2?174:y-36
    const w=clip.map===2||clip.map===6||clip.weapon!==undefined?690:410
    const cx=take.actor&&clip.kind!==3?(x+take.actor.x)/2:x
    const sx=Math.max(0,Math.min(1080-w,cx-w/2)),sy=Math.max(0,Math.min(610-w/1.9,origin-w/3.8))
    const k=canvas.width/1080
    stamp.getContext('2d')!.drawImage(canvas,sx*k,sy*k,w*k,w*k/1.9,0,0,190,100)
    img.src=stamp.toDataURL();img.alt=''
    const b=button('',()=>jump(n)),name=document.createElement('b'),at=document.createElement('small')
    name.textContent=labels[i];at.textContent=sec(n)+' s'
    b.append(img,name,at)
    return b
  }))
}
function draw(n:number,audio=false){
  frame=Math.max(0,Math.min(clip.length-1,n))
  const take=player.seek(frame,audio&&sound?t=>t.r.events.forEach(sfx):undefined)
  canvas.style.transformOrigin=take.r.pos.x/10.8+'% '+(take.r.pos.y-42)/6.1+'%'
  time.value=String(frame)
  $('readout').textContent=sec(frame)+' / '+sec(clip.length)+' s'
  const active=frame>=marks[2]?2:frame>=marks[1]?1:frame>=marks[0]?0:-1
  Array.from(cuts.children).forEach((el,i)=>el.setAttribute('aria-current',String(i===active)))
}
function refresh(){
  options();describe()
  player.reset(clip,dodge,level,night)
  bookmarks();draw(frame)
  last=performance.now();carry=0
}
function play(on:boolean){
  playing=on
  $('toggle').textContent=playing?'暫停':'播放'
  last=performance.now();carry=0
}
function jump(n:number){play(false);draw(n)}
function choose(g:number,i:number,start=true){
  group=g;current[g]=i;clip=groups[g][i];frame=0
  time.max=String(clip.length-1)
  categories();refresh();play(start)
}
function step(dir:number){
  const len=groups[group].length
  choose(group,(current[group]+dir+len)%len)
}
function replay(){draw(0);play(true)}
function loop(now:number){
  if(playing&&!document.hidden){
    carry+=Math.min(.2,Math.max(0,now-last)/1000)*fps*(slow?.5:1)
    if(carry>=1){
      const delta=Math.floor(carry)
      carry-=delta
      if(frame+delta>=clip.length){
        if(auto)step(1)
        else draw(0)
      }else draw(frame+delta,true)
    }
  }
  last=now
  requestAnimationFrame(loop)
}
load().then(()=>{
  choose(0,0,playing)
  $('wait').hidden=true
  $('toggle').onclick=canvas.onclick=()=>play(!playing)
  $('again').onclick=replay
  $('back').onclick=()=>jump(frame-1)
  $('forward').onclick=()=>jump(frame+1)
  $('next').onclick=()=>step(1)
  $('prev').onclick=()=>step(-1)
  $('slow').onclick=()=>{slow=!slow;press($('slow'),slow);$('slow').textContent=slow?'0.5×':'慢放'}
  $('sound').onclick=()=>{sound=!sound;if(sound)unlockAudio();setSound(sound);press($('sound'),sound)}
  $('auto').onclick=()=>{auto=!auto;press($('auto'),auto);if(auto)play(true)}
  time.oninput=()=>jump(Number(time.value))
  const movie=$<HTMLDialogElement>('movie'),video=movie.querySelector('video')!
  movie.querySelector('a')!.href=reel
  let resume=false
  $('film').onclick=()=>{
    resume=playing;play(false)
    movie.showModal()
    if(!video.src)video.src=video.canPlayType('video/mp4; codecs="avc1.640020"')?reel:webm
    video.currentTime=0
    video.play().catch(()=>{ /* Native controls remain available. */ })
  }
  $('close').onclick=()=>movie.close()
  movie.onclose=()=>{video.pause();play(resume)}
  document.addEventListener('keydown',e=>{
    if(movie.open)return
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='Space')play(!playing)
    else if(e.code==='KeyR')replay()
    else if(e.code==='ArrowLeft'||e.code==='ArrowRight')jump(frame+(e.code==='ArrowLeft'?-1:1))
    else return
    e.preventDefault()
  })
  new ResizeObserver(()=>draw(frame)).observe(canvas)
  requestAnimationFrame(loop)
}).catch(err=>{$('wait').textContent='載入失敗，請重新整理';console.error(err)})
