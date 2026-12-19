const $ = selector => document.querySelector(selector)
const english = document.documentElement.lang === 'en'
const t = (zh,en) => english ? en : zh
const img = name => new URL('./images/'+name+'.webp',import.meta.url).href
const number = n => String(n).padStart(2,'0')
const modal = $('#viewer'), panel = $('#panel')
const language = $('.language')
const alternate = document.querySelector(english ? 'link[hreflang^="zh"]' : 'link[hreflang="en"]')
language.href = alternate ? new URL(alternate.href).pathname : (english ? '/zh-TW/miniatures/' : '/miniatures/')
language.textContent = t('EN','繁中')
language.onclick = () => {language.hash = location.hash}
const copy=english?{}:await fetch(new URL('./copy.json?v=4',import.meta.url)).then(r=>r.json())
const put=(el,key,en)=>{
  if(!english)el.dataset.copy=key
  el.textContent=english?en:copy[key]
}
if(!english){
  document.querySelectorAll('[data-copy]').forEach(el=>put(el,el.dataset.copy))
  document.addEventListener('copy-saved',({detail})=>{copy[detail.key]=detail.value})
}
const works = [
  ["glade","original","Woodland Keep","光色變奏","Light studies","Five sheep in the pen, one grazing outside the castle. To give the sixth a way home, I moved the gate along by one fence panel.",[["cool","冷調試作","Cool study"]]],
  ["sakura","replica","Cherry Blossom Crossing","動畫場景","Animation study","I stopped the tram at frame 120, just as it slips between the cherry trees. That little gap above the roof has to last the entire length of the carriage.",[["tram","路面","Street"],["rail","試景","Study"]]],
  ["corner","original","Hillside Corner","街道與視線","Street composition","Find the fountain by day and stay there until dusk. As the white walls darken you can pick out which neighbours have turned their lights on.",[["evening","黃昏試作","Dusk study"],["street","零件","Parts"]]],
  ["jiangnan","replica","Jiangnan Canal","材質與水色","Tinted water","The bit I remember best is a small patch of water under the bridge. Lighting the lamps changed the colour of the whole canal. I tried treating the water like tinted glass to let light through and keep that blue-green.",[]],
  ["stack","original","Stepped Courtyard","露台與量體","Stepped volumes","Set the upstairs room back by half its depth and the neighbours downstairs get a garden. Follow the stairs in the blockout and count the gardens on the way up.",[["sketch","草模","Blockout"],["assets","零件","Parts"]]],
  ["wetland","replica","Autumn Wetland","鏡頭與地層","Camera matching","How wide was the bank in the picture? I lined up the six visible corners of the base with my camera. That gave me a way to measure the little strip of land between the house and the water.",[["first","初版","First pass"],["pond","岸線","Shore"],["house","石屋","House"]]],
  ["harvest","original","Castle and Lavender Pasture","砌石與階梯","Masonry","Zoom in where the stairs turn. Two rows of stone approach the landing from different directions. Somewhere in there, a mason has to cut a wedge.",[]],
  ["ramune","replica","Old Ramune Shop","像素與結構","Pixel geometry","Move the counter out and the shopkeeper can stand behind it. Now the customer is out in the rain. I kept going back to those two little strips of floor.",[]],
  ["spring","original","The Sleeping Spring","生物與地景","Creature and terrain","One wall of this cottage breathes. Switch to the clay render and follow the roof down to where the sleeping animal’s back takes the weight of the house.",[["clay","白模","Clay"]]],
  ["bar","replica","Stone Bar","燈光與景深","Lighting and focus","Pull a stool up to the counter. Where do your knees go? I gave the bar a height of one metre and fitted the stool to it. The glasses could wait.",[["iso","等距","Isometric"]]],
  ["terrace","original","Three Springs","地形與水流","Terrain and water","Follow the water upstream over two little falls. Take the steps back down and you’ll find a little of the peach roof colour in the flowers along the path.",[]],
  ["bakery","replica","Timber Bakery","木構剖面","Interior cutaway","With one wall of the bakery gone you can see the mezzanine from the street. I left both ends of the beams visible so you can work out what holds the floor up.",[]],
  ["orchard","original","Orchard Cider Stand","動線與停留點","Circulation","Wheel a load of apples to the press. Now carry a glass of cider over to the tree. Both trips take you past the stand. Only one lets you turn on a dime.",[["plan","俯視","Plan"],["block","草模","Blockout"],["early","初版","First pass"],["lineup","零件","Parts"]]],
  ["suiling","original","Suiling Village","即時 3D","Real-time 3D","It takes 24 light boards and 24 dark ones to get around the mill. Each board narrows against the wall. You find out how good your measurements were when board 48 meets board one.",[["mill","風車","Mill"]]]
].map(([id,type,en,a,b,body,extra],i)=>({
  id,kind:type==='original'?t('原創','Original'):t('復刻','Recreation'),
  get title(){return t(copy[id+'Title'],en)},topic:t(a,b),body,num:number(i+1),
  images:[[id,t('主圖','Main')],...extra.map(([name,z,e])=>[name,t(z,e)])]
}))
const work=id=>works.find(w=>w.id===id)

function choices(root, labels, change) {
  root.replaceChildren()
  labels.forEach((label,i)=>{
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>{
      for(const other of root.children) other.setAttribute('aria-pressed',String(other===button))
      change(i)
    }
    root.append(button)
  })
  root.firstChild.click()
}
const theme=$('#theme')
theme.setAttribute('aria-label',t('深色模式','Dark mode'))
function cover(dark){
  const mode=dark?'dark':'light'
  document.documentElement.dataset.theme=mode
  theme.setAttribute('aria-pressed',String(dark))
  theme.title=dark?t('切換亮色・坡上轉角','Light · Hillside Corner'):t('切換暗色・林間城堡','Dark · Woodland Keep')
  const w=work(dark?'glade':'corner')
  put($('#feature'),w.id+'Title',w.title)
  put($('#introNote'),mode,dark?'My favourite hour at the castle is just before dark. The tips of the grass are still in the sun, and somebody has lit the torches at the sheep pen.':'From the fountain you can see the castle, yet a table just up the hill is hidden from view. I like a place small enough to hold in one hand that still gives you a reason to turn a corner.')
  const views=dark?[t('黃昏','Dusk'),t('冷調','Cool')]:[t('日景','Day'),t('黃昏','Dusk'),t('零件','Parts')]
  choices($('#views'),views,i=>{
    const src=w.images[i][0]
    $('.still').src=img(src)
    $('.still').alt=w.title+' · '+views[i]
    $('.visual').dataset.frame=src
    $('.visual').onclick=()=>zoom(img(src),w.title,()=>modal.close())
  })
}
cover(document.documentElement.dataset.theme==='dark')
theme.onclick=()=>{
  cover(theme.getAttribute('aria-pressed')!=='true')
  try{localStorage.setItem('miniatures-theme',document.documentElement.dataset.theme)}catch{}
}

// Keep the preview in place while reading the index. On phones each entry has its own image.
const gallery=$('#gallery')
// Reserve the mobile catalogue before lazy loading so links to the tutorials stay put.
const ratios={glade:'4/5',sakura:'3/4',corner:'932/1198',jiangnan:1,stack:'4/5',wetland:'1242/1596',harvest:'1800/2052',ramune:'4/3',spring:'4/5',bar:'1242/1658',terrace:1,bakery:'9/7',orchard:'40/31',suiling:'20/17'}
function previewWork(i){
  const w=works[i]
  const tile=gallery.children[i]
  if(tile.hasAttribute('aria-current'))return
  gallery.querySelector('[aria-current]')?.removeAttribute('aria-current')
  tile.setAttribute('aria-current','true')
  $('#selectedImage').src=img(w.id)
  $('#selectedImage').alt=w.title
  put($('#selectedTitle'),w.id+'Title',w.title)
  $('#selectedTopic').textContent=w.topic
  $('#previewWork').onclick=()=>exhibit(i)
}
works.forEach((w,i)=>{
  const tile=document.createElement('button')
  tile.className='tile'
  tile.dataset.id=w.id
  tile.setAttribute('aria-haspopup','dialog')
  tile.innerHTML=`<img loading="lazy" style="aspect-ratio:auto ${ratios[w.id]}" src="${img(w.id)}" alt="">
    <span class="caption"><span class="index">${w.num}</span><strong></strong><span class="detail">${w.kind}</span></span>`
  put(tile.querySelector('strong'),w.id+'Title',w.title)
  tile.onfocus=()=>previewWork(i)
  tile.onpointerenter=e=>{if(e.pointerType!=='touch')previewWork(i)}
  tile.onclick=()=>exhibit(i)
  gallery.append(tile)
})
previewWork(0)
let release, turn, previous
function show(markup){
  panel.innerHTML=markup
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
  $('#close').focus({preventScroll:true})
}
$('#close').ariaLabel=t('關閉','Close')
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
modal.onclose=()=>{release?.();release=turn=previous=null;panel.replaceChildren()}
modal.onkeydown=e=>{
  if(e.key==='Escape'&&previous){e.preventDefault();previous()}
  if(turn&&['ArrowRight','ArrowLeft'].includes(e.key))turn(e.key==='ArrowRight'?1:-1)
}
function zoom(src,title,back){
  previous=back
  turn=null
  show(`<button class="large" aria-label="${t('返回','Back')}"><img src="${src}" alt=""></button>`)
  $('.large img').alt=title
  $('.large').onclick=back
}
function exhibit(i,frame=0){
  previous=null
  const w=works[i]
  turn=n=>exhibit((i+n+works.length)%works.length)
  show(`<article class="exhibit"><button class="expand" aria-label="${t('放大','Enlarge')}"><img alt=""></button><div class="notes">
    <span class="folio">${w.num}　/　${w.kind} · ${w.topic}</span><h3></h3><p></p>
    <div class="thumbs"></div><div class="paging"><button id="prev">←　${t('上一件','Previous')}</button><button id="next">${t('下一件','Next')}　→</button></div></div></article>`)
  put($('.notes h3'),w.id+'Title',w.title)
  put($('.notes p'),w.id+'Note',w.body)
  if(w.id==='glade') $('.notes p').after($('.intro .story-link').cloneNode(true))
  const first=frame
  choices($('.thumbs'),w.images.map(o=>o[1]),j=>{
    frame=j
    $('.expand img').src=img(w.images[j][0])
    $('.expand img').alt=w.title+' · '+w.images[j][1]
  })
  $('.thumbs').hidden=w.images.length===1
  if(first)$('.thumbs').children[first].click()
  $('.expand').onclick=()=>zoom($('.expand img').src,w.title,()=>exhibit(i,frame))
  $('#prev').onclick=()=>turn(-1)
  $('#next').onclick=()=>turn(1)
}
$('.orbit').onclick=async()=>{
  show(`<div id="model">${t('正在載入果園…','Loading the orchard…')}</div><div class="modelbar"><strong></strong>${t('拖曳旋轉，滾輪或雙指縮放','Drag to orbit · Scroll or pinch to zoom')}<button class="back" disabled>${t('重設視角','Reset')}</button></div>`)
  $('.modelbar strong').textContent=work('orchard').title+' · 3D'
  const root=$('#model'),reset=$('.modelbar button')
  try{
    const {mount}=await import('./orbit.js')
    if(!root.isConnected)return
    const dispose=await mount(root,reset)
    if(root.isConnected)release=dispose
    else dispose()
  }catch(e){
    root.innerHTML=`<img style="height:100%;max-height:60vh;object-fit:contain" src="${img('orchard')}" alt="">`
    reset.parentElement.textContent=t('這個裝置無法載入 3D，改顯示原始渲染圖。','3D unavailable. Showing the original render.')
  }
}

// Each note pairs one decision with a render from that stage.
const lenses=[
  ["plan","lenses1","Urban planning · Where do the paths lead?","I come through the arch on the left for a drink. I come through the top gate with a cart full of apples. Separate entrances save the queue from having to part for every cart.","A leads to the country lane. B opens into the orchard."],
  ["plan","lenses2","Circulation · Where can people stop?","The path beside the stand is a metre wide, the main lane 1.4 metres. To keep that whole metre I had to swing the gate flat against the fence. Find the four places where somebody stops to do something.","① Pick apples　② Press juice　③ Buy cider　④ Taste"],
  ["early","lenses3","Garden design · What opens up around the bend?","Stand under the arch. The first thing you see is a table in the shade. Round the tree and the stand under the red roof comes into view. In this early picture, where would you put the press?","In the first version the front left corner was still grass."],
  ["orchard","lenses4","Floral design · What catches your eye first?","I wanted three distinct heights, the tree, the red roof and the little table. With the leaves covering the ridge I could only see two. I brought the tree forward and left, taking the ladder and path with it.","A sliver of space separates the canopy from the roof."]
]
const compact=matchMedia('(max-width:720px)')
function accordion(root,rows,select,start=0){
  const section=root.closest('.case,.process')
  const figure=section.querySelector('figure')
  section.append(figure)
  root.replaceChildren()
  const buttons=rows.map(([image,key,title,body],i)=>{
    const entry=document.createElement('div')
    entry.className='step'
    const id=root.id+'-text-'+i
    entry.innerHTML=`<button aria-controls="${id}"><b class="step-num">${number(i+start)}</b><span></span></button><p id="${id}" hidden></p>`
    put(entry.querySelector('span'),key+'Title',title)
    put(entry.querySelector('p'),key+'Body',body)
    root.append(entry)
    const btn=entry.firstChild
    btn.onclick=()=>{
      for(const item of buttons){
        item.setAttribute('aria-expanded',String(item===btn))
        item.nextElementSibling.hidden=item!==btn
      }
      select(rows[i],i+start,entry)
      if(compact.matches){
        entry.append(figure)
        if(btn.getBoundingClientRect().top<0&&btn===document.activeElement)btn.scrollIntoView({block:'start',behavior:'instant'})
      }
    }
    return btn
  })
  buttons[0].click()
}
accordion($('#lens'),lenses,([image,key,title,body,label],n)=>{
  $('#casePic').src=img(image)
  put($('#caption'),key+'Caption',label)
  $('#casePic').alt=$('#caption').textContent
  // The square base fills 85.5% of the plan. Map layout.py metres to its bounds.
  const points=n===1?[[-5.35,-2.4,'A'],[5.05,5.35,'B']]:n===2?[[-1.9,2.7,1],[-.6,-4.05,2],[1.8,2.45,3],[-2,.3,4]]:[]
  const lines='<svg viewBox="-7 -7 14 14" aria-hidden="true"><path d="M-6 2.4H-5.35L-3.6 2.9 -1.4 3.1 .9 2.3 1.9 .6V-2.45M.9 2.3 3.2 1.2 4.8 -.8 5.05 -3V-6M1.9 .1 .4 0 -2 -.3M-.9 -.22 -1.35 -1.75 -1.9 -2.7M-.4 3.05 -.5 3.6 -.6 4.05"/></svg>'
  $('#markers').innerHTML=(n===2?lines:'')+points.map(([x,y,v])=>
    `<span style="left:${50+x*100/14}%;top:${50-y*100/14}%">${v}</span>`).join('')
},1)
compact.addEventListener('change',()=>{
  for(const section of document.querySelectorAll('.case,.process')){
    const parent=compact.matches?section.querySelector('[aria-expanded=true]').parentNode:section
    parent.append(section.querySelector('figure'))
  }
})

const original=[
  [["corner","hill-shops"],"original1","A street at ten in the morning","I picked ten on an early summer morning. The sun has reached the shops. How far would a shopkeeper have to roll out the awning to shade a customer? That gave me something to look for in photographs of Mediterranean streets.\n\nI kept an eye on two other things. How do doorsteps meet a slope? Where could you stretch a washing line between windows?"],
  [["hill-sketch","hill-angles"],"original2","Watch the roofs close over the street","Block in the houses, slope and stairs. Open Camera angles and go from 32° down to 16°. Watch the roofs in the foreground eat up the street behind them.\n\nI stopped at the middle picture. The camera looks down 22° with a 128 mm lens from an azimuth of −45°. It stayed put through a complete rearrangement of the street."],
  [["hill-areas","hill-sketch"],"original3","The biggest wall was the base","I gave each family of parts a colour, turned off shadows and counted pixels, leaving out the background. The sides of the base took up 28% of the model in the picture. Even the main building was smaller.\n\nI cut the base down to 1.25 units. Its share fell to 21.2%, with the main building at 24.4%. Those early counts put walls, tiles and paving first on my list."],
  [["street","hill-roofs"],"original4","How many times will I need this window?","I split a window into a frame and two shutters. Next door I can change the paint and close one shutter. Already it feels as though somebody else lives there.\n\nLay a tile and a paving stone against the frame for scale. The curved wall and tower cap each appear once, so they can wait until the street is settled."],
  [["hill-first","corner"],"original5","The arch I took down","In the first pass you walk under an arch to reach the steps. The wedge of a building, the arch and the stairs together owed too much to the reference. From the side, the building was barely thicker than a wall.\n\nI took out the arch, gave the low ground to a fountain square and ran seven steps up beside the shops. Try finding your way uphill again."],
  [["hill-plan","hill-front","hill-right"],"original6","Three views at one scale","Look down to measure the gap between cart and fountain. Come round to the front to see which windows the cart hides. From the right you can tell whether the top step meets the terrace.\n\nI made these pictures from the finished street. You can do this with blocks. Set the camera to orthographic and keep the scale fixed as you turn it."],
  [["walk","hill-plan","hill-carts"],"original7","From fountain to terrace","① Squeeze between the cart and fountain. ② Stop under the striped awning on the left, leaving room behind you. ③ Double back to the steps beside the white house. ④ Turn right for a seat under the pergola.\n\nI left space for this walk when I built the street and drew the line on the plan later. Switch to Plan. Can you get back to the fountain?"],
  [["hill-shops","hill-carts","hill-roofs"],"original8","A window behind the chimney","The wheels touch the street. What do the canopy posts rest on? Work your way up past awning brackets, sills and flowerpots.\n\nI put in the lowest row of castle windows last. The roof and chimney leave a sliver of the left window showing. It’s enough to give away a whole floor behind them."],
  [["hill-roofs","street","hill-shops"],"original9","Choosing tile colours at thumbnail size","In daylight the tiles run from orange to red. The stone changes much less. Blue-green shutters sit against matte plaster. I saved the bright glints for water and glass.\n\nShrink the picture. If you find yourself counting seams, bring the lightness of neighbouring tiles closer together and look again."],
  [["corner","evening"],"original10","When the steps fall into shade","Follow the shadow of the awning across the paving. Start with warm sun and a pale blue sky. Leave the camera alone, lower the sun on the left and shift the sky towards violet.\n\nOnce the steps fell into shade I switched on three 35 W street lamps. I adjusted the panes individually so each household could keep its own hours."],
  [["evening","corner"],"original11","Keep an eye on the white wall","The white corner shop was my colour reference. With Blender’s Filmic transform I moved exposure from +0.25 by day to +0.40 at dusk and multiplied saturation by 1.12. I kept gold in the light and violet in the shadows.\n\nCan you still count the floors on the shaded side? Can you pick out the divisions in the lit windows?"],
  [["corner","evening","hill-right"],"original12","One last walk","Look closely at the handrail. There’s a post on every tread. Check the landing from the side, then go back to the fountain and find the table one last time.\n\nI saved the model, script, camera and both lighting setups together. That’s how I could come back and take three new views for these notes."]
]
const reference=[
  [["bar","bar-early"],"reference1","Finding the camera in the picture","Trace the eave, the counter and the edge of the base. Block in the walls and cabinets. Move the camera until the lines agree and the eave hides the same shelves as it does in the picture.\n\nI ended up at an azimuth of −41.05° and an elevation of 16.5°. In the early study, how much can you see under the roof?"],
  [["bar-parts","bar-joint"],"reference2","A seat for the first customer","Use a metre-high bar as your ruler. Pull up a stool and imagine sitting there. Where do your knees go? Can you reach your glass?\n\nWait until the seat feels comfortable before making a second one. The cupboards, shelves and bottles can all take their size from the counter."],
  [["iso","bar-joint"],"reference3","Your turn behind the bar","Raise the camera to 24° and look down the bar from the right. Follow the boards to the stove. Imagine turning round with a plate in each hand. That tells you how deep the cabinets can be.\n\nIn the close-up, find the end of the worktop. Would an open cupboard door hit the post?"],
  [["bar-joint","bar-early","bar"],"reference4","Raising the front eave","Back at the low camera, the roof swallowed a good part of the shelving. Raising the whole roof would also move the ridge.\n\nI held the ridge in place and lifted the front eave by 30% of the counter height. The new pitch meant another look at every lantern hook, post top and beam."],
  [["bar-raw","bar"],"reference5","Stone and timber by firelight","At 2450 K the lanterns cast a warm pool on the wooden bar. I added a 2750 K fill to pick out the bottles and the oven door at the back.\n\nCompare the mortar joints beside the fire before and after grading. A saturation multiplier of 0.92 let the stone and wood keep some of their own colour."],
  [["bar","iso"],"reference6","One view for each side of the bar","Down at the counter, the foreground and background soften and I notice the light on the wood. From above I can work out how the stools, stove and aisle fit into such a small shop.\n\nThe camera moves here. For a colour comparison, go back one step to see the same frame twice."]
]
const viewLabels={
  corner:['日景','Day'],evening:['黃昏','Dusk'],street:['零件','Parts'],
  'hill-sketch':['早期草模','Blockout'],'hill-angles':['俯角比較','Camera angles'],
  'hill-first':['初稿','First pass'],'hill-areas':['分色圖','Area study'],
  'hill-shops':['店面','Shops'],'hill-roofs':['塔樓','Towers'],'hill-carts':['推車','Carts'],
  'hill-plan':['俯視','Plan'],'hill-front':['正面','Front'],'hill-right':['右側','Right'],
  walk:['動線','Walk'],bar:['定稿','Final'],iso:['俯角 24°','24° view'],
  'bar-early':['初稿','Early study'],'bar-parts':['零件','Parts'],'bar-joint':['吧台近照','Counter detail'],'bar-raw':['調色前','Before grading']
}
const routeName=t('動線依定稿補繪','Route traced on the final model')
const walk=$('#processZoom .walk')
const tutorialPic=$('#processPic')
choices($('#routes'),[work('corner').title,work('bar').title],i=>{
  const project=work(i?'bar':'corner')
  accordion($('#steps'),i?reference:original,([images],n)=>{
    const labels=images.map(id=>t(...viewLabels[id]))
    choices($('#processViews'),labels,j=>{
      const id=images[j]
      const traced=id==='walk'
      walk.toggleAttribute('hidden',!traced)
      tutorialPic.src=img(traced?'hill-plan':id)
      tutorialPic.alt=project.title+' · '+(traced?routeName:labels[j])
      $('#processLabel').textContent=number(n)+'　'+(traced?routeName:project.title)
    })
  },1)
})
$('#processZoom').onclick=()=>{
  zoom(tutorialPic.src,tutorialPic.alt,()=>modal.close())
  if(!walk.hasAttribute('hidden'))$('.large').append(walk.cloneNode(true))
}
const gates=[
  ["Outside the door","Shrink the picture to the width of a phone. Can you find the door and see how to get there?"],
  ["At the joint","Fill the screen with the top step. If you took one more step, would there be a floor under your foot?"],
  ["Back at the start","Put the first sketch beside the final picture. Can you still see the thing that made you want to build it?"]
]
gates.forEach(([heading,body],i)=>{
  const el=document.createElement('div')
  el.className='gate'
  el.innerHTML='<b>'+number(i+1)+'</b><strong></strong><p></p>'
  put(el.querySelector('strong'),'gate'+i+'Title',heading)
  put(el.querySelector('p'),'gate'+i+'Body',body)
  $('#gates').append(el)
})

// The translated copy and the catalogue are inserted after the initial fragment lookup.
if(location.hash==='#workflow')$('#workflow').scrollIntoView({behavior:'instant'})
