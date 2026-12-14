import {diningTime} from './dollMotion'
import {art} from './scenery'
import {timberPrint} from './ink'
import {dolls,ids,residents,districts,isCook} from './maps'
import {puppet,rigReady,shortMotion,type Action} from './puppet'
import {drawSpirit} from '../patrol/spiritMotion'
import {spirits} from '../patrol/album'
import {locations} from '../patrol/rules'
import './poseBook.css'
import '../patrol/binding.css'

type Motion=Action|'vanish'|'charge'
const labels:Record<Motion,string>={
  idle:'待機呼吸',walk:'走路',jump:'開心跳躍',lift:'被提起',rest:'坐著休息',eat:'用餐',
  greet:'打招呼',talk:'交談',cast:'施術',hurt:'受擊',level:'升級慶祝',play:'歡跳招手',nap:'打盹',
  cook:'做菜',vanish:'消散',charge:'蓄力'
}
const span:Record<Motion,number>={
  idle:2.464,walk:.52,jump:.64,lift:1.57,rest:2.464,eat:diningTime/1000,greet:1.15,
  talk:2.1,cast:.32,hurt:.27,level:.55,play:1.5,nap:4.3,cook:1.57,vanish:.31,charge:1.85
}
type Entry={id:string,name:string,note:string,actions:Motion[],spirit?:number}
const roster:Entry[][]=[
  ids.map(id=>({id,name:dolls[id],note:id==='huye'?'大街夥伴':id==='fox'?'夜巡紙偶　・　鬼火':'夜巡紙偶　・　符札',
    actions:id==='huye'?['idle','walk','jump','lift','rest','eat','greet','nap']:
      ['idle','walk','jump','lift','rest','eat','greet','cast','hurt','level']})),
  [...residents.map(({id,name,scene,label}):Entry=>{
    const actions:Motion[]=['idle','talk']
    if(['bookseller','fruit-seller','boatman','mazu'].includes(id))actions.push('walk')
    if(id==='boatman'||id==='fruit-seller')actions.push('rest')
    if(id==='boatman')actions.push('eat')
    if(isCook(id))actions.push('cook')
    return {id,name,note:districts[scene]+'　・　'+label,actions}
  }),{id:'tudigong',name:'土地公',note:'夜巡　・　行商',actions:['idle']}],
  spirits.map((name,i)=>({id:'spirit'+i,name,note:locations[i>=12?i-12:Math.floor(i/4)]+(i%4===3?'　・　首領':''),
    actions:(i<12?i%4===1:i===14)?['idle','walk','charge','hurt','vanish']:['idle','walk','hurt','vanish'],spirit:i}))
]
const gapAfter=(a:Motion)=>['jump','greet','cast','hurt','level','vanish','eat'].includes(a)?.66:0
const cache=new Map<string,HTMLImageElement>()
// Width may be available from the WebP header before the pixels are ready.
// Only build a permanent paper rig once its sheet has finished decoding.
const decoded=new WeakSet<HTMLImageElement>()
function sheet(key:string){
  if(!cache.has(key)){
    const img=new Image()
    img.src=key==='atlas'?import.meta.env.BASE_URL+'art/patrol/spirits.png':art(key)
    cache.set(key,img)
    void img.decode().then(()=>decoded.add(img)).catch(()=>{if(img.complete&&img.naturalWidth)decoded.add(img)})
  }
  return cache.get(key)!
}
function paint(cv:HTMLCanvasElement,actor:Entry,a:Motion,t:number,look:number){
  const seated=a==='rest'||a==='eat'
  const key=seated&&['miko','fox'].includes(actor.id)?actor.id+'-sit':actor.id
  const im=sheet(actor.spirit===undefined?key:'atlas')
  if(!decoded.has(im))return
  const c=cv.getContext('2d')!
  const gap=gapAfter(a)
  const time=t%(span[a]+gap)
  const phase=Math.min(1,time/span[a])
  c.setTransform(cv.width/400,0,0,cv.height/356,0,0)
  c.clearRect(0,0,400,356)
  const tiger=actor.id==='huye',h=tiger?198:242
  const floor=313
  c.fillStyle='#7c4e292b'
  c.beginPath();c.ellipse(200,floor,70,10,0,0,Math.PI*2);c.fill()
  if(actor.spirit!==undefined){
    const i=actor.spirit
    c.save()
    c.translate(200,197);c.scale(look,1)
    drawSpirit(c,im,i>=12?i-12:Math.floor(i/4),{
      x:0,y:0,id:i,kind:i>=12?4:i%4,age:t,cool:a==='charge'?5:0,
      flash:a==='hurt'?.13*(1-phase):0,gait:a==='walk'?t*12:0
    },264,a==='vanish'?phase:0,true)
    c.restore()
    return
  }
  if(seated){
    const stool=sheet('round-stool')
    if(decoded.has(stool))c.drawImage(timberPrint(stool),145,223,110,94)
  }
  const foot=seated?(tiger?244:277):floor
  if(a==='level'||a==='cast'){
    const rise=Math.sin(Math.PI*phase)
    c.save()
    c.translate(200+(a==='cast'?look*105:0),foot-h*.56)
    c.fillStyle='#d99934';c.globalAlpha=rise
    for(let i=0;i<7;i++){
      c.rotate(Math.PI*2/7)
      const d=(a==='cast'?38:115)+phase*40
      c.beginPath();c.moveTo(-4,d);c.lineTo(0,d-11);c.lineTo(4,d);c.lineTo(0,d+11);c.fill()
    }
    c.restore()
  }
  puppet(c,key,im,200,foot,seated?h*.88:h,t+.7,{action:a as Action,phase,look,preview:true,dish:a==='eat'?sheet('danzi'):undefined})
}

export function openBook(app:HTMLElement){
  const url=new URL(location.href)
  const first=roster.flat().find(r=>r.id===url.searchParams.get('poses'))??roster[0][0]
  let actor=first,action:Motion=actor.actions.find(a=>a===url.searchParams.get('pose'))??'idle'
  let look=url.searchParams.get('face')==='left'?-1:1
  let playing=!shortMotion.matches,elapsed=playing?0:span[action]*.5,prev=performance.now()
  document.title='角色動作集｜府城夜巡'
  app.className='proof ready'
  app.innerHTML=`<main id="proof">
    <div class="proofHead"><a id="exitBook">← 回街上</a><strong>角色動作集</strong><small>府城夜巡</small></div>
    <div class="binding">
      <section class="plate">
        <div class="portraitName"><b></b><small></small></div>
        <div class="proofStage"><div class="set" aria-hidden="true"><img src="${art('sakura')}"><img src="${art('redgate')}"></div><canvas width="800" height="712"></canvas></div>
        <div class="proofControls"><button data-turn="-1">左前</button><strong></strong><button data-turn="1">右前</button></div>
        <div class="proofTime"><button id="toggle"></button><input type="range" min="0" max="1000" aria-label="動作進度"><button id="again">重播</button></div>
      </section>
      <section class="proofList">
        <div class="tabs">${['紙偶','街坊與神明','紙妖'].map((n,i)=>'<button data-group="'+i+'">'+n+'</button>').join('')}</div>
        <div class="proofNames"></div><div class="studies"></div>
      </section>
    </div>
  </main>`
  const q=<T extends HTMLElement=HTMLElement>(s:string)=>app.querySelector<T>(s)!
  const main=q<HTMLCanvasElement>('.proofStage canvas'),range=q<HTMLInputElement>('input')
  const back=new URL(url)
  for(const k of ['poses','pose','face'])back.searchParams.delete(k)
  q<HTMLAnchorElement>('#exitBook').href=back.href
  let studies:HTMLCanvasElement[]=[]
  function playback(){
    q('#toggle').textContent=playing?'暫停':'播放'
    prev=performance.now()
  }
  function update(){
    q('.proofControls strong').textContent=labels[action]
    for(const b of app.querySelectorAll<HTMLElement>('[data-turn]'))b.setAttribute('aria-pressed',String(Number(b.dataset.turn)===look))
    for(const b of app.querySelectorAll<HTMLElement>('[data-pose]'))b.setAttribute('aria-pressed',String(b.dataset.pose===action))
    url.searchParams.set('poses',actor.id)
    url.searchParams.set('pose',action)
    url.searchParams.set('face',look>0?'right':'left')
    history.replaceState(null,'',url)
    playback()
  }
  function list(){
    const group=roster.findIndex(g=>g.includes(actor))
    for(const b of app.querySelectorAll<HTMLElement>('[data-group]'))b.setAttribute('aria-pressed',String(Number(b.dataset.group)===group))
    q('.portraitName b').textContent=actor.name
    q('.portraitName small').textContent=actor.note
    q('.proofNames').innerHTML=roster[group].map(r=>'<button data-role="'+r.id+'" aria-pressed="'+(actor===r)+'">'+r.name+'</button>').join('')
    q('.studies').innerHTML=actor.actions.map(a=>'<button data-pose="'+a+'"><canvas width="256" height="228"></canvas>'+labels[a]+'</button>').join('')
    studies=[...app.querySelectorAll<HTMLCanvasElement>('.studies canvas')]
    update()
  }
  app.onclick=e=>{
    const b=(e.target as HTMLElement).closest('button')
    if(!b)return
    const d=b.dataset
    if(d.group||d.role){
      actor=d.group?roster[Number(d.group)][0]:roster.flat().find(r=>r.id===d.role)!
      if(!actor.actions.includes(action))action='idle'
      elapsed=playing?0:span[action]*.5
      list()
    }else if(d.turn)look=Number(d.turn)
    else if(d.pose){action=d.pose as Motion;elapsed=playing?0:span[action]*.5}
    else if(b.id==='toggle')playing=!playing
    else if(b.id==='again'){playing=true;elapsed=0}
    update()
  }
  range.oninput=()=>{playing=false;elapsed=span[action]*range.valueAsNumber/1000;playback()}
  let lastPaint=''
  function tick(now:number){
    requestAnimationFrame(tick)
    if(now-prev<33)return
    if(playing)elapsed+=Math.min(.1,(now-prev)/1000)
    prev=now
    const frame=[actor.id,action,look,elapsed].join('/')
    if(!playing&&frame===lastPaint)return
    lastPaint=''
    const pause=gapAfter(action)
    range.value=String(Math.min(1,elapsed%(span[action]+pause)/span[action])*1000)
    paint(main,actor,action,elapsed,look)
    studies.forEach((cv,i)=>{
      const a=actor.actions[i]
      paint(cv,actor,a,playing||action===a?elapsed:.45*span[a],look)
    })
    if(!playing&&rigReady(actor.id)&&[...cache.values()].every(im=>decoded.has(im)))lastPaint=frame
  }
  list()
  requestAnimationFrame(tick)
}
