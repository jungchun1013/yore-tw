import {synth,musicOutput,chime as bell} from './scoreSynth'

type Track='street'|'patrol'
let enabled=false,started=false,record=false,usingSynth=false
type Scene='street'|'patrol'
let scene:Scene='street'
let preview:Track|undefined,current:Track|undefined
let player:HTMLAudioElement
const volume=.75
let output:GainNode|undefined,fade=0
let request=0
const positions:Record<Track,number>={street:0,patrol:0}

function desired():Track|undefined{
  if(!enabled||!started||document.hidden)return
  return preview??(scene==='patrol'||record?'patrol':'street')
}

function status(){
  const active=usingSynth?undefined:player&&!player.paused&&player.readyState>=2?current:undefined
  document.querySelectorAll<HTMLElement>('[data-listen]').forEach(el=>{
    const on=el.dataset.listen===active
    el.classList.toggle('sounding',on)
    el.setAttribute('aria-pressed',String(on))
  })
}

function level(value:number){
  if(output)output.gain.value=value
  else player.volume=value
}
function stopFade(){
  cancelAnimationFrame(fade)
  fade=0
  level(volume)
}
function sync(restart=false){
  const track=desired()
  // Input also calls sync to unlock audio. Don't cut a transition short.
  if(fade){
    if(track&&!restart)return
    stopFade()
  }
  if(usingSynth){synth(track);return}
  if(!track){
    ++request
    player.pause()
    status()
    return
  }
  if(current!==track){
    if(current&&Number.isFinite(player.currentTime))positions[current]=player.currentTime
    current=track
    player.src=import.meta.env.BASE_URL+'music/'+track+'.mp3'
    if(!restart&&positions[track]>0)player.currentTime=positions[track]
  }else if(restart)player.currentTime=0
  else if(!player.paused&&!player.error)return

  const id=++request
  // Keep one media element across scene changes. Start it synchronously
  // inside a gesture, including a touch release on iOS.
  player.play().then(status).catch(()=>{
    if(id!==request||desired()!==track)return
    player.pause()
    usingSynth=true
    output=musicOutput()
    level(volume)
    synth(track)
    status()
  })
}
function begin(){
  if(!enabled||document.hidden)return
  if(!started){
    started=true
    try{
      const session=(navigator as Navigator & {audioSession?:{type:string}}).audioSession
      if(session)session.type='playback'
    }catch{/* browsers without a selectable audio route */}
    // iOS may ignore HTMLMediaElement.volume. Route through a music-only gain.
    if(player.volume!==volume){
      const bus=musicOutput()
      if(bus){
        const ctx=bus.context as AudioContext
        ctx.createMediaElementSource(player).connect(bus)
        output=bus
        level(volume)
      }
    }
  }
  sync()
}
export function openScore(sound:boolean){
  enabled=sound
  player=new Audio()
  player.volume=volume
  player.loop=true
  player.preload='auto'
  player.setAttribute('playsinline','')
  player.addEventListener('playing',status)
  player.addEventListener('pause',status)
  for(const event of ['pointerup','touchend','click','keydown'])window.addEventListener(event,begin,{capture:true,passive:true})
  document.addEventListener('visibilitychange',()=>sync())
  window.addEventListener('pageshow',()=>sync())
}
export function scoreSound(on:boolean){
  enabled=on
  if(on)begin()
  else sync()
}
export function scoreScene(next:Scene,leavingResult=false){
  if(scene===next&&!leavingResult){status();return}
  if(fade)stopFade()
  scene=next
  if(leavingResult&&desired()&&(usingSynth||!player.paused)){
    const start=performance.now()
    function lower(now:number){
      const t=Math.min(1,Math.max(0,(now-start)/1000))
      level(volume*(1-t))
      if(t<1){fade=requestAnimationFrame(lower);return}
      fade=0
      sync()
      const end=now
      function raise(time:number){
        const fraction=Math.min(1,(time-end)/400)
        level(volume*fraction)
        fade=fraction<1?requestAnimationFrame(raise):0
      }
      fade=requestAnimationFrame(raise)
    }
    fade=requestAnimationFrame(lower)
    return
  }
  sync()
  status()
}
export function audition(track?:Track){
  preview=track
  if(track&&usingSynth){synth();usingSynth=false}
  sync(!!track)
}
export function previewRecord(){
  record=!record;sync()
  return record
}
export function chime(step:number){
  if(enabled)bell(step)
}
