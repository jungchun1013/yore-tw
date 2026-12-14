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
  ["glade","original","Woodland keep","光色變奏","Light studies","Red roofs draw the eye down the walls to the sheep and flowers. A cooler sky tests whether the foliage and roofs still separate.",[["day","冷調試作","Cool study"]]],
  ["sakura","replica","Cherry crossing","動畫場景","Animation study","The track and tram clearances came before trees and fences. Frame 120 catches the tram at the crossing, where I checked the scale of the carriage against the trees and road.",[["tram","路面","Street"],["rail","試景","Study"]]],
  ["corner","original","Hillside corner","街道與視線","Street composition","A tower, shop and fountain establish three heights. The stairs reveal the square before the upper windows. A separate parts lineup lets me compare the scale of openings and paving.",[["evening","黃昏試作","Dusk study"],["street","零件","Parts"]]],
  ["jiangnan","replica","Canal crossing","材質與水色","Tinted water","The canal needs depth under the bridge and highlights in front. Subtle surface relief breaks up reflections, while the transmission tint keeps the water blue-green in warm light.",[]],
  ["stack","original","Stepped courtyard","露台與量體","Stepped volumes","Each setback makes a usable terrace. Three camera elevations and a plan help check sightlines between stairs, rooftop equipment, planting and the street entrance.",[["sketch","草模","Blockout"],["assets","零件","Parts"]]],
  ["wetland","replica","Autumn wetland","鏡頭與地層","Camera matching","Six measured corners anchor the camera. With the view fixed, the shoreline, house and exposed strata share the same coordinates. The window shadow sets the scale of the tabletop.",[["first","初版","First pass"],["pond","岸線","Shore"],["house","石屋","House"]]],
  ["harvest","original","Lavender pasture","砌石與階梯","Masonry","Steps and walls follow the slope. I checked the joints between treads, walls and landings along the route from gate to pasture.",[]],
  ["ramune","replica","Ramune shop","像素與結構","Pixel geometry","Clusters of blocks shape the foliage. Roof tiles and boards vary in colour at their own scales. Recessing the counter makes room for customers outside and a shopkeeper inside.",[]],
  ["spring","original","The sleeping spring","生物與地景","Creature and terrain","A sleeping creature determines the curve of the clearing and the placement of the hut. The clay study checks separation between the tail and roof.",[["clay","白模","Clay"]]],
  ["bar","replica","Stone bar","燈光與景深","Lighting and focus","A metre-high counter sets the scale. A low camera studies the light hitting the stone, while the isometric view reveals the workspace behind the bar.",[["iso","等距","Isometric"]]],
  ["terrace","original","Three springs","地形與水流","Terrain and water","Water links the three terraces, while steps take visitors to the house. Peach tiles and flowers repeat across the different levels.",[]],
  ["bakery","replica","Timber bakery","木構剖面","Interior cutaway","An open cutaway exposes stairs, mezzanine and load paths. I checked the beam ends and supports before arranging tables, chairs and counters.",[]],
  ["orchard","original","Orchard cider stand","動線與停留點","Circulation","At the boundary between lane and orchard, picking, pressing, buying and tasting each need a route and room to stop. This layout became my circulation test.",[["plan","俯視","Plan"],["block","草模","Blockout"],["early","初版","First pass"],["lineup","零件","Parts"]]],
  ["suiling","original","Suiling village","即時 3D","Real-time 3D","Each plank is narrower on the inside, joining the eight-sided mill to its outer railing. Twenty-four planks in each of two colours alternate around the full ring.",[["mill","風車","Mill"]]]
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
  theme.title=dark?t('切換亮色・坡上轉角','Light · Hillside corner'):t('切換暗色・林間城堡','Dark · Woodland keep')
  const w=work(dark?'glade':'corner')
  put($('#feature'),w.id+'Title',w.title)
  put($('#introNote'),mode,dark?'Of all the light studies for the keep, I like this one best. The grass is still in the sun, and the tower windows are already lit.':'The last thing I added was the bottom row of castle windows. Look closely. The one on the left is tucked behind the roof and chimney.')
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
  ["plan","lenses1","Context · Where do the gates lead?","The arch leads to a country lane and the gate to the orchard. At their junction the stand serves passers-by without sending them through the growing area.","The west entrance and north orchard gate."],
  ["plan","lenses2","Circulation · Where do people stop?","A 1.4 m path leads to the counter. A 1 m cart path passes on the right. Move the baskets away from the ladder and swing the gate back against the fence, then check each branch.","Four stops for picking, pressing, buying and tasting."],
  ["early","lenses3","Garden · What comes into view?","From the arch the table comes first, then the red roof. The early version left the near lawn empty. Adding a press meant adding an approach and space to operate it.","Early pass, before the press was added."],
  ["orchard","lenses4","Composition · What leads the eye?","The tree, roof and seating set three heights. Moving the tree southwest to clear the ridge also moved the ladder and path. One change to the silhouette changed how people walk.","Revised view with a clear roofline and a path to the press."]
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
  ["kit","original1","Inventory","Check prior subjects and parts. Reuse masonry and planting methods while keeping a distinct silhouette."],
  ["clay","original2","Find a setting","Start with a world and mood. Compare six directions for variety, appeal, coherence and consistency. A sleeping creature alone can determine a cottage site and snow line."],
  ["street","original3","Research at six scales","Study landscape, infrastructure, street furniture, architecture, tabletop objects and finally how people use the place. The last layer determines circulation."],
  ["plan","original4","Plan movement","Write a sixteen-part brief. Review context, movement, sequence and composition. Identify each object’s use, footprint and connections."],
  ["sketch","original5","Compare cameras","Use simple volumes to compare 24°, 30° and 35° elevations against a plan. Lock the camera, then list parts."],
  ["block","original6","Block in colour","Add local colours and rough light. Inspect values in greyscale so the roof and crown separate before detailing."],
  ["lineup","original7","Build a parts lineup","Line up parts at a common scale. Join and trim geometry before bevels. Inspect the first assembly for intersections, gaps and unsupported parts."],
  ["mill","original8","Check materials","Compare wood, stone and metal in neutral light. Alternating timber tones reveal the direction of the planks around the mill."],
  ["orchard","original9","Dress the scene","Baskets suggest a recent harvest, but the ladder needs a clear landing. Walk the paths again after placing props."],
  ["glade","original10","Compare light studies","Compare two or three lighting passes. Keep local colour separate from grading. The woodland keep retains warm and cool studies."],
  ["pond","original11","Review at two scales","An independent reviewer sees the brief, renders and details. Review composition, light, materials and joins, separating faults from matters of taste."],
  ["assets","original12","Archive and reuse","Archive renders, review notes and the matching scripts. Move reusable parts into the toolkit and recurring faults into future checks."]
]
const reference=[
  ["first","reference1","Measure the reference","Mark the base, banks and building corners. Separate points on ground and wall planes. The image shows an early wetland study."],
  ["wetland","reference2","Fit a camera","Six corners gave a camera elevation of about 31.9°. The largest reprojection error was about 3.2 pixels. Project the other points back into the model."],
  ["kit","reference3","List and build parts","Separate reusable elements. Set the counter height before checking seats, shelving and tableware."],
  ["ramune","reference4","Compare the first assembly","Use the fixed camera to compare silhouettes, positions and colour masses. Correct cracks, intersections and scale errors."],
  ["house","reference5","Inspect junctions","Check the building, water edge and substrate corners up close. Inspect the slope, steps and wall bases from more than one angle."],
  ["bar","reference6","Grade and archive","The bar keeps a depth-of-field shot and an isometric view. Lanterns use 2450 K and the fill uses 2750 K. Archive the settings with the render."]
]
const names={kit:['共用零件庫','Toolkit'],clay:['白息原的靠屋 · 白模','Sleeping spring · clay'],street:['坡上轉角 · 門窗與鋪面','Hillside corner · parts'],plan:['果園 · 俯視配置','Orchard · plan'],sketch:['疊院小樓 · 俯角比較','Stepped courtyard · cameras'],block:['果園 · 量體色稿','Orchard · colour blockout'],lineup:['果園 · 零件陳列','Orchard · parts'],mill:['穗鈴村 · 風車','Suiling · mill'],pond:['秋天濕地 · 岸線','Wetland · shore'],assets:['疊院小樓 · 零件陳列','Stepped courtyard · parts'],first:['秋天濕地 · 初版','Wetland · first pass'],house:['秋天濕地 · 石屋','Wetland · house']}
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
