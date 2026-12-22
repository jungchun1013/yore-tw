import {nightDifficulty,tours,type Mode} from './outings'
import {bestTimes,bondOf,finishChapter,firstPlay,marks,mealsTaken,readProgress,reached,stages,stampCount,stampTotal,unlocked,type PlayHistory} from './journey'
import {banners} from './sights'
import {firstWalk} from './firstWalk'
import {prints,portraits} from './festivalArt'
import {practice,readPractice,fees,favors,weaponIds,isWeapon,mate,supply} from './rules'
import {confidences} from './conversations'
import {shortMotion,toggleMotion} from '../theatre/puppet'
import {audition,scoreScene,scoreSound,openScore} from '../theatre/score'
import {lightName,nextLight} from '../theatre/daylight'
import './patrol.css'
import './cutPaper.css'
import './journey.css'
import {choiceFace} from './choice'
import {album,places,sections,turn,inscribe} from './album'
import {talk} from './conversations'
import {warning,slowed} from './signals'
import {advance,jobKey,errands,token,type Journal} from './errands'
import {waresArt} from '../theatre/wares'
import {lines,groundCover,aquatic,starterStock,readStock,buy,catalogue,furnishingArt,playful,toyKinds,priceFor,discountName} from '../theatre/workshop'
import { newDishes } from './dishes'
import { orderMeal, type Table, type Order, meals, fortunes, nextFortune } from './market'
import { readRanks, gain, traits, keys as traitKeys, bonus, cap, total, type Ranks } from './affinity'
import { isCook,cooks,residents,districts,dolls,ids,type District,type Doll,type Resident } from '../theatre/maps'
import anping from '../../docs/first-night/art/anping.png'
import { unlockAudio,setSound,sfx } from '../core/audio'
import { art } from '../theatre/scenery'
import { Patrol,fps,merchant,prices } from './run'
import { asset,load,renderer } from './paint'
import { locations,chapters,hints,heroes,heroNames,names,evolutions,evoEffects,broadcastAt,rumors,rumorEffects,time,bosses,clamp } from './rules'

const saveKey='fucheng.night.chapter1.v1'
// Retain the longer routes for development without directing trial players to them.
const extras=new URLSearchParams(location.search).has('extras')
const data={...readProgress({}),played:{} as PlayHistory,fibers:0,stamps:[] as number[],marathon:0,walking:true,journal:{} as Journal,practice:[] as number[],favor:-1,seen:[] as string[],stock:[] as number[],chat:{} as Partial<Record<Resident,number>>,affinity:{} as Partial<Record<Doll,Ranks>>,orders:[] as Order[],order:-1,readyAt:0,meal:-1,treated:false,fortune:-1,taught:false,hero:0,coins:0,pages:[] as string[],sound:true,print:false}
try{
  const saved=localStorage.getItem(saveKey)
  if(saved)Object.assign(data,{walking:false},JSON.parse(saved))
}catch{/* session only */}
Object.assign(data,readProgress(data))
const toys=toyKinds.map(i=>catalogue[i][0])
data.played=Object.fromEntries(ids.map(id=>{
  const old=data.played?.[id]
  return [id,toys.filter(k=>Array.isArray(old)&&old.includes(k))]
}))
data.practice=readPractice(data.practice)
if(!Number.isInteger(data.favor)||!favors[data.favor])data.favor=-1
// Migrate a paid meal from the single-table save format.
if(data.order>=0&&data.order<3){
  data.orders.push({dish:data.order,table:data.order,readyAt:data.readyAt})
  data.order=-1;data.readyAt=0
}
const affinity=Object.fromEntries(ids.map(id=>[id,readRanks(data.affinity?.[id])])) as Record<Doll,Ranks>
data.affinity=affinity
function bond(id:Doll){return bondOf(data,id)}
function growthRecord(id:Doll){
  const ranks=affinity[id]
  return '<details class="affinity"><summary>'+img(id)+dolls[id]+'<span>羈絆 '+bond(id)+'</span></summary>'+
    '<small>用餐成長 '+mealsTaken(ranks)+' / '+total+'　玩具 '+data.played[id]!.length+' / '+toys.length+'</small>'+
    '<dl>'+traitKeys.map(k=>'<div><dt>'+traits[k][0]+'</dt><dd>'+bonus(k,ranks[k])+'</dd></div>').join('')+
    '</dl><small>羈絆達 3 可聽私房話，達 8 會歡跳招手。</small></details>'
}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(data))}catch{/* session only */}}
const img=(id:string)=>'<img draggable="false" alt="" src="'+(newDishes[id]??art(id))+'">'
const icon=(id:number,spirits=false)=>{
  const url=spirits?portraits[id-12]:prints[id]
  if(url)return `<span class="n-icon" style="background:center / contain no-repeat url('${url}')"></span>`
  return !spirits&&[0,4,13].includes(id)
  ?'<span class="n-icon flight" style="background-position:'+(id===0?'0 0':id===4?'100% 0':'100% 100%')+'"></span>':
  '<span class="n-icon '+(spirits?'spirit':'')+'" style="background-position:'+((id%4)*100/3)+'% '+(Math.floor(id/4)*50)+'%"></span>'
}
const button=(action:string,label:string,cls='',disabled=false)=>'<button data-cmd="'+action+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const primary=(action:string,label:string)=>button(action,label,'primary')
const title=(tag:string,name:string)=>'<small class="eyebrow">'+tag+'</small><h3>'+name+'</h3>'
const actions=(html:string)=>'<div class="actions">'+html+'</div>'
const heroInfo=['符札直射，穿透前方紙妖。','鬼火環繞，移速提高 8%。']
const journal=['收據背面蓋著「北勢街」。五條港開放了。','巷底繫著一艘紙船，現在可以前往安平。','古堡的塔影合攏，船上的客人把沙倒回海裡。']
const keyCodes=['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
const voice=(on:boolean)=>{setSound(on);scoreSound(on)}
const money=(amount:number)=>'<span class="money">'+icon(13)+'香油錢　'+amount+' 枚</span>'
type Page='training'|'trader'|'vendor'|'recipes'|'guide'|'settings'|'roles'|'route'|'intro'|'run'|'pause'|'cards'|'leave'|'result'|'book'|'pond'
export function mount(trigger:HTMLButtonElement,selected:()=>string|null,home:(market:boolean,hero?:'miko'|'fox')=>void,showOrder:()=>void,yard:{tables:()=>Table[],used:()=>number[],inventory:(stock:number[])=>void,placeToy:(kind:number)=>void},streetScale:()=>number,look:(x:number,table:boolean)=>void){
  setSound(data.sound)
  openScore(data.sound)
  const walk=firstWalk(document.getElementById('app')!,data,save,look)
  const streetBook=document.getElementById('streetBook')!
  function updateReports(){
    const n=errands.filter(j=>data.journal[jobKey(j)]==='ready').length
    if(n)streetBook.dataset.report=String(n)
    else delete streetBook.dataset.report
    streetBook.setAttribute('aria-label',n?'夜巡冊，'+n+' 件委託可回報':'夜巡冊')
  }
  updateReports()
  function progress(event:Parameters<typeof advance>[1]){
    if(advance(data.journal,event)){updateReports();save()}
  }
  const register=(id:string)=>{
    if(!data.seen.includes(id)){data.seen.push(id);save()}
  }
  function recordStreet(keys:string[]){
    for(const k of keys)if(places.includes(k)||k==='huye')register(k)
  }
  const used=yard.used()
  readStock(data,used)
  data.stock.forEach((n,i)=>{if(n>starterStock(i)||used[i])register('wood'+i)})
  meals.forEach((meal,i)=>{if(ids.some(id=>affinity[id][meal.trait]))register('meal'+i)})
  if(data.print)register('story1')
  if(data.fortune>=0)register('yue-lao')
  if(data.treated)register('zaojun')
  for(const key of Object.keys(data.chat))register(key)
  stages.forEach((key,i)=>{
    if(data.cleared.includes(key)||data.best[i]>0)register(key)
    if(data.pages.includes(key))register('spirit'+(i*4+3))
  })
  if(data.seen.includes('anping'))register('story2')
  if(data.seen.includes('mazu'))register('story0')
  const log=album(icon,data.seen,data.journal,extras)
  yard.inventory(data.stock)
  save()
  const dialog=document.createElement('dialog')
  dialog.id='night';dialog.setAttribute('aria-label','府城夜巡')
  // Custom properties are consumed by the bundled stylesheet in assets/.
  for(const sheet of ['charms','spirits','flight']){
    const url=new URL(asset(sheet),document.baseURI)
    dialog.style.setProperty('--'+sheet,'url("'+url.href+'")')
  }
  document.body.append(dialog)
  let page:Page='roles',stage=0,run:Patrol|undefined
  let draw:ReturnType<typeof renderer>|undefined
  let frame=0,last=0,lag=0,stored=false
  let remembered=0
  let shownLevel=1,levelTime=0
  const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)')
  const leveling=()=>run?.decision==='level'&&run.level>shownLevel
  let board:HTMLCanvasElement,modal:HTMLElement,stick:HTMLElement
  const keys=new Set<string>()
  let pointer=-1,ox=0,oy=0,vx=0,vy=0
  let coaching=false
  const shownTips=new Set<string>()
  let oldHud='',guideStep=0,fromStreet=false
  const $=<T extends HTMLElement=HTMLElement>(s:string)=>dialog.querySelector<T>(s)!
  function reset(){
    keys.clear();pointer=-1;vx=vy=0
    if(stick)stick.hidden=true
  }
  function freeze(){
    reset();cancelAnimationFrame(frame)
  }
  function sheet(p:Page,html:string){
    freeze();page=p;dialog.dataset.page=page;dialog.innerHTML=html;dialog.scrollTop=0;if(!run)scoreScene('street')
    dialog.focus({preventScroll:true})
  }
  const soundButton=()=>button('sound',data.sound?'聲音　開':'聲音　關','bare')
  function encounter(){
    if(data.favor===-1){
      data.favor=Math.floor(Math.random()*favors.length)
      save()
    }
    return favors[data.favor]
  }
  const cost=(i:number)=>Math.max(0,(fees[data.practice[i]]??0)-data.fibers*10)
  function training(){
    sheet('training','<section class="paper training"><div class="line">'+button('roles','← 紙偶','bare')+money(data.coins)+'</div>'+
      title('府城大街　／　紙偶共用','夜巡修習')+
      '<small>每項可修習三次。'+(extras||data.fibers?'紙穗 '+data.fibers+' 枚，每枚自動折抵 10 枚香油錢。':'小滿與狐靈共用修習成果。')+'</small>'+
      practice.map(([name,stat,value],i)=>{
        const rank=data.practice[i],price=fees[rank]
        return '<div class="practice">'+icon([18,16,17][i])+'<div><b>'+name+'　<span class="ranks">'+('◆'.repeat(rank)+'◇'.repeat(fees.length-rank))+'</span></b>'+
          '<small>'+stat+' '+value+' ／級</small></div>'+
          button('train'+i,price?cost(i)+' 枚':'圓滿','primary',!price||cost(i)>data.coins)+'</div>'
      }).join('')+'</section>')
  }
  function roles(){
    run=undefined;draw=undefined
    sheet('roles','<div class="paper route">'+
      '<div class="line">'+button('close','← 街上','bare')+button('training','修習','bare')+button('book','夜巡冊　'+stampCount(data)+' / '+stampTotal,'bare')+'</div>'+
      title('第一章　／　最後一班流籠','選擇出巡紙偶')+mealNote(data.meal)+
      '<small class="favor">'+(data.favor<0?'點街上的燕仔或引路燈籠，可得一次出巡庇佑。':'下次出巡　'+favors[data.favor].slice(0,2).join('　'))+'</small>'+
      '<div class="roles">'+heroes.map((hero,i)=>button('hero'+i,img(hero)+'<span><b>'+heroNames[i]+'</b><small>'+heroInfo[i]+'</small><small>羈絆 '+bond(hero)+'　用餐成長 '+mealsTaken(affinity[hero])+' / '+total+'</small></span>',data.hero===i?'selected':'')).join('')+
      '<div class="vacancy" aria-label="預留紙偶位置"><span>？</span></div></div>'+
      '</div>')
    void load().catch(()=>{})
  }
  const portView=(compact=false)=>{
    const buildings=compact?['brick-townhouse','shophouse','herbal-shop','banyan']:
      ['rice-shop','herbal-shop','brick-townhouse','woodhouse','banyan','shophouse','market-shop','pastry-shop']
    return '<div class="port">'+(compact?'':'<i></i><span></span>')+buildings.map(img).join('')+'</div>'
  }
  const modes:Mode[]=['story','supply','hard','marathon']
  const periods=['日巡','取材','夜巡','無盡']
  const period=(m:Mode)=>periods[modes.indexOf(m)]
  const nightNote='紙妖生命 ×'+nightDifficulty+'　通關獎金 ×2'
  const visitButtons=()=>'<div class="detours">'+button('foodStop','去吃飯','bare')+button('toyStop','挑玩具','bare')+'</div>'
  let mode:Mode='story',site=0
  const at=(r:Patrol)=>r.touring?tours[r.district][0]:locations[r.stage]+'・'+period(r.mode)
  const briefing=(r:Patrol)=>r.touring?tours[r.district][2]:hints[r.stage]
  function route(){
    const hard=mode==='hard'
    const short=mode==='supply'
    const marathon=mode==='marathon'
    const chapter=hard?'hard':'story'
    const tabs=(extras?[0,2,1,3]:[0,2]).map(i=>button('mode'+i,periods[i]+(i===2?' ×'+nightDifficulty:''),mode===modes[i]?'primary':'bare')).join('')
    const subtitle=short?'五分鐘取材　・　通關加 65 枚與 3 紙穗':marathon?'三十分鐘　・　帶著同一套能力巡過七站':hard?nightNote:'日巡通關，開啟下一站與本站夜巡'
    const list=short?'<div class="tourList">'+tours.map(([name,chapter],i)=>button('tour'+i,'<img alt="" src="'+banners[i]+'"><b>'+name+'</b><small>'+chapter+(data.stamps.includes(i)?'　✓':'')+'</small>','bare')).join('')+'</div>':
      marathon?'<div class="longRoute"><img src="'+banners[0]+'" alt=""><p>每四分鐘換一站，最後六分鐘守住延平郡王祠。從 23 級起每級傷害再加 8%，最多加 160%。</p>'+button('longRun',data.cleared.length?'出發　・　赤崁樓':'通關林百貨後開放','primary',!data.cleared.length)+'</div>':
      '<div class="routes">'+stages.map((key,i)=>{
        const allowed=unlocked(data,i,chapter)
        const cleared=reached(data,{clear:key,mode:chapter})
        const best=bestTimes(data,chapter)[i]
        const status=cleared?'已通關　再訪 →':!allowed?'先過'+locations[hard?i:i-1]+'日巡':best?'最長 '+time(best)+'　再挑戰 →':'出發 →'
        return button('intro'+i,'<span class="view route'+i+'">'+(i===2?'<img src="'+anping+'" alt="">':i?portView(true):img('hayashi'))+'</span>'+
          '<span><small>0'+(i+1)+'　'+locations[i]+'</small><b>'+chapters[i]+'</b><small>'+status+'</small></span>',cleared?'stamped':'',!allowed)
      }).join('')+'</div>'
    sheet('route','<div class="paper route itinerary '+(hard?'moonlit':'')+'">'+
      '<div class="line">'+button('roles','← 重新選人','bare')+'<span class="chosen">'+img(heroes[data.hero])+heroNames[data.hero]+'　羈絆 '+bond(heroes[data.hero])+'</span></div>'+
      '<div class="line itineraryHead"><h3>選擇關卡</h3><div class="actions journeyTabs" role="group" aria-label="時段">'+tabs+'</div></div>'+
      '<small class="routeNote">'+subtitle+'</small>'+list+
      (short||marathon?'':'<div class="line milestones"><span>'+period(mode)+'　'+marks(data,chapter).length+' / '+stages.length+'　・　每局 15 分鐘</span>'+visitButtons()+'</div>')+'</div>')
    for(const tab of dialog.querySelectorAll<HTMLButtonElement>('.journeyTabs button'))tab.setAttribute('aria-pressed',String(tab.classList.contains('primary')))
  }
  let dish=0
  // Honor single-use bonuses bought before the permanent menu replaced them.
  const legacyEffects=['開場經驗 ＋6','擋下第一次傷害','升級時多一次重抽']
  const mealNote=(index:number)=>legacyEffects[index]?'<small class="mealNote">'+img(meals[index].art)+meals[index].name+'　'+legacyEffects[index]+'</small>':''
  let speaker:Resident='luban',wood=0
  let displayStep=0,aisle=0
  const canPreview=()=>playful(wood)||!!(wood>=16&&waresArt[wood-8])
  function workshop(note=''){
    const used=yard.used(),item=catalogue[wood]
    const price=priceFor(item[0],item[2],data.cleared)
    const line=lines[aisle]
    const shelf=line.items.map(i=>button('wood'+i,'<img src="'+furnishingArt(i)+'" alt="">'+catalogue[i][1],i===wood?'picked':'')).join('')
    const subtitle=item[1]+(aquatic(wood)?'　美食街水面':'')+'　・　'+item[3]+' 格'
    const available=data.stock[wood]-used[wood]
    const toy=playful(wood)
    const playedBy=ids.filter(id=>reached(data,{doll:id,played:item[0]})).map(id=>dolls[id])
    speaker='luban'
    sheet('vendor','<section class="carpenter"><div class="line">'+button('close','← 府城大街','bare')+
      '<h3>魯班公木作</h3><span class="money" aria-label="香油錢">'+icon(13)+data.coins+' 枚</span>'+'</div>'+
      '<div class="showroom"><div class="master">'+img('luban')+button('chat','聊聊','bare')+
      '</div><div class="samplePlinth">'+(canPreview()?button('tryWood','<img src="'+furnishingArt(wood,displayStep)+'" alt="試用'+item[1]+'">','bare'):'<img src="'+furnishingArt(wood)+'" alt="'+item[1]+'">')+'</div></div>'+
      '<div class="shelfTabs">'+lines.map((l,i)=>button('aisle'+i,l.name,l===line?'picked':'')).join('')+'</div>'+
      '<div class="wares" style="--pieces:'+line.items.length+'">'+shelf+'</div>'+
      '<div class="till"><div><b>'+subtitle+'</b><p class="stock" role="status">'+(note?note+'　':'')+'可用 '+available+' 件</p></div>'+
      button('buyWood',(price<item[2]?'街坊價 ':'買入　')+price+' 枚','primary',data.coins<price)+'</div>'+
      (toy?'<div class="toyHint"><small>擺好後選紙偶，再點玩具。<br>每隻初玩羈絆 ＋1'+
        (playedBy.length?'<br>玩過了　'+playedBy.join('、'):'')+'</small>'+
        (available?button('placeToy','去擺放','primary'):'')+'</div>':'')+'</section>')
    dialog.querySelectorAll('.carpenter .picked').forEach(b=>b.setAttribute('aria-pressed','true'))
  }
  function chat(id:Resident,reply=0){
    const [intro,q1,a1,q2,a2]=talk[id]
    const history=data.chat[id]||0
    const companion=selected() as Doll|null
    const closeFriend=companion&&reached(data,{doll:companion,bond:3})?companion:null
    const secret=closeFriend?dolls[closeFriend]+'，'+confidences[id]:''
    const job=errands.find(j=>j.who===id)!
    const extra=errands.find(j=>j.who===id&&j.extra&&(extras||data.journal[j.extra]==='ready'||data.journal[j.extra]==='done'))
    const status=data.journal[id]
    const task=status==='ready'?'回報委託':status==='taken'?'查看委託':status==='done'?'謝禮・'+job.name:'街坊委託'
    const speech=reply===3&&secret?secret:reply===1?a1:reply===2?a2:intro
    const options=[q1,q2].map((line,i)=>({line,i})).filter(o=>reply!==o.i+1)
    if((history&1)&&!(history&2))options.reverse()
    vendor(id,'<p class="speech">'+speech+'</p><div class="responses">'+button('errand',task,'primary')+(extra?button('extraJob',extra.name+(data.journal[jobKey(extra)]==='ready'?'・回報':'')):'')+options.map(({line,i})=>button('answer'+(i+1),line)).join('')+
      (secret&&reply!==3?button('answer3','私房話'):'')+
      ([...cooks,'luban','zaojun','yue-lao'].includes(id)?button('counter',residents.find(r=>r.id===id)!.label,'bare'):'')+
      button('close','下次見','bare')+'</div>',true)
  }
  function errand(id:Resident,action:string){
    const extra=action.includes('Extra')||action==='extraJob'
    const job=errands.find(j=>j.who===id&&!!j.extra===extra)!
    const key=jobKey(job)
    const reward=catalogue.findIndex(c=>c[0]===job.reward)
    const status=data.journal[key]
    const collect=action.startsWith('claim')&&status==='ready'
    if(action.startsWith('take')&&!status){
      data.journal[key]='taken'
      save()
    }
    if(collect){
      data.journal[key]='done'
      data.coins+=6
      if(reward>=0){
        data.stock[reward]++
        yard.inventory(data.stock)
        register('wood'+reward)
      }
      register(token(job));save()
      updateReports()
    }
    const current=data.journal[key]
    const message=current==='done'?job.thanks:job.request
    const goal=current==='done'?(collect?'已收入夜巡冊　香油錢 ＋6':'已收入夜巡冊'):
      (current==='ready'?'已完成　':current==='taken'?'已接下　':'')+job.goal
    const accept=!current?primary(extra?'takeExtra':'takeJob','接下委託'):current==='ready'?primary(extra?'claimExtra':'claimGift','領取謝禮'):''
    vendor(id,'<div class="gift"><img src="'+job.art+'" alt=""><b>'+job.name+'</b></div>'+
      '<p class="speech">'+message+'</p><b class="objective" role="status">'+goal+(reward>=0?'　・　限定家具「'+catalogue[reward][1]+'」':'')+'</b>'+
      '<div class="responses">'+accept+(id==='zaojun'&&current==='taken'?primary('counter','去點餐'):'')+button('chat','聊聊','bare')+button('close','下次見','bare')+'</div>',true)
  }
  function vendor(id:Resident,content:string,chatting=false){
    speaker=id
    const {name,scene}=residents.find(r=>r.id===id)!
    sheet('vendor','<section class="paper stall"><div class="line">'+button('close','← '+districts[scene],'bare')+
      (id==='zaojun'||isCook(id)||id==='yue-lao'||id==='luban'?money(data.coins):'')+'</div><div class="host">'+img(id)+'<h3>'+name+'</h3></div>'+content+(chatting?'':button('chat','聊聊','bare'))+'</section>')
  }
  let ordered=false,quickMeal=false
  function menu(){
    const cost=data.treated?3:0
    const full=data.orders.length>=yard.tables().length
    const choices=meals.map(({art,name,trait},i)=>button('meal'+i,img(art)+'<b>'+name+'</b><small>'+traits[trait][0]+bonus(trait,1)+'</small>',dish===i?'picked':'')).join('')
    const pending=data.orders.map(o=>img(meals[o.dish].art)).join('')
    const diner=ids.find(id=>id===selected()),trait=meals[dish].trait
    const rank=diner?affinity[diner][trait]:0
    const note=diner?dolls[diner]+'　永久'+traits[trait][0]+' '+rank+' / '+cap+(rank===cap?'　已滿':''):'選紙偶，再點餐桌享用。'
    const task=data.journal.zaojun
    const invitation=!data.walking||task==='done'?'':task==='taken'?'<small class="walkJob">試味匙　吃完一道菜，再回來領謝禮。</small>':
      button('errand',task==='ready'?'回報試味匙・領謝禮':'先接委託・試味匙','walkJob bare')
    vendor('zaojun',invitation+'<div class="dishes">'+choices+'</div><small class="mealRank">'+note+'</small><div class="line bill"><div>'+pending+'</div>'+
      button('order',full?'餐桌已滿':cost?'點餐　3 枚':'點餐　免費','primary',full||data.coins<cost)+'</div>')
    dialog.querySelectorAll('.dishes button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===dish)))
  }
  function trader(){
    register('tudigong')
    const r=run!,wallet=data.coins+r.coins
    const status=r.revived?'已使用':r.revive?'已購買':prices.revive+' 枚'
    overlay('trader','<section class="paper trader"><div class="line"><h3>土地公</h3>'+money(wallet)+'</div>'+
      img('tudigong')+
      button('buyReroll','<span>重抽 ＋1<small>目前剩 '+r.deck.rerolls+' 次</small></span><b>'+prices.reroll+' 枚</b>','trade',wallet<prices.reroll)+
      button('buyRevive','<span>復活<small>回復一半生命，每局限一次</small></span><b>'+status+'</b>','trade',r.revive||r.revived||wallet<prices.revive)+
      actions(primary('resume','繼續夜巡'))+'</section>')
  }
  function tellFortune(){
    const saying=fortunes[data.fortune]
    vendor('yue-lao','<div class="oracle">'+(saying?'<b>第 '+(data.fortune+1)+' 籤</b>':'')+
      '<p>'+(saying||'想問姻緣，還是問晚餐？')+'</p></div>'+
      actions(button('divine',(saying?'再算一次':'算一卦')+'　1 枚','primary',data.coins<1))+
      (data.coins<1?'<small>夜巡收隊後可領香油錢。</small>':''))
  }
  function settings(){
    const listen=(id:string,label:string)=>'<button type="button" class="bare" data-cmd="listen'+id+'" data-listen="'+id+'"><span aria-hidden="true">▶</span> '+label+'</button>'
    sheet('settings','<div class="paper"><h3>設定</h3>'+soundButton()+
      '<div class="listens" role="group" aria-label="配樂試聽">'+listen('street','巷口微風')+listen('patrol','過街鼓')+'</div>'+
      '<div class="listens">'+button('light','街景　'+lightName(),'bare')+button('streetGuide','遊戲說明','bare')+'</div>'+
      '<div class="listens">'+button('motion',shortMotion.matches?'角色動作　減少':'角色動作　開','bare')+button('poses','角色動作集','bare')+'</div>'+
      button('walk',data.walking?'關閉街景帶路':'開啟街景帶路','bare')+
      button('teach',data.taught?'下次進關顯示教學':'下次進關顯示教學　✓','bare',!data.taught)+primary('close','返回')+'</div>')
  }
  function streetGuide(){
    audition()
    sheet('settings','<section class="paper"><h3>遊戲說明</h3>'+
      '<dl class="streetGuide">'+
      '<dt>逛街</dt><dd>左右滑動看街景，或點右下角「地圖」拖動繪卷。點孔廟前的路牌去美食街。點選紙偶再點地面，紙偶會走過去。也可以按住紙偶拖曳。放著一會兒，紙偶會找朋友玩、坐椅子。白天找燕仔，夜裡找引路燈籠。</dd>'+
      '<dt>布置街道</dt><dd>打開「家具」，選好分類和物件，再點格子。淺綠可放，淺紅請換位置。兩條街共用庫存。長椅占三格，餐桌和長凳各占五格，圓凳占一格。缺家具可找魯班公添購。選「鋪地」就能直接換掉桌椅下的地毯。到美食街選「水上」，把荷花燈放進河裡。</dd>'+
      '<dt>街坊委託</dt><dd>找街坊聊聊，選「街坊委託」接下請託。打開夜巡冊的「委託」查進度。完成後找原本的街坊回報，領一件紀念物和六枚香油錢。</dd>'+
      '<dt>到美食街吃飯</dt><dd>向灶君點餐，黃條跑完後會送到離店家最近的空桌。選紙偶再點料理，旁邊有空椅就坐，沒座位就站著吃。收光餐桌後，到灶君旁的小桌取餐。用餐永久提升這隻紙偶的能力，每項最多五級。</dd>'+
      '<dt>一起玩</dt><dd>找魯班公買玩具，擺到街上按「完成」。選紙偶，再點玩具。每隻紙偶第一次玩每種玩具、每次吃飯提升能力，都加一點羈絆。羈絆達 3 可找街坊聽私房話，達 8 可點紙偶看歡跳招手。</dd>'+
      '<dt>看懂攻擊</dt><dd>紅色斜紋和箭頭只預告，走出斜紋或往箭頭兩側閃。紅牌寫著誰打你、扣多少血。綠牌「擋下」不扣血。金光是你的攻擊，白紙屑和金字是命中，✦ 是暴擊。金邊晶簇是鹽花，灰藍水流會減速。</dd>'+
      '<dt>出門巡城</dt><dd>點街上的燕仔或引路燈籠，下一局可得神明庇佑。點「夜巡」選紙偶和地點，或進入「修習」永久提升能力。撿種子升級，午間廣播或深夜廣播響起時選一則街談。撐滿 15 分鐘就過關。日巡通關會開啟下一站和同一站的夜巡。夜巡紙妖生命為日巡的 '+nightDifficulty+' 倍，通關獎金加倍。</dd>'+
      '</dl>'+primary('backSettings','返回設定')+'</section>')
  }
  function returnFromBook(){if(fromStreet)close();else roles()}
  function book(dir=0){
    const old=dialog.querySelector<HTMLElement>('.spread')
    const records='<div class="chronicle"><div class="line"><h3>巡城紀錄</h3>'+money(data.coins)+'</div>'+stages.map((id,i)=>{
      const record=(m:'story'|'hard')=>period(m)+' '+(marks(data,m).includes(id)?'通關':unlocked(data,i,m)?time(bestTimes(data,m)[i]):'未開放')
      return '<div class="record">'+icon(i*4+3,true)+'<div><b>'+locations[i]+'</b><small>'+record('story')+'　・　'+record('hard')+'</small><small>'+(data.pages.includes(id)?'插頁　'+bosses[i]:'尚未取得首領插頁')+'</small></div></div>'
    }).join('')+
      (extras?'<small>取材足跡　'+data.stamps.length+' / 7　・　無盡最長　'+time(data.marathon)+'</small>':'')+
      '<div class="bonds">'+ids.map(growthRecord).join('')+'</div>'+
      actions(button('recipes','合成表')+(data.cleared.length?button('pond','赤崁樓・'+(data.print?'無碑拓片':'照水')):'') )+'</div>'
    sheet('book',log.render(records))
    inscribe(dialog)
    if(old&&dir)turn(dialog,old,dir>0)
    const active=$<HTMLButtonElement>('.tabs [aria-current=true]')
    active.scrollIntoView({block:'nearest',inline:'center'})
  }
  function leaf(index:number){
    if(index<0||index>=sections.length||index===log.chapter)return
    const dir=index-log.chapter
    log.choose(index)
    book(dir)
  }
  let finger:{x:number,y:number}|undefined
  dialog.addEventListener('pointerdown',e=>{
    finger=page==='book'&&(e.target as Element).closest('.spread')?{x:e.clientX,y:e.clientY}:undefined
  })
  dialog.addEventListener('pointercancel',()=>{finger=undefined})
  dialog.addEventListener('pointerup',e=>{
    if(page!=='book'||!finger)return
    const dx=e.clientX-finger.x,dy=e.clientY-finger.y
    finger=undefined
    if(Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.6){
      suppressClick=performance.now()+300
      leaf(log.chapter+(dx>0?-1:1))
    }
  })
  let suppressClick=0
  function selectEntry(i:number){
    if(i<0||i>=log.count)return
    log.read(i)
    book()
    const pic=$<HTMLButtonElement>('.samples [aria-pressed=true]')
    pic.scrollIntoView({block:'nearest',inline:'center'})
    pic.focus({preventScroll:true})
  }
  function pond(){
    sheet('pond','<div class="paper">'+title('赤崁樓　／　贔屭','九座碑，十道影')+'<div class="pond">'+img('chikan')+
      '<div>'+Array.from({length:9},()=>'<i></i>').join('')+'</div><span></span></div><p>'+(data.print?'漲潮時，安平會出現一座可以避浪的橋。':'岸上九隻贔屭都背著石碑。水裡還有一隻，背上空空的。')+'</p>'+
      actions(button('book','返回')+(data.print?'':primary('rub','取下拓片')))+'</div>')
  }
  function intro(){
    if(mode==='supply'||mode==='marathon'){
      const [name,chapter,hint]=tours[site]
      sheet('intro','<section class="paper route"><div class="longRoute"><img src="'+banners[site]+'" alt="">'+
        title((mode==='supply'?'05:00　取材':'30:00　無盡夜巡')+'　／　'+name,chapter)+'<p>'+hint+'</p></div>'+
        actions(button('route','返回')+primary('start','開始巡夜'))+'</section>')
      void load().catch(()=>{})
      return
    }
    const scene=stage===2?'<img class="ill" src="'+anping+'" alt="安平古堡與鯨背">':stage===1?
      portView():
      '<img class="ill" src="'+asset('hall')+'" alt="百貨的升降機">'
    sheet('intro','<div class="arrival '+(mode==='hard'?'moonlit':'')+'"><div class="cg">'+scene+(stage!==2?'<span class="actor">'+img(heroes[data.hero])+'</span>':'')+'</div>'+
      '<div class="opening"><div>'+title(period(mode)+'　／　'+locations[stage]+'　・　15 分鐘',chapters[stage])+
      '<small>'+hints[stage]+'</small>'+(mode==='hard'?'<small>'+nightNote+'</small>':'')+'</div>'+
      actions(button('route','返回')+primary('start','開始'+period(mode)))+'</div></div>')
    void load().catch(()=>{})
  }
  let merchantButton:HTMLElement,lastSize=0,lastX=NaN,lastY=NaN
  function positionMerchant(){
    const p=draw!.player(merchant)
    const height=Math.max(44,draw!.merchantHeight())
    if(height!==lastSize){
      lastSize=height
      merchantButton.style.height=height+'px'
      merchantButton.style.width=Math.max(44,height*.85)+'px'
    }
    if(p.x!==lastX){lastX=p.x;merchantButton.style.left=p.x+'px'}
    if(p.y!==lastY){lastY=p.y;merchantButton.style.top=p.y+'px'}
  }
  const broadcastText=(id:number)=>'<span class="blessing">'+rumorEffects[id][0]+'</span><span class="curse">'+rumorEffects[id][1]+'</span>'
  function updateHud(){
    positionMerchant()
    const r=run!,boss=r.boss
    const alert=warning(r),wet=slowed(r)
    const note=alert||(wet?'≈ 涉水減速・走上岸或橋':r.messageTime>0?r.message:r.touring?(r.district===0?'':at(r))+(r.surge?'　傷害 ＋'+r.surge+'%':''):r.delivery>0?'送件　'+Math.ceil(r.delivery)+' 秒':r.high?'漲潮':'')
    const hud=[r.level,r.xp,leveling(),Math.floor(r.t),r.rumor,note,boss?.hp,r.wincing].join()
    if(oldHud===hud)return
    oldHud=hud
    const progress=leveling()?100:Math.min(100,100*r.xp/r.need)
    $('#xp').style.width=progress+'%'
    $('.xp-track').setAttribute('aria-valuenow',String(Math.floor(progress)))
    $('#play').classList.toggle('courtyard',r.touring&&r.district===0)
    $('#clock').textContent=time(r.t)+(mode==='story'?'':' / '+time(r.duration))
    const radio=$('#broadcast')
    radio.hidden=!r.broadcastIn
    radio.textContent=radioName()+' '+time(r.broadcastIn)
    $('#call').dataset.cue=alert?'danger':wet?'water':''
    $('#call').textContent=note
    $('#leader').hidden=!boss
    if(boss)$('#leader').textContent=bosses[stage]+'　'+Math.ceil(100*boss.hp/boss.max)+'%'
    $('#arena').classList.toggle('hurt',r.wincing)
  }
  const radioName=()=>mode==='story'?'午間廣播':'深夜廣播'
  async function start(){
    const startButton=$<HTMLButtonElement>('[data-cmd=start],[data-cmd=retry]')
    startButton.disabled=true;startButton.textContent='展開紙景…'
    try{await load()}catch{
      startButton.textContent='載入失敗，重試';startButton.disabled=false;return
    }
    if(!startButton.isConnected||!dialog.open)return
    scoreScene('patrol',page==='result')
    if(mode==='story'||mode==='hard'){register(stages[stage]);if(stage===2)register('story2')}
    run=new Patrol(stage,data.hero,crypto.getRandomValues(new Uint32Array(1))[0],data.print,affinity[heroes[data.hero] as Doll],data.practice,data.favor,mode,site)
    if(mode==='supply'&&site===4&&data.journal.ticket==='taken')run.ticket={x:540,y:537}
    if(data.favor>=0){
      run.say(favors[data.favor].slice(0,2).join('　'))
      data.favor=-1;save()
    }
    if(legacyEffects[data.meal]){
      run.applyMeal(data.meal)
      data.meal=-1
      save()
    }
    if(data.walking)walk.enable(false)
    coaching=false;shownTips.clear()
    remembered=0;stored=false;oldHud='';shownLevel=1;levelTime=0
    sheet('run','<div id="play"><div class="hud"><div id="tray"></div><div class="readout"><div class="xp-track" role="progressbar" aria-label="經驗"><span id="xp"></span></div><div class="time"><b id="clock"></b></div><div id="broadcast" role="timer" hidden></div></div>'+button('pause','Ⅱ','pause')+'</div>'+
      '<div id="arena"><canvas tabindex="0" aria-label="夜巡戰場"></canvas><button class="earthGod" data-cmd="trade" aria-label="土地公商店"></button><div id="call" role="status"></div><strong id="leader" hidden></strong><div id="stick" hidden><i></i></div></div></div><div id="overlay" hidden></div>')
    $('[data-cmd=pause]').setAttribute('aria-label','暫停')
    board=$<HTMLCanvasElement>('canvas');stick=$('#stick');modal=$('#overlay')
    merchantButton=$('.earthGod');lastSize=0;lastX=lastY=NaN
    draw=renderer(board,stage,streetScale)
    const arena=$('#arena')
    arena.onpointerdown=e=>{
      if(page!=='run'||run!.decision||pointer!==-1||e.button!==0||(e.target as Element).closest('.earthGod'))return
      const rect=arena.getBoundingClientRect()
      if(e.pointerType!=='touch'){
        run!.walkTo(draw!.world(e.clientX-rect.left,e.clientY-rect.top))
        return
      }
      run!.path=[]
      pointer=e.pointerId;ox=e.clientX;oy=e.clientY
      arena.setPointerCapture(pointer)
      stick.hidden=false;stick.style.left=(ox-rect.x)+'px';stick.style.top=(oy-rect.y)+'px'
      stick.firstElementChild!.removeAttribute('style')
    }
    arena.onpointermove=e=>{
      if(e.pointerId!==pointer)return
      const x=e.clientX-ox,y=e.clientY-oy,d=Math.max(32,Math.hypot(x,y))
      vx=x/d;vy=y/d
      $('#stick i').style.transform='translate('+vx*30+'px,'+vy*30+'px)'
    }
    arena.onlostpointercapture=arena.onpointercancel=arena.onpointerup=e=>{if(e.pointerId===pointer)reset()}
    if(data.taught)resume()
    else{
      $('#tray').innerHTML=equipment()
      draw.render(run);updateHud();guide(0)
    }
  }
  function equipment(){
    const r=run!
    return [0,6].map(start=>{
      const ids=r.deck.owned(start)
      return '<div class="gear '+(start?'passive':'weapon')+'" aria-label="'+(start?'信物':'武器')+'">'+Array.from({length:3},(_,j)=>{
        const i=ids[j]
        if(i===undefined)return '<span class="slot"></span>'
        return '<span class="slot" title="'+r.deck.label(i)+'">'+icon(i)+'<b>'+(r.deck.evolved.has(i)?'極':r.levels[i])+'</b></span>'
      }).join('')+'</div>'
    }).join('')
  }
  function resume(){
    reset();modal.hidden=true;modal.innerHTML='';$('#play').inert=false
    page='run';dialog.dataset.page=page
    $('#tray').innerHTML=equipment()
    last=performance.now();lag=0;draw!.render(run!);updateHud()
    board.focus({preventScroll:true})
    frame=requestAnimationFrame(loop)
  }
  // Only interrupt the quiet moments. Combat warnings and bonuses take priority.
  function coach(r:Patrol){
    if(r.moving)shownTips.add('walk')
    if(r.messageTime>0||r.decision||r.end)return
    const once=(key:string,text:string,seconds=3)=>{
      if(shownTips.has(key))return false
      shownTips.add(key)
      r.say(text,seconds)
      return true
    }
    if(r.hurtAt>=0&&once('life','紅牌寫著受傷原因和扣血量。先離開怪群。'))return
    if(r.t<5&&once('walk',touch?'按住空地滑動，放開就停。':'點空地或按方向鍵移動。',2.5))return
    if(r.level===1&&r.drops.some(d=>d.item===-1)&&once('seed','靠近愛心種子，集滿上方經驗條。',3.5))return
    if(r.hits.length&&once('hit','金字是你打出的傷害，白紙屑代表命中。'))return
    if(r.level>=3&&once('pair','按暫停看合成表，先找武器對應的信物。'))return
    if(r.t>=broadcastAt-10&&r.t<broadcastAt-4&&once('radio',radioName()+'快到了，聽一則街談。'))return
    if(r.t>30&&r.coins+data.coins>=prices.reroll)
      once('shop','點土地公買重抽，或存 '+prices.revive+' 枚買復活。',4)
  }
  function loop(now:number){
    const r=run!
    if(page!=='run'||!dialog.open)return
    const seconds=clamp((now-last)/1000,0,.2)
    last=now
    lag+=seconds
    const down=(k:string,a:string)=>Number(keys.has('Key'+k)||keys.has('Arrow'+a))
    const x=vx+down('D','Right')-down('A','Left'),y=vy+down('S','Down')-down('W','Up')
    while(lag>=1/fps&&!r.decision&&!r.end){
      r.step(x,y);lag-=1/fps
      if(r.recovered&&data.journal.ticket==='taken')progress('ticket')
      if(coaching)coach(r)
      if(r.collectedSeeds.length&&data.journal.mazu==='taken')progress('seeds')
      for(const e of new Set(r.events))if(e!=='level')sfx(e)
    }
    if(r.encounters!==remembered){
      for(let k=0;k<4;k++)if(r.encounters&(1<<k))register('spirit'+(4*stage+k))
      if(r.encounters&16){register('spirit'+(12+stage));if(stage===0)progress('watch')}
      for(let i=0;i<5;i++)if(r.encounters&(32<<i))register('fort'+i)
      remembered=r.encounters
    }
    if(leveling()){
      // The simulation is already stopped at the decision. Only advance the paper effect.
      const prev=levelTime
      levelTime+=Math.min(seconds,.05)/(reducedMotion.matches?.45:.9)
      if(prev<.46&&levelTime>=.46)sfx('level')
      if(levelTime<1){
        const phase=levelTime<.1?'hold':levelTime<.46?'collect':'bloom'
        if(board.dataset.level!==phase)board.dataset.level=phase
        updateHud()
        draw!.render(r,levelTime,reducedMotion.matches)
        frame=requestAnimationFrame(loop)
        return
      }
      shownLevel=r.level
      levelTime=0
      delete board.dataset.level
    }
    updateHud();draw!.render(r,0,reducedMotion.matches)
    if(r.end){result();return}
    if(r.decision){cards();return}
    frame=requestAnimationFrame(loop)
  }
  function overlay(p:Page,html:string){
    freeze();if(!run)scoreScene('street');page=p;dialog.dataset.page=page;$('#play').inert=true;modal.hidden=false;modal.innerHTML=html;modal.scrollTop=0;dialog.focus({preventScroll:true})
  }
  const touch=matchMedia('(pointer:coarse)').matches
  const tips=[
    ['canvas','移動',touch?'在場上按住滑動，放開就停。紙偶會自動攻擊，撐過 {minutes} 分鐘就過關。':'點地面走到指定位置，也可以用方向鍵或 WASD。紙偶會自動攻擊，撐過 {minutes} 分鐘就過關。'],
    ['canvas','生命','斜紋和箭頭先預告，攻擊碰到你才扣血。紅紙屑和紅牌顯示傷害來源，綠牌「擋下」不扣血。'],
    ['.xp-track','經驗','靠近<span class="seed-sample"></span>拾取倒地鈴種子。經驗條滿時升級，從三張牌選一張。'],
    ['.time','時間','存活滿 {minutes} 分鐘就能通關。'],
    ['#broadcast','廣播','開局 '+time(broadcastAt)+' 後播出一次。選一則街談，同時獲得綠色的庇佑和紅色的咒詛。略過可多重抽一次，拾取範圍會暫時縮小。'],
    ['#tray .weapon','武器','最多三種，自動攻擊。金光是你的攻擊，腳邊冒出的晶簇是鹽花。命中迸出白紙屑，✦ 是暴擊。'],
    ['#tray .passive','信物','信物提供加成，最多三件。照卡片下方配對，武器達六級後，07:00 起開供盒進化。'],
    ['.earthGod','土地公','重抽一次 '+prices.reroll+' 枚，復活 '+prices.revive+' 枚。復活回半血，每局限買一次。'],
    ['.pause','暫停','查看驅散數量、香油錢與合成表，也能重看教學。']
  ]
  function finishGuide(practice=false){coaching=practice;data.taught=true;save();resume()}
  function guide(index:number){
    if(index>=tips.length){finishGuide();return}
    guideStep=index
    const [target,label,description]=tips[index]
    const name=target==='#broadcast'?radioName():label
    const quick=index===0&&!data.taught
    overlay('guide','<div class="spot"></div><section class="tip" role="status"><div class="line"><b>'+name+'</b><small>'+(quick?'初次夜巡':(index+1)+' / '+tips.length)+'</small></div><p>'+(mode==='supply'&&name==='信物'?'信物最多三件。五分鐘副本裡的供盒可用來升級，武器進化要在長局裡完成。':description.replace('{minutes}',String(run!.duration/60)))+'</p>'+
      '<div class="actions">'+button('skip','跳過','bare')+(index?button('prevTip','上一步','bare'):'')+
      (quick?button('nextTip','看詳解','bare')+primary('learn','邊玩邊學'):primary('nextTip',index===tips.length-1?'開始':'下一步'))+'</div></section>')
    draw!.render(run!)
    positionTip()
    $(quick?'[data-cmd=learn]':'[data-cmd=nextTip]').focus({preventScroll:true})
  }
  function positionTip(){
    const target=$(tips[guideStep][0])
    const a=(target.hidden?$('#clock'):target).getBoundingClientRect(),tip=$('.tip')
    let x=a.x+a.width/2,y=a.y+a.height/2,w=a.width+14,h=a.height+14
    if(tips[guideStep][0]==='canvas'){
      const p=draw!.player(run!.pos)
      if(guideStep===0){
        x=a.x+p.x;h=Math.max(100,streetScale()*145);w=h;y=a.y+p.y-h/2+12
      }else{
        const bar=draw!.healthBar(run!.pos)
        x=a.x+bar.x;y=a.y+bar.y;w=bar.width+14;h=bar.height+12
      }
    }
    const height=dialog.clientHeight,width=dialog.clientWidth
    const above=y+h/2+tip.offsetHeight+22>height
    Object.assign($('.spot').style,{left:x-w/2+'px',top:y-h/2+'px',width:w+'px',height:h+'px'})
    Object.assign(tip.style,{left:clamp(x-tip.offsetWidth/2,10,width-tip.offsetWidth-10)+'px',
      top:clamp(above?y-h/2-tip.offsetHeight-14:y+h/2+14,8,height-tip.offsetHeight-8)+'px'})
  }
  function cards(){
    if(leveling()){resume();return}
    const r=run!,d=r.deck,rumor=r.decision==='rumor',evolve=r.decision==='evolve',normal=r.decision==='level'
    const lesson=!coaching?'':normal&&r.level===2?'武器自動出招，信物加強能力。各可帶三種。':
      normal&&r.level===3&&r.duration>420?names[r.hero]+'配'+names[mate(r.hero)]+'，武器六級後可開供盒進化。':
      rumor?'綠字是好處，紅字是代價。略過也有代價。':
      r.decision==='box'&&!r.savedBox&&r.duration>420&&r.t<780?'留一盒，等武器和信物配好再進化。':''
    const choices=d.choices.map((id,i)=>{
      const level=r.levels[id]||0,category=rumor||supply(id)?'bonus':isWeapon(id)?'weapon':'passive'
      const head=rumor?'街談':evolve?'進化':supply(id)?'補給':isWeapon(id)?'武器':'信物・加成'
      const name=rumor?rumors[id]:evolve?evolutions[weaponIds.indexOf(id)]:names[id]
      const desc=rumor?broadcastText(id):evolve?d.preview(id):d.benefit(id)
      const hint=rumor?(id===2?'立即生效':'此局有效'):evolve?names[id]+' ＋ '+names[mate(id)]:supply(id)?'立即生效':(r.levels[mate(id)]?'已配對　':'搭配　')+names[mate(id)]
      const drawing=rumor?icon([2,0,4][id],true):!supply(id)?icon(id):id===12?img('milkfish'):icon(id===13?13:1)
      const rank=!evolve&&!rumor&&!supply(id)?(level?'Lv.'+level+' → '+(level+1):'新獲得'):''
      return button('take'+i,choiceFace(head,rank,drawing,name,desc,hint),'card '+category+(rumor?' story':''))
    }).join('')
    overlay('cards','<div class="draft">'+title(at(r)+'　／　'+time(r.t)+'　・　Lv.'+r.level,rumor?radioName():evolve?'供盒進化':normal?'選擇一項能力':'打開供盒')+
      (rumor?'<p class="radioSubtitle">選擇庇佑與咒詛</p>':'')+
      (lesson?'<p class="lesson">'+lesson+'</p>':'')+
      '<div class="hand">'+choices+'</div>'+actions((normal?button('recipes','合成表'):'')+(normal?button('reroll','重抽　× '+d.rerolls,'',d.rerolls===0||d.choices.every(supply)):r.decision==='box'&&!r.savedBox&&r.duration>420&&r.t<780?button('hold','留待進化')+'<small>滿六級並持有配對信物，07:00 後自動開盒</small>':''))+'</div>')
  }
  let recipeOrigin:Page='book'
  function recipes(){
    recipeOrigin=page
    const r=page==='book'?undefined:run
    const part=(i:number)=>{
      const lv=r?.levels[i]
      return '<span class="part '+(isWeapon(i)?'weapon':'passive')+'">'+icon(i)+'<span>'+names[i]+(lv?'<small>Lv.'+lv+'</small>':'')+'</span></span>'
    }
    const rows=weaponIds.map((i,j)=>
      '<tr><td>'+part(i)+'</td><td>'+part(mate(i))+'</td><td><b>'+evolutions[j]+'</b>'+
      (r?.deck.evolved.has(i)?'　已進化':r?.deck.ready().includes(i)?'　已配對':'')+'<small>'+evoEffects[j]+'</small></td></tr>').join('')
    const html='<section class="paper recipes"><div class="line"><h3>合成表</h3>'+button('returnRecipes','返回')+'</div>'+
      '<small>武器達到六級，持有對應信物，07:00 後開啟供盒即可進化。</small>'+
      '<div class="recipeScroll"><table><thead><tr><th>武器</th><th>信物</th><th>進化</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>'
    if(r)overlay('recipes',html)
    else sheet('recipes',html)
  }
  function returnRecipes(){
    if(recipeOrigin==='cards')cards()
    else if(recipeOrigin==='pause')pause()
    else book()
  }
  function pause(){
    const r=run!
    const hit=r.contactNotice,attack=r.lastAttack
    const recent=[
      hit?time(hit.at)+'　'+hit.source+(hit.loss?' 扣血 '+Number(hit.loss.toFixed(1)):' 已擋下'):'',
      attack?time(attack.at)+'　'+names[attack.weapon]+(attack.crit?' 暴擊 ':' 命中 ')+Math.round(attack.amount):''
    ].filter(Boolean).join('　／　')
    const gear=[0,6].map(start=>'<div class="'+(start?'passive':'weapon')+'"><b>'+(start?'信物':'武器')+'</b>'+
      (r.deck.owned(start).map(i=>'<div>'+icon(i)+r.deck.label(i)+'<small>'+(r.deck.evolved.has(i)?'已進化':'Lv.'+r.levels[i])+'</small></div>').join('')||'<small>尚未取得</small>')+'</div>').join('')
    overlay('pause','<section class="paper rest"><div class="line"><h3>暫停</h3><b>'+at(r)+'　'+time(r.t)+'</b></div>'+
      '<div class="stats"><b>'+heroNames[r.hero]+'　Lv.'+r.level+'</b>'+money(r.coins)+
      '<span>生命　'+Math.ceil(r.hp)+' / '+r.maxHP+(r.shield?'　盾':'')+'</span><span>經驗　'+Number(r.xp.toFixed(2))+' / '+r.need+'</span>'+
      '<span>驅散　'+r.kills+' 隻</span><span>重抽　'+r.deck.rerolls+' 次</span>'+(r.revive?'<span>復活　1 次</span>':'')+'</div>'+
      (r.practice.some(Boolean)?'<small>修習　'+practice.map(([name],i)=>name+' '+r.practice[i]).join('　')+'</small>':'')+
      (r.favor>=0?'<small>出巡庇佑　'+favors[r.favor].slice(0,2).join('　')+'</small>':'')+
      growthRecord(heroes[r.hero] as Doll)+mealNote(r.meal)+'<div class="kit">'+gear+'</div>'+
      (r.savedBox?'<small>已保留供盒</small>':'')+
      (r.rumor>=0?'<small>'+radioName()+'　'+rumors[r.rumor]+broadcastText(r.rumor)+'</small>':'')+
      (recent?'<small>最近紀錄　'+recent+'</small>':'')+
      '<small class="key"><b>！斜紋要閃</b>　箭頭指向衝撞方向　≈ 涉水減速<br>金字＋白紙屑是命中　✦ 暴擊　碎成紙片是擊退<br>紅牌顯示扣血原因　綠牌是格擋或回復</small>'+
      '<small>'+briefing(r)+'</small>'+
      actions(button('recipes','合成表')+button('guide','教學')+button('sound',data.sound?'靜音':'開啟聲音')+button('leave','收隊')+primary('resume','繼續'))+'</section>')
  }
  function result(){
    const r=run!,won=r.end==='win',id=stages[stage]
    let first=false
    if(!stored){
      if(mode==='story'||mode==='hard'){
        first=finishChapter(data,stage,mode,r.t,won)
        if(won&&r.bossDown&&!data.pages.includes(id))data.pages.push(id)
      }else if(mode==='supply'&&won){
        data.fibers+=3
        if(!data.stamps.includes(site))data.stamps.push(site)
        register('tour'+site)
        if(site===0)progress('nine')
        if(site===3)progress('park')
      }else if(mode==='marathon')data.marathon=Math.max(data.marathon,Math.floor(r.t))
      data.coins+=r.coins;save();stored=true
      sfx(won?'clear':'dead')
    }
    const complete=first&&stampCount(data)===stampTotal
    const heading=won?(complete?'日夜全通':mode==='story'?'日巡完成':'天亮了'):r.end==='lost'?period(mode)+'中斷':'提早收隊'
    const next=won&&mode==='supply'?'紙穗 ＋3　・　可在修習折抵 30 枚':
      first&&mode==='story'?journal[stage]+locations[stage]+'夜巡開放。找魯班公買'+discountName(id)+'省 6 枚。':
      complete?'府城三站的日巡、夜巡都完成了。回街上看看紙偶吧！':
      won?'通關獎金已計入香油錢。':'香油錢已記在夜巡冊。'
    overlay('result','<div class="paper ticket">'+title(at(r)+'　／　'+heroNames[data.hero],heading)+
      '<b class="seal">'+(won?'通關':'收隊')+'</b><div class="line"><span>停留時間</span>'+time(r.t)+'</div><div class="line"><span>驅散紙妖</span>'+r.kills+' 隻</div><div class="line"><span class="money">'+icon(13)+'香油錢</span>＋'+r.coins+' 枚</div>'+
      '<div class="loadout">'+equipment()+'</div><p>'+next+'</p>'+
      (r.end==='lost'?'<p>最後受擊・'+(r.contactNotice?.source??'紙妖')+'。吃飯可永久提升這隻紙偶的能力。'+
        (mode==='hard'&&!r.revived?'也能在戰鬥中找土地公花 '+prices.revive+' 枚買一次復活。':'')+'</p>':'')+
      (won&&!r.touring&&r.bossDown?'<strong>首領插頁　'+bosses[stage]+'</strong>':'')+
      '<div class="line milestones"><span>日夜通關　'+stampCount(data)+' / '+stampTotal+'</span>'+visitButtons()+'</div>'+
      actions(button('retry','再挑戰')+button('back','回大街')+primary('routes','選關 →'))+'</div>')
  }
  function stopInTown(market:boolean){
    const id=market?'zaojun':'luban'
    close()
    home(market,heroes[data.hero])
    look(residents.find(r=>r.id===id)!.x,false)
    if(market&&data.orders.length){showOrder();return}
    if(market){quickMeal=true;visit(id)}
    else{
      register(id)
      aisle=lines.findIndex(line=>line.items===toyKinds)
      wood=toyKinds[0];displayStep=0
      dialog.showModal()
      workshop()
    }
  }
  function close(){
    quickMeal=false
    if(page==='settings')audition()
    freeze();scoreScene('street',page==='result');dialog.close();dialog.innerHTML='';run=undefined;draw=undefined;trigger.focus()
    if(ordered){ordered=false;showOrder()}
    walk.refresh()
  }
  function escape(){
    if(page==='run')pause()
    else if(page==='pause'||page==='trader')resume()
    else if(page==='leave')pause()
    else if(page==='intro')route()
    else if(page==='recipes')returnRecipes()
    else if(page==='pond')book()
    else if(page==='guide')finishGuide()
    else if(page==='route'||page==='training')roles()
    else if(page==='book')returnFromBook()
    else if(page==='settings'||page==='vendor')close()
    else if(page==='roles'||page==='result')close()
  }
  dialog.oncancel=e=>{e.preventDefault();escape()}
  dialog.onclick=e=>{
    if(page==='book'&&performance.now()<suppressClick){suppressClick=0;return}
    if((e.target===dialog||e.target===modal)&&page!=='run'&&page!=='guide'){
      escape()
      return
    }
    const target=(e.target as Element).closest('button')
    const cmd=target?.dataset.cmd
    const track=target?.dataset.listen
    if(!cmd)return
    const n=Number(cmd.match(/\d+$/)?.[0]??-1)
    if(cmd!=='tryWood')displayStep=0
    if(cmd==='tryWood'&&page==='vendor'&&speaker==='luban'&&canPreview()){
      displayStep=(displayStep+1)%(waresArt[wood-8]?.length??2)
      $('.samplePlinth img').setAttribute('src',furnishingArt(wood,displayStep))
    }
    else if(page==='vendor'&&cmd==='placeToy'&&playful(wood)&&data.stock[wood]>yard.used()[wood]){
      close()
      yard.placeToy(wood)
    }
    else if((page==='route'||page==='result')&&(cmd==='foodStop'||cmd==='toyStop'))stopInTown(cmd==='foodStop')
    else if(page==='result'&&cmd==='routes'){
      run=undefined;draw=undefined
      scoreScene('street',true)
      if(mode==='story'&&data.cleared.length===stages.length&&data.hard.length<stages.length)mode='hard'
      route()
    }
    else if(page==='book'&&cmd.startsWith('leaf'))leaf(n)
    else if(page==='book'&&cmd.startsWith('sample'))selectEntry(Number(cmd.slice(6)))
    else if(page==='book'&&(cmd==='prevLeaf'||cmd==='nextLeaf'))leaf(log.chapter+(cmd==='prevLeaf'?-1:1))
    else if(cmd==='close')close()
    else if(page==='vendor'&&['errand','takeJob','claimGift','extraJob','takeExtra','claimExtra'].includes(cmd))errand(speaker,cmd)
    else if(page==='vendor'&&cmd==='chat')chat(speaker)
    else if(page==='vendor'&&cmd==='counter')serveResident(speaker)
    else if(page==='vendor'&&cmd.startsWith('answer')){
      data.chat[speaker]=(data.chat[speaker]||0)|(n===3?4:n)
      save();chat(speaker,n)
    }
    else if(page==='vendor'&&speaker==='luban'&&cmd.startsWith('aisle')&&lines[n]){
      aisle=n;wood=lines[n].items[0];workshop()
    }
    else if(page==='vendor'&&speaker==='luban'&&cmd.startsWith('wood')&&catalogue[n]){
      wood=n;workshop()
    }
    else if(page==='vendor'&&speaker==='luban'&&cmd==='buyWood'&&buy(data,wood)){
      register('wood'+wood);save();yard.inventory(data.stock);workshop(catalogue[wood][1]+' ＋1')
    }
    else if(cmd.startsWith('meal')&&meals[n]){dish=n;menu();$('[data-cmd='+cmd+']').focus({preventScroll:true})}
    else if(cmd==='order'&&orderMeal(data,dish,Date.now(),yard.tables())){
      save()
      ordered=true
      if(quickMeal||data.orders.length===yard.tables().length||data.coins<3)close()
      else{showOrder();menu()}
    }
    else if(cmd==='trade'&&page==='run'&&!run!.decision)trader()
    else if((cmd==='buyReroll'||cmd==='buyRevive')&&page==='trader'){
      const debit=run!.purchase(cmd==='buyReroll'?'reroll':'revive',data.coins)
      if(debit!==undefined){data.coins-=debit;save();trader()}
    }
    else if(cmd==='divine'&&data.coins>=1){
      data.coins--;data.fortune=nextFortune(data.fortune);progress('fortune');save();tellFortune()
    }
    else if(cmd==='book')book()
    else if(cmd==='recipes')recipes()
    else if(cmd==='returnRecipes')returnRecipes()
    else if(cmd==='pond')pond()
    else if(cmd==='rub'){data.print=true;register('story1');save();pond()}
    else if(cmd==='training'&&page==='roles')training()
    else if(page==='training'&&cmd.startsWith('train')){
      const price=fees[data.practice[n]]
      if(price&&data.coins>=cost(n)){
        data.coins-=cost(n);data.fibers-=Math.min(price/10,data.fibers);data.practice[n]++;save();training()
      }
    }
    else if(cmd==='roles')roles()
    else if(cmd==='fromBook')returnFromBook()
    else if(cmd==='motion'){toggleMotion();settings()}
    else if(cmd==='poses'){
      const url=new URL(location.href)
      url.searchParams.set('poses',selected()??'miko')
      location.assign(url)
    }
    else if(cmd==='streetGuide')streetGuide()
    else if(cmd==='backSettings')settings()
    else if(cmd==='light'){nextLight();settings()}
    else if(cmd==='walk'){walk.enable(!data.walking);close()}
    else if(cmd==='learn')finishGuide(true)
    else if(cmd==='teach'){data.taught=false;save();settings()}
    else if(cmd==='guide')guide(0)
    else if(cmd==='nextTip')guide(guideStep+1)
    else if(cmd==='prevTip')guide(guideStep-1)
    else if(cmd==='skip')finishGuide()
    else if(cmd==='route')route()
    else if(page==='settings'&&(track==='street'||track==='patrol')){
      if(!data.sound){data.sound=true;save();voice(true);settings()}
      audition(track)
    }
    else if(cmd==='sound'){data.sound=!data.sound;save();voice(data.sound);if(page==='pause')pause();else settings()}
    else if(page==='roles'&&cmd.startsWith('hero')&&heroes[n]){
      data.hero=n;save()
      mode=data.cleared.length===stages.length&&data.hard.length<stages.length?'hard':'story'
      route()
    }
    else if(page==='route'&&cmd.startsWith('mode')&&modes[n]&&(extras||n===0||n===2)){mode=modes[n];route()}
    else if(page==='route'&&mode==='supply'&&cmd.startsWith('tour')&&tours[n]){stage=2;site=n;intro()}
    else if(page==='route'&&mode==='marathon'&&cmd==='longRun'&&data.cleared.length){stage=2;site=0;intro()}
    else if(page==='route'&&cmd.startsWith('intro')&&(mode==='story'||mode==='hard')&&unlocked(data,n,mode)){stage=n;intro()}
    else if(cmd==='start'||cmd==='retry'){unlockAudio();void start()}
    else if(cmd==='pause')pause()
    else if(cmd==='resume')resume()
    else if(cmd==='leave')overlay('leave','<div class="paper">'+title('提早收隊','結束這一局？')+'<p>保留香油錢，本局不計通關。</p>'+actions(button('pause','取消')+primary('quit','確認收隊'))+'</div>')
    else if(cmd==='quit'){run!.end='quit';result()}
    else if(cmd==='hold'){run!.holdBox();if(run!.decision)cards();else resume()}
    else if(cmd==='reroll'){run!.reroll();cards()}
    else if(cmd.startsWith('take')){run!.pick(n);for(const id of run!.deck.evolved)register('evo'+id);if(run!.decision)cards();else resume()}
    else if(cmd==='back'){close();home(false,data.hero?'fox':'miko')}
  }
  window.addEventListener('keydown',e=>{
    if(!dialog.open)return
    if(page==='book'&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){e.preventDefault();if(!e.repeat)leaf(log.chapter+(e.code==='ArrowLeft'?-1:1));return}
    if(keyCodes.includes(e.code)){
      e.stopImmediatePropagation();if(page==='run'){e.preventDefault();keys.add(e.code)}
    }
    if(e.repeat)return
    if(page==='cards'&&/^[123]$/.test(e.key))dialog.querySelector<HTMLButtonElement>('[data-cmd=take'+(Number(e.key)-1)+']')?.click()
    if(e.code==='KeyP'){if(page==='run')pause();else if(page==='pause'||page==='trader')resume()}
  },true)
  window.addEventListener('keyup',e=>keys.delete(e.code))
  const away=()=>{if(dialog.open&&page==='run')pause()}
  window.addEventListener('blur',away)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)away()})
  function resize(){
    if(!dialog.open||!run||!draw)return
    draw.render(run,levelTime,reducedMotion.matches)
    positionMerchant()
    if(page==='guide')positionTip()
  }
  streetBook.onclick=()=>{fromStreet=true;dialog.showModal();log.choose(0);book()}
  document.getElementById('preferences')!.onclick=()=>{dialog.showModal();settings()}
  trigger.onclick=()=>{
    fromStreet=false
    const id=selected()
    if(id==='miko'||id==='fox')data.hero=heroes.indexOf(id)
    voice(data.sound);dialog.showModal();roles()
  }
  function eat(id:Doll,table:number){
    const index=data.orders.findIndex(o=>o.table===table&&o.readyAt<=Date.now())
    if(index<0)return
    const {trait,art}=meals[data.orders[index].dish]
    progress('supper')
    if(art==='pastry'||art==='tofu')progress('dessert')
    if(art==='rice'||art==='wagui')progress('rice')
    register('meal'+data.orders[index].dish)
    const raised=gain(affinity[id],trait)
    data.orders.splice(index,1)
    walk.refresh()
    save()
    return raised?dolls[id]+' 羈絆 ＋1\n永久'+traits[trait][0]+bonus(trait,1):traits[trait][0]+'已滿'
  }
  function playWith(id:Doll,kind:number){
    if(!playful(kind)||!yard.used()[kind])return ''
    if(!firstPlay(data.played,id,catalogue[kind][0]))return dolls[id]+'又玩了一次！'
    register('wood'+kind)
    save()
    const hearts=bond(id)
    return dolls[id]+' 羈絆 ＋1'+(hearts===3?'\n可以聽私房話了':hearts===8?'\n學會歡跳招手了':'')
  }
  function visit(id:Resident){
    if(dialog.open)return
    dialog.showModal()
    if(['luban','mazu','zaojun','yue-lao'].includes(id))register(id)
    if(id==='mazu')register('story0')
    serveResident(id)
  }
  function serveResident(id:Resident){
    if(id==='yue-lao')tellFortune()
    else if(id==='luban'){aisle=0;wood=0;displayStep=0;workshop()}
    else if(id==='zaojun'){dish=0;menu()}
    else if(isCook(id)){
      const pending=data.orders.filter(o=>o.readyAt>Date.now())
      const next=pending.find(o=>cooks[meals[o.dish].station]===id)
      const message=next?(next===pending[0]?'正在做':'接著做')+meals[next.dish].name+'。':'要點餐，找灶君就好。'
      vendor(id,'<p>'+message+'</p>'+actions(primary('close','返回')))
    }
    else chat(id)
  }
  function recordPiece(i:number,scene:District){
    register('wood'+i)
    const key=catalogue[i][0]
    if(['benchSeat','stoneStool','cane','round-stool','low-bench'].includes(key))progress('seat')
    if(['potPlant','flowerBed','bloom','sod'].includes(key))progress('garden')
    if(aquatic(i))progress('water')
    if(groundCover(i)&&scene==='market')progress('pave')
  }
  return {save,walk,visit,eat,playWith,resize,bond,encounter,kitchen:data,recordStreet,recordPiece}
}
