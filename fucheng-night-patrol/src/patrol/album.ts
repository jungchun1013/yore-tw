import {fortIcon} from './fort'
import {fortNames} from './rules'
import {tours} from './outings'
import {banners} from './sights'
import {flooring} from '../theatre/flooring'
import {jobKey,client,directions,errands,token,type Journal} from './errands'
import {districts} from '../theatre/maps'
import {wares} from '../theatre/wares'
import './album.css'
import './binding.css'
import {drawInscription} from '../theatre/inscriptions'
import {art} from '../theatre/scenery'
import {catalogue,furnishingArt,playHint} from '../theatre/workshop'
import {meals} from './market'
import {newDishes} from './dishes'
import {traits,bonus} from './affinity'
import {spirits,weaponIds,mate,evolutions,names,evoEffects,locations} from './rules'
import anping from '../../docs/first-night/art/anping.png'

export const sections=['扉頁','紙妖','神明','地標','美食','家具','武器進化','地方傳說','委託']
export const places=['confucius','museum','hall','blueprint','chikan','hayashi','panggong']
const placeNames=['臺南孔廟','臺灣文學館','武德殿','藍晒圖','赤崁樓','林百貨','泮宮石坊','五條港','安平古堡']
const placeNotes=[
  '櫻花落在紅牆裡。沿著門前石磚路走到盡頭，便能轉往美食街。','紅磚牆上方有一座灰藍圓頂。書店店員常在石燈旁讀書。',
  '屋簷向兩側展開，天色一暗，格子窗便亮了。','白色的屋架留在藍牆上，穿過牆的樹枝卻是真的。',
  '樓下排著九座碑。夜巡過一回，再來冊子裡照照水。','最後一班升降機停在一樓。門縫亮起時，離開那道光。',
  '從榕樹旁穿過石坊，就能回到孔廟前。','水路穿過街屋。紙船運來一批貨，等人趁夜送往碼頭。',
  '白塔望著海。潮水高過沙洲時，有人說看得見鯨背。'
]
export {spirits} from './rules'
const locals=['打烊後，錶針開始倒著走。音波將至，走出斜紋帶或躲進中央。','船尾拖著一串紅印，往航道兩側讓開。','低頭蓄力後沿直線撲來，等牠站定再側身。']
const habits=['一路跟著腳步靠近。','站定蓄力後，會沿著預告的方向衝過來。','繞著彎靠近，會在腳下留下印記。']
const details=[
  '燈芯朝哪裡晃，流蘇就往反方向擺。','袋裡只裝了兩聲木屐響。','天晴也不肯把傘打開。',
  '打烊的鐘響了，掌櫃卻還在清點最後一袋貨。','碗裡的飯總是盛得滿滿的。','過彎時，棉繩比身子先轉。','沒人知道信裡寫了什麼。','碼頭上的每一包貨，都得先蓋過它的印。',
  '退潮以後，沙灘上多了一排小小的扇子。','大螯舉得高高的，像在替潮水指路。','額頭捲著一朵白浪。','紙船駛進城裡，才看見城也在海上。'
]
const gods=[
  ['huye','虎爺','府城大街','喜歡跟著小滿散步。把牠抱到桌邊，牠也能陪你吃飯。'],
  ['luban','魯班公','府城大街','木匠的祖師。帶著曲尺，在孔廟和文學館之間替人做家具。'],
  ['zaojun','灶君','美食街','在巷口記下每一筆點單。菜做好了，小廚師會替你送到桌上。'],
  ['mazu','媽祖','美食街','站在紅磚拱窗前，記得那位深夜出來買東西的姑娘。'],
  ['yue-lao','月老','美食街','在泮宮旁的榕樹下擺攤。一枚香油錢，換一支籤。'],
  ['tudigong','土地公','夜巡關卡','帶著金元寶來巡街。重抽要三十枚香油錢，復活要一百二十枚。']
]
const stories=[
  ['陳守娘','confucius','聽媽祖說起守娘','相傳守娘蒙冤而死，與永華宮廣澤尊王鬥法。有人說夜裡曾見青紅兩道光追逐。故事有多種講法，結尾常說到孔廟的節孝祠。'],
  ['馱碑的贔屭','chikan','通關後在扉頁取下拓片','赤崁樓前有九座石龜馱碑。相傳贔屭是龍的孩子，力氣大，喜歡背重物。夜巡故事裡，多出的第十道影子會替人引路。'],
  ['安平劍獅','anping','到安平古堡夜巡','安平人家門上的劍獅，有守護家宅的寓意。有人說這習俗隨移民渡海而來，也有人說源於水軍回家後掛在門前的裝備。']
]
const folioArt=(id:string)=>id==='anping'?anping:id==='panggong'||id==='confucius'?'./art/patrol/street/'+id+'.png':newDishes[id]??art(id)
const picture=(src:string)=>'<img alt="" draggable="false" src="'+src+'">'
type Item={key:string,name:string,art:string,line:string,text:string,hint:string}
export function entries(icon:(i:number,spirit?:boolean)=>string):Item[][]{
  const image=(id:string)=>id==='ports'?'<span class="harborPrint">'+['rice-shop','brick-townhouse','narrow-oden'].map(k=>picture(art(k))).join('')+'</span>':
    ['confucius','panggong'].includes(id)?'<img alt="" draggable="false" data-gate="'+id+'" src="'+folioArt(id)+'">':picture(folioArt(id))
  return [[],
    [...spirits.map((name,i)=>({key:'spirit'+i,name,art:icon(i,true),line:locations[i>=12?i-12:Math.floor(i/4)]+(i%4===3?'　首領':''),text:i>=12?locals[i-12]:details[i]+(habits[i%4]||''),hint:'到'+locations[i>=12?i-12:Math.floor(i/4)]+'遇見牠'})),
    ...fortNames.map((name,i)=>({key:'fort'+i,name,art:picture(fortIcon(i)),line:'赤崁樓'+(i===4?'　精英':''),hint:'到赤崁樓取材時遇見牠',text:[
      '封蠟還沒乾，契紙就沿著草坪追了上來。',
      '從望樓溜下來的單筒望遠鏡。鏡筒伸長時，往旁邊躲。',
      '筆尖蘸滿墨，搖搖晃晃地在你的落腳處蓋印。',
      '紅針一停，牠就會沿著針尖的方向衝出去。',
      '磚拱底下亮起兩隻眼睛。牠守著普羅民遮城的城門。'
    ][i]}))],
    gods.map(([id,name,line,text])=>({key:id,name,art:image(id),line,text,hint:id==='tudigong'?'在關卡裡拜訪土地公':'到'+line+'拜訪'+name})),
    [...placeNames.map((name,i)=>({key:places[i]??(i===7?'ports':'anping'),name,art:image(places[i]??(i===7?'ports':'anping')),line:i===6?'美食街':i<6?'府城大街':'夜巡關卡',text:placeNotes[i],hint:i<7?'移動街景，找到'+name:'進入'+name+'關卡'})),...tours.map(([name,line,text],i)=>({key:'tour'+i,name,art:picture(banners[i]),line,text,hint:'通關'+name+'取材副本'}))],
    meals.map(({name,art,trait},i)=>({key:'meal'+i,name,art:image(art),line:'美食街　・　'+traits[trait][0]+bonus(trait,1),text:['紙蝦歇在麵上，香菜只擱一片。','米飯蒸成一小座山，頂上灑了肉燥。','盛飯時，記得多留一匙滷汁。','薑絲浮在湯面，喝完再去吹海風。','把厚片吐司的蓋子輕輕掀開。','輕輕敲一下，糖香就從空心的餅裡跑出來。','趁外皮還酥，把蝦捲分給隔壁桌。','杯底還留著一點冬瓜糖。','杏仁香很淡，留給最後一口。'][i],hint:'在美食街吃過一次'})),
    catalogue.map((p,i)=>({key:'wood'+i,name:p[1],art:picture(furnishingArt(i)),line:!p[2]?'街坊委託　・　限定家具':'魯班公　・　'+p[2]+' 枚　・　'+p[3]+' 格',text:['把紙偶放上去歇歇腳。','把白花沿著木欄排開。','一人坐剛好，端菜請用餐桌。','輕碰葉尖，整株都會搖晃。','翻個面，接著下一段圍籬。','輕點燈籠就能點燈，再點一次熄燈。','放在美食街的水面，輕點花心就會亮。','在美食街碼頭放下紙鴨，點一下，牠會點頭。',...wares.map(w=>w[5]),...flooring.map(w=>w[5]),'文學館前的木板籬，一格一段，圍住剛種下的花。','把餐桌擺在美食街，料理就會送到最近的空桌。','緊靠餐桌左右擺放，留個位子等朋友。','兩個人並肩坐，剛好看紙船漂過。','石龜馱著一枚小小的朱印。','把公園的秋色種在門前。',playHint(i)+'，剛上色的花紋轉成了一圈。'][i],hint:!p[2]?(p[0]==='turtlePrint'?'找魯班公接九碑拓印':'找水果阿嬤接秋葉書信'):'在街上擺一次，或向魯班公購買'})),
    weaponIds.map((i,j)=>({key:'evo'+i,name:evolutions[j],art:icon(i),line:names[i]+'　＋　'+names[mate(i)],text:evoEffects[j],hint:'武器六級並持有配對信物，七分鐘後開供盒'})),
    stories.map(([name,id,hint,text],i)=>({key:'story'+i,name,art:image(id),line:'府城口傳　・　遊戲改編',text,hint})),
    errands.map(job=>({key:token(job),name:job.name,art:picture(job.art),line:districts[client(job).scene]+'　・　'+client(job).name,text:job.thanks,hint:job.goal}))
  ]
}
const two=(n:number)=>String(n).padStart(2,'0')
export function album(icon:(i:number,spirit?:boolean)=>string,seen:string[],journal:Journal={},extras=true){
  const all=entries(icon)
  const jobs=errands.filter(j=>extras||!j.extra||journal[j.extra]==='ready'||journal[j.extra]==='done')
  if(!extras){
    // Exclude unobtainable pages from the trial total. Keep earned items in old books.
    all[1]=all[1].filter(e=>!e.key.startsWith('fort')||seen.includes(e.key))
    all[3]=all[3].filter(e=>!e.key.startsWith('tour')||seen.includes(e.key))
    all[5]=all[5].filter((e,i)=>catalogue[i][2]||seen.includes(e.key)||jobs.some(j=>j.reward===catalogue[i][0]))
    all[8]=all[8].filter(e=>jobs.some(j=>token(j)===e.key))
  }
  const total=all.flat().length
  let chapter=0,item=0
  const marked=(e:Item)=>seen.includes(e.key)
  const count=(i:number)=>all[i].filter(marked).length
  const choose=(i:number)=>{
    const ready=i===8?jobs.findIndex(j=>journal[jobKey(j)]==='ready'):-1
    const taken=i===8?jobs.findIndex(j=>journal[jobKey(j)]==='taken'):-1
    item=ready>=0?ready:taken>=0?taken:Math.max(0,all[i].findIndex(marked));chapter=i
  }
  const read=(index:number)=>{item=index}
  function render(records:string){
    const list=all[chapter],entry=list[item]
    const street=import.meta.env.BASE_URL+'art/patrol/street/'
    const bookmarks=[picture(street+'icoCodex.webp'),icon(0,true),picture(art('luban')),picture(art('hayashi')),picture(art('danzi')),picture(street+'benchSeat.png'),icon(0),picture(art('redgate')),picture(errands[0].art)]
    const contents=sections.map((name,i)=>'<button data-cmd="leaf'+i+'" aria-current="'+(i===chapter)+'">'+bookmarks[i]+name+'</button>').join('')
    const left=chapter===0?
      '<div class="front"><div class="bookTitle">府城夜巡<em>臺南</em></div><div class="printSky">'+imageMuseum()+'</div><div class="index">'+
        sections.slice(1).map((name,i)=>'<button data-cmd="leaf'+(i+1)+'">'+name+'<s></s><small>'+count(i+1)+' / '+all[i+1].length+'</small></button>').join('')+'</div></div>':
      '<div class="shelfTitle"><h3>'+sections[chapter]+'</h3><small>'+count(chapter)+' / '+list.length+'</small></div><div class="samples '+(list.length>9?'many':'')+'">'+
      list.map((entry,i)=>'<button data-cmd="sample'+i+'" class="'+(marked(entry)?'inked':'unseen')+'" aria-pressed="'+(i===item)+'"><span class="samplePic">'+entry.art+'</span>'+entry.name+(chapter===8&&!marked(entry)&&journal[jobKey(jobs[i])]?'<small class="jobState">'+(journal[jobKey(jobs[i])]==='ready'?'可回報':'進行中')+'</small>':'')+'</button>').join('')+'</div>'
    const hint=chapter===8?directions(jobs[item],journal):entry?.hint
    const right=chapter===0?records:
      '<div class="specimen" aria-live="polite"><div class="folioLine">第 '+two(chapter)+' 卷　／　'+two(item+1)+'</div>'+
      '<div class="mounting '+(marked(entry)?'inked':'unseen')+'">'+entry.art+(marked(entry)?'<strong>已錄</strong>':'')+'</div>'+
      '<h3>'+entry.name+'</h3><b>'+entry.line+'</b><p>'+((chapter===6||marked(entry))?entry.text:'')+'</p>'+
      (marked(entry)?'':'<small class="discover">'+hint+'</small>')+
      (chapter===6?'<button data-cmd="recipes" class="bare">合成表 ↗</button>':'')+'</div>'
    return '<section class="album" aria-label="夜巡冊"><div class="folioHead"><button data-cmd="fromBook" class="bare">← 返回</button><b>夜巡冊</b><small>收錄　'+all.flat().filter(marked).length+' / '+total+'</small></div>'+
      '<nav class="tabs">'+contents+'</nav><div class="binding"><div class="spread"><article class="verso">'+left+'</article><article class="recto">'+right+'</article></div></div>'+
      '<div class="leaves"><button data-cmd="prevLeaf" aria-label="上一頁" '+(!chapter?'disabled':'')+'>←</button><span>'+two(chapter*2+1)+'　·　'+two(chapter*2+2)+'</span><button data-cmd="nextLeaf" aria-label="下一頁" '+(chapter===sections.length-1?'disabled':'')+'>→</button></div></section>'
  }
  return {render,choose,read,get chapter(){return chapter},get count(){return all[chapter].length}}
}
export function inscribe(root:HTMLElement){
  for(const im of root.querySelectorAll<HTMLImageElement>('[data-gate]')){
    const temple=im.dataset.gate==='confucius'
    void im.decode().then(()=>{
      if(!im.isConnected)return
      const cv=document.createElement('canvas')
      const h=temple?218:191
      cv.width=Math.round(im.naturalWidth*h*2/im.naturalHeight);cv.height=h*2
      const ctx=cv.getContext('2d')!
      ctx.drawImage(im,0,0,cv.width,cv.height)
      ctx.scale(2,2)
      drawInscription(ctx,temple,cv.width/4,h*(temple?.404:.17))
      im.replaceWith(cv)
    }).catch(()=>{})
  }
}
function imageMuseum(){return picture(art('museum'))}
// Turn the old leaf over the new one. Its printed face is inert and never
// duplicates form controls in the accessible tree.
export function turn(root:HTMLElement,old:HTMLElement,forward:boolean){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return
  const spread=root.querySelector<HTMLElement>('.spread')!
  old.querySelectorAll('.turning,.previousSheet').forEach(el=>el.remove())
  old.querySelectorAll('[data-cmd]').forEach(el=>el.removeAttribute('data-cmd'))
  const direction=forward?-1:1
  const duration=510
  const mobile=matchMedia('(max-width:780px)').matches
  const leaf=mobile?old:old.querySelector<HTMLElement>(forward?'.recto':'.verso')!
  leaf.inert=true
  leaf.setAttribute('aria-hidden','true')
  if(mobile){
    leaf.classList.replace('spread','previousSheet')
    leaf.style.transformOrigin=forward?'left':'right'
    spread.append(leaf)
    const anim=leaf.animate([{transform:'rotateY(0)'},{transform:'rotateY('+direction*94+'deg)',filter:'brightness(.81)'}],
      {duration:360,easing:'ease-in-out'})
    anim.onfinish=()=>leaf.remove()
    return
  }
  // Keep the stationary old page beneath the arriving page until the
  // moving sheet has crossed the spine. Turn the actual new print face up.
  const under=old.querySelector<HTMLElement>(forward?'.verso':'.recto')!
  const back=spread.querySelector<HTMLElement>(forward?'.verso':'.recto')!
  under.inert=true
  under.setAttribute('aria-hidden','true')
  under.classList.add('turning')
  leaf.classList.add('turning')
  spread.append(under,leaf)
  const options={duration,easing:'cubic-bezier(.36,.08,.28,1)'}
  leaf.animate([{transform:'rotateY(0deg)'},{transform:'rotateY('+direction*90+'deg)',filter:'brightness(.84)',offset:.5},
    {transform:'rotateY('+direction*180+'deg)'}],options)
  const anim=back.animate([{transform:'rotateY('+(-direction*180)+'deg)'},{transform:'rotateY('+(-direction*90)+'deg)',filter:'brightness(.84)',offset:.5},
    {transform:'rotateY(0deg)'}],options)
  anim.onfinish=()=>{under.remove();leaf.remove()}
}
