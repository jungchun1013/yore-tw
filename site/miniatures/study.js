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
const copy=english?{}:await fetch(new URL('./copy.json?v=3',import.meta.url)).then(r=>r.json())
const put=(el,key,en)=>{
  if(!english)el.dataset.copy=key
  el.textContent=english?en:copy[key]
}
if(!english){
  document.querySelectorAll('[data-copy]').forEach(el=>put(el,el.dataset.copy))
  document.addEventListener('copy-saved',({detail})=>{copy[detail.key]=detail.value})
}
const works = [
  ["glade","original","Woodland Keep","光色變奏","Light studies","I wanted to be able to walk from the castle gate to the sheep pen. Follow the stone steps down the hill and you’ll reach the lavender and the pasture. I kept both lighting studies.",[["cool","冷調試作","Cool study"]]],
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
  [["corner","hill-shops"],"original1","Collect references for a particular hour","I picked ten on an early summer morning. Look through the street references three times. Follow the slope where it meets the houses, then look at the shade over shopfronts, then at laundry and pots.\n\nWrite down one thing to borrow from each photograph. To show a breeze, for instance, leave a gap between walls for a washing line."],
  [["hill-sketch","hill-angles"],"original2","Choose the view with a blockout","Start with blocks for the slope, buildings and stairs. Leave the windows for later. Try looking down at 32°, 22° and 16° from the same direction. The higher view shows more paving. Go too low and the roofs hide the street behind them.\n\nI kept the middle view, 22° down with a 128 mm lens at an azimuth of −45°, even after rearranging the street."],
  [["hill-areas","hill-sketch"],"original3","Decide where to spend the time","Give each family of parts one flat colour. Turn off shadows and count the pixels, excluding the background. The exposed sides of the base took up 28% of the first study, more than the main building.\n\nI cut the base down to 1.25 units. Its share fell to 21.2%, with the main building at 24.4%. That early count put walls, roof tiles and paving first on my list."],
  [["street","hill-roofs"],"original4","Make a kit of repeating parts","Lay out a window frame, shutters, tiles and paving stones together. Use the window as a ruler to check the size of a tile or a stone.\n\nSeparate the shutters from the frame so you can vary the paint and opening angle without rebuilding the window. Save one-offs like the round corner wall and tower cap until the buildings are in place."],
  [["hill-first","corner"],"original5","Open the alley into a square","In my first pass the alley ran under an arch. The wedge-shaped building, arch and steps were too close to the reference, and the building looked paper-thin from the side.\n\nI took out the arch, opened up a square below and ran seven steps up beside the shops. Switch to the final view and trace a way from the fountain to the table uphill."],
  [["hill-plan","hill-front","hill-right"],"original6","Check the plan and two elevations","Use an orthographic camera and keep the scale fixed. Check the gap between the cart and fountain in plan. From the front, compare the heights of the tower, shops and carts. From the right, check that the top step meets the terrace.\n\nI rendered these three views from the finished model for this tutorial. You can run the same checks on a blockout."],
  [["walk","hill-plan","hill-carts"],"original7","Walk from the fountain to the terrace","① Enter between the cart and fountain. ② Turn left to browse under the striped awning, leaving space behind you for passers-by. ③ Double back and climb beside the white house. ④ Turn right to find the seats under the pergola.\n\nI left room for this walk when I laid out the street. I drew the line on the finished plan for this tutorial. Try walking it again with the line off."],
  [["hill-shops","hill-carts","hill-roofs"],"original8","Work up from the shopfronts","Start at the cart. Do both wheels touch the ground? Where do the canopy posts land? Follow the wall up past the awning supports to the sills and flowerpots.\n\nThe lowest row of castle windows went in last. The roof and chimney hide part of the left window. The sliver that shows is enough to suggest another floor behind them."],
  [["hill-roofs","street","hill-shops"],"original9","Build the palette in daylight","Lay out the red tiles, pale stone and blue-green shutters in daylight. Vary the tiles from orange to red and keep the shifts in stone much smaller. Let water and glass catch highlights. Keep the plaster matte.\n\nShrink the view. If individual tile seams are the first thing you notice, bring the values of neighbouring tiles closer together."],
  [["corner","evening"],"original10","Light the same street twice","Start with warm sunlight and pale blue sky light. Look at the shadows the awnings cast on the paving. For dusk, lock the camera, lower the sun on the left and shift the sky towards blue-violet.\n\nOnce the stairs fall into shade, switch on three street lamps at 35 W each. Vary the emission pane by pane so only some of the neighbours have turned their lights on."],
  [["evening","corner"],"original11","Use the white wall to judge the grade","I used the white corner shop as a reference. With Filmic, I moved exposure from 0.25 in daylight to 0.40 at dusk and set saturation to 1.12 for the evening grade. I kept gold in the highlights and violet in the shadows.\n\nSwitch between the two lighting setups. Can you still count the floors on the shaded wall and pick out individual panes in the lit windows?"],
  [["corner","evening","hill-right"],"original12","Review and save a reproducible scene","Zoom in on the handrail. There’s a post on each step. Check the landing from the right, then return to the wide view and follow the route from the fountain once more.\n\nKeep the model, build script, camera and both lighting setups together. That saved model let me come back and render the three orthographic views for this tutorial."]
]
const reference=[
  [["bar","bar-early"],"reference1","Match the counter in the reference","Trace three edges in the reference. Use the eaves, the front of the counter and the edge of the base. Block in the walls and cabinets, then move the camera until the lines agree and the same objects overlap.\n\nI settled on an azimuth of −41.05° and an elevation of 16.5°. Switch to the early study and see how much of the interior the roof hides."],
  [["bar-parts","bar-joint"],"reference2","Use the counter as a ruler","Set the counter height to one unit. Line up a stool, a cupboard and the shelves beside it before adding glasses, bottles and plates. Imagine sitting down. Is there room for your knees? Can you reach the glass?\n\nGet one stool right before duplicating it."],
  [["iso","bar-joint"],"reference3","Walk behind the bar","Raise the view to 24° and look in from the right end of the counter. Follow the floorboards from the end of the counter to the stove. Leave room to turn before deciding how deep the cupboards can be.\n\nIn the close-up, check where the worktop ends and whether the post gets in the way of a cupboard door."],
  [["bar-joint","bar-early","bar"],"reference4","Lift just the front eave","Go back to the low camera and see how much shelving shows below the tiles. Lifting the whole roof would also raise the silhouette of the building.\n\nI lifted the front eave by 0.3 times the counter height and kept the ridge in place. Recheck the lantern hooks, post tops and beams after changing the roof pitch."],
  [["bar-raw","bar"],"reference5","Balance lanterns and fill light","Set the lanterns to 2450 K and see where the light falls on the timber counter. Add a 2750 K fill so you can read the bottles and the oven door at the back.\n\nCompare the mortar joints beside the fire before and after grading. At a saturation multiplier of 0.92, the stone and timber still read as different materials."],
  [["bar","iso"],"reference6","Keep a second camera for the layout","The low view keeps the counter in focus and softens the foreground and background. I use it to look at the pools of light. The higher view shows how the stools, stove and aisle fit together.\n\nThese are two different camera positions. To judge the colour grade, go back one step and compare the same frame."]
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

// The translated copy and the catalogue are inserted after the initial fragment lookup.
if(location.hash==='#workflow')$('#workflow').scrollIntoView({behavior:'instant'})
