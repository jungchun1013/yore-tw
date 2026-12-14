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
const copy=english?{}:await fetch(new URL('./copy.json',import.meta.url)).then(r=>r.json())
const put=(el,key,en)=>{
  if(!english)el.dataset.copy=key
  el.textContent=english?en:copy[key]
}
if(!english){
  document.querySelectorAll('[data-copy]').forEach(el=>put(el,el.dataset.copy))
  document.addEventListener('copy-saved',({detail})=>{copy[detail.key]=detail.value})
}
const works = [
  ["glade","original","Woodland Keep","光色變奏","Light studies","I wanted to be able to walk from the castle gate to the sheep pen. Follow the stone steps down the hill and you’ll reach the lavender and the pasture. I kept both lighting studies.",[["day","冷調試作","Cool study"]]],
  ["sakura","replica","Cherry Blossom Crossing","動畫場景","Animation study","Would the branches brush the roof of the tram? I left room for the whole carriage to pass before putting the cherry trees and railings back. This is frame 120.",[["tram","路面","Street"],["rail","試景","Study"]]],
  ["corner","original","Hillside Corner","街道與視線","Street composition","There’s a shop under the tower, on the square by the fountain. You can’t see the terrace from there. Take the stone steps on the right and it comes into view just around the corner.",[["evening","黃昏試作","Dusk study"],["street","零件","Parts"]]],
  ["jiangnan","replica","Jiangnan Canal","材質與水色","Tinted water","As soon as I turned on the lamps at dusk, the canal changed colour. I tried treating the water like tinted glass to keep the blue-green and still show the depth under the bridge.",[]],
  ["stack","original","Stepped Courtyard","露台與量體","Stepped volumes","Each time I set an upper floor back, the floor below gained a little garden. I compared a few views from above to see where the stairs came out and which trees might hide an entrance.",[["sketch","草模","Blockout"],["assets","零件","Parts"]]],
  ["wetland","replica","Autumn Wetland","鏡頭與地層","Camera matching","I worked out the camera angle from six corners of the base. Once the view lined up, I could tell how far the stone house stood from the water and how much room to leave along the bank.",[["first","初版","First pass"],["pond","岸線","Shore"],
  ["house","石屋","House"]]],
  ["harvest","original","Castle and Lavender Pasture","砌石與階梯","Masonry","The ground slopes down from the castle gate to the sheep pen. The place I check most closely is the corner where the stone steps turn and meet the landing.",[]],
  ["ramune","replica","Old Ramune Shop","像素與結構","Pixel geometry","I like building the treetops one block at a time. I also moved the shop counter several times. Customers needed a walkway in front, and the shopkeeper needed room to stand behind it.",[]],
  ["spring","original","The Sleeping Spring","生物與地景","Creature and terrain","The cottage leans against a sleeping creature. Its walls follow the curve of the creature’s back. The clay render helped me see where the tail and the roof overlapped.",[["clay","白模","Clay"]]],
  ["bar","replica","Stone Bar","燈光與景深","Lighting and focus","I set the bar at one metre high and used it to size the stools, shelves and glasses. Look from low down for the lamplight, or from above to see the space I left for the bartender.",[["iso","等距","Isometric"]]],
  ["terrace","original","Three Springs","地形與水流","Terrain and water","Water spills over two ledges before it reaches the house. Climb the steps beside it and you’ll see that the flowers along the path are the same peach colour as the roof tiles.",[]],
  ["bakery","replica","Timber Bakery","木構剖面","Interior cutaway","With the outer wall off, you can see whether the stairs reach the mezzanine and exactly where the far end of each beam rests.",[]],
  ["orchard","original","Orchard Cider Stand","動線與停留點","Circulation","Someone coming out of the orchard to buy a drink takes a different path from someone wheeling apples to the press. I traced both routes on the plan.",[["plan","俯視","Plan"],["block","草模","Blockout"],
  ["early","初版","First pass"],["lineup","零件","Parts"]]],
  ["suiling","original","Suiling Village","即時 3D","Real-time 3D","The windmill has eight walls, so each deck board has to be narrower at the inner edge. It took 24 light boards and 24 dark ones to go all the way round.",[["mill","風車","Mill"]]]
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
  put($('#introNote'),mode,dark?'I tried several kinds of light for Woodland Keep. Dusk is my favourite. The grass is still in the sun and the tower windows are already lit.':'I added the bottom row of castle windows last. Look closely and you’ll see the one on the left tucked behind the roof and chimney.')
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
  tile.innerHTML=`<img loading="lazy" src="${img(w.id)}" alt="">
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
  ["plan","lenses1","Urban planning · Where do the paths lead?","Walk in through the stone arch on the left and you can go straight to the stand. The gate at the top right gives the carts a way into the orchard that keeps them clear of customers.","A leads to the country lane. B opens into the orchard."],
  ["plan","lenses2","Circulation · Where can people stop?","I left 1.4 metres for the main path and a metre for the path to the right of the stand. I moved the baskets to one side of the ladder. The gate now swings flat against the fence.","① Pick apples　② Press juice　③ Buy cider　④ Taste"],
  ["early","lenses3","Garden design · What opens up around the bend?","From the arch you see a table under the tree. Round the bend and the stand comes into view under its red roof. I put the apple press on what was once a patch of grass at the front left.","In the first version the front left corner was still grass."],
  ["orchard","lenses4","Floral design · What catches your eye first?","I wanted the apple tree to stand tallest, the red roof a little lower and the table and chairs lower still. To clear the roofline I brought the tree forward and to the left. The ladder and path had to move with it.","A sliver of space separates the canopy from the roof."]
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
      if(compact.matches)entry.append(figure)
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
  ["kit","original1","Check the parts library","I look through the stone walls and trees I’ve already made to see what I can use again."],
  ["clay","original2","Choose a place","I imagine the world first, then list six places in it. For this little cottage, the way the creature slept was enough to decide where the house could go."],
  ["street","original3","From landscapes to tableware","I look at the landscape, neighbourhood, streets, buildings and the objects inside. The sixth thing I study is how people use them."],
  ["plan","original4","Draw the routes","Walk from the street to the shop and pause at the door. Which way does it open? Can you still get past a queue? I put those details in the brief."],
  ["sketch","original5","Try three camera angles","I look at the same rough model from 24°, 30° and 35°, then check the entrances against the plan. Once I’ve picked the view, I list the parts."],
  ["block","original6","Check the colours","I block in the main colours, then switch to greyscale. If the canopy and roof merge, this is the easiest time to move the tree."],
  ["lineup","original7","Compare sizes","I line up doors, windows, baskets and ladders to check their proportions. Once they’re in place, I look for gaps, floating objects and pieces poking through walls."],
  ["mill","original8","Test materials","I compare wood, metal and stone under the same light. The windmill deck uses two shades of timber, so you can follow the direction of the boards."],
  ["orchard","original9","Place the little things","I set a few baskets of apples beside the ladder and walk under the tree again. There has to be room to step off the bottom rung."],
  ["glade","original10","Try different lighting","I kept two versions of the castle, one warm gold and one blue-grey. With the camera fixed I could see how the light changed the roofs, grass and stone."],
  ["pond","original11","Get a second opinion","I ask someone who hasn’t worked on the model, or an AI, to compare the brief with wide shots and close-ups. A gap in the stairs needs fixing. If we disagree on the dusk light, I can keep both versions."],
  ["assets","original12","Archive the scene","I save each image with the script that made it. Reusable parts go into KIT. Mistakes I keep making go on the checklist."]
]
const reference=[
  ["first","reference1","Measure the base and shoreline","I mark the corners of the base, the banks and the buildings, then sort the points by whether they lie on the ground or a wall. This is the first wetland study."],
  ["wetland","reference2","Recover the camera angle","Six corners gave me a camera angle of about 31.9° above the horizon. Projected back onto the reference, the largest error was about 3.2 pixels. I could then locate the other points in the model."],
  ["kit","reference3","List the parts","I set aside pieces I can reuse. In the stone bar I fixed the counter height first, then checked the stools, shelves and glasses against it."],
  ["ramune","reference4","Compare the first model","I keep the camera still and compare outlines, positions and broad areas of colour. I fix cracks, intersections and scale errors first."],
  ["house","reference5","Look closely at the joints","I inspect the building, water’s edge and corners of the exposed soil layers. The tapered stone base, steps and foot of the wall have to meet from every angle."],
  ["bar","reference6","Keep the lighting studies","I saved a shallow-focus view and an isometric view of the bar. The lanterns are set to 2450 K and the fill to 2750 K. I keep the camera and light settings with each image so I can reproduce it."]
]
const names={kit:['共用零件庫','Toolkit'],clay:['白息原的靠屋 · 白模','Sleeping spring · clay'],street:['坡上轉角 · 門窗與鋪面','Hillside Corner · parts'],plan:['果園 · 俯視配置','Orchard · plan'],sketch:['疊院小樓 · 俯角比較','Stepped courtyard · cameras'],block:['果園 · 量體色稿','Orchard · colour blockout'],lineup:['果園 · 零件陳列','Orchard · parts'],mill:['穗鈴村 · 風車','Suiling · mill'],pond:['秋天濕地 · 岸線','Wetland · shore'],assets:['疊院小樓 · 零件陳列','Stepped courtyard · parts'],first:['秋天濕地 · 初版','Wetland · first pass'],house:['秋天濕地 · 石屋','Wetland · house']}
choices($('#routes'),[t('原創場景','Original'),t('參考圖復刻','Recreation')],i=>{
  accordion($('#steps'),i?reference:original,([id],n,entry)=>{
    const label=names[id]?t(...names[id]):works.find(w=>w.id===id).title
    $('#processPic').src=img(id)
    $('#processPic').alt=label
    $('#processLabel').textContent=label
  },i?1:0)
})
$('#processZoom').onclick=()=>zoom($('#processPic').src,$('#processPic').alt,()=>modal.close())
const gates=[
  ["Camera lock","Are entrances visible, paths clear and the silhouette legible at thumbnail size?"],
  ["First assembly","Check close-ups for broken faces, gaps and intersections. Confirm the lighting direction before detailing."],
  ["Final review","Check the brief against composition, light, materials and joints. Record outstanding issues."]
]
gates.forEach(([heading,body],i)=>{
  const el=document.createElement('div')
  el.className='gate'
  el.innerHTML='<b>'+number(i+1)+'</b><strong></strong><p></p>'
  put(el.querySelector('strong'),'gate'+i+'Title',heading)
  put(el.querySelector('p'),'gate'+i+'Body',body)
  $('#gates').append(el)
})
