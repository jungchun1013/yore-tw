import {fenceArt} from './fences'
import {waresArt} from './wares'
import {previewRecord,chime} from './score'
import type {District} from './maps'
import {tableColumns,tileDepth,smallTableX,widths,gates,origin,tilePitch} from './maps'
import {placementLines} from './placementLines'
import {servingWidth} from './dollMotion'
import {benchKind,stoolKind,tableKind,catalogue,lines,starterStock,groundCover,aquatic,furnishingArt,playful,playHint} from './workshop'
import {shortMotion} from './puppet'
import {art} from './scenery'
const streetArt=(key:string)=>import.meta.env.BASE_URL+'art/patrol/street/'+key+(key.startsWith('ico')?'.webp':'.png')
const kinds=catalogue.map(p=>p[0])
const names=catalogue.map(p=>p[1])
const sizes=catalogue.map(p=>p[4])
const spans=catalogue.map(p=>p[3])
const trayOrder=[...lines[0].items,...kinds.map((_,i)=>i).filter(i=>!lines[0].items.includes(i))]
const isFence=(i:number)=>kinds[i]==='fencePiece'||kinds[i]==='pickets'
const categories=['全部','桌椅','庭園','燈飾','擺設','鋪地','水上']
function categoryOf(i:number){
  if(groundCover(i))return '鋪地'
  if(aquatic(i))return '水上'
  if([tableKind,stoolKind,benchKind].includes(i)||['benchSeat','stoneStool','cane','marketCloth'].includes(kinds[i]))return '桌椅'
  if(['flowerBed','potPlant','fencePiece','pickets'].includes(kinds[i]))return '庭園'
  if(['lantern','octagon','terrazzo'].includes(kinds[i]))return '燈飾'
  return '擺設'
}
export function strip(){
  const actions=[['showCast','miko','角色'],['streetBook','icoCodex','夜巡冊'],['arrange','icoArrange','家具'],['preferences','icoSettings','設定']]
  return `<button id="patrol" aria-label="開始夜巡"><img draggable="false" alt="" src="${streetArt('icoRounds')}"><span>夜巡</span></button>
    <div class="street-strip">`+actions.map(([id,key,text])=>
    '<button id="'+id+'" aria-label="'+text+'"><img draggable="false" alt="" src="'+(key==='miko'?art(key):streetArt(key))+'"><span>'+text+'</span></button>'
  ).join('')+'</div><div id="trayTabs" role="group" aria-label="家具分類">'+categories.map(name=>'<button data-category="'+name+'">'+name+'</button>').join('')+'</div><div id="furniture"><button class="trayArrow" id="trayBack" aria-label="上一排家具"><svg viewBox="0 0 20 20"><path d="m13 4-6 6 6 6"/></svg></button><div id="pieces">'+trayOrder.map(i=>'<button data-place="'+i+'" aria-label="'+names[i]+'" title="'+names[i]+'"><img draggable="false" alt="" src="'+furnishingArt(i)+'"></button>').join('')+
    `</div><button class="trayArrow" id="trayNext" aria-label="下一排家具"><svg viewBox="0 0 20 20"><path d="m7 4 6 6-6 6"/></svg></button><button id="done">完成</button></div>
    <div id="pieceActions" role="group" aria-label="家具操作" hidden>
      <button id="flip" aria-label="翻面" title="翻面">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2v20" stroke-dasharray="2 3"/>
          <path d="M8.5 5 2 18h6.5Z" fill="currentColor"/>
          <path d="m15.5 5 6.5 13h-6.5Z"/>
        </svg>
      </button>
      <button id="remove" aria-label="移除" title="移除">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.5 6h17M9 6V3h6v3M5.5 6l1 13.5Q6.6 21 8 21h8q1.4 0 1.5-1.5l1-13.5M10 10l.3 7m3.7-7-.3 7"/>
        </svg>
      </button>
    </div>`
}

type View={scene:District,left:number,curb:number,roadStart:number,roadEnd:number,scale:number}
type Piece={kind:number,x:number,d:number,flip:boolean,table?:number}
export type FurnitureAction={kind:number,el:HTMLButtonElement,activate:()=>void}
export function furnishings(app:HTMLElement,view:()=>View,unselect:()=>void){
  const $=(s:string)=>app.querySelector<HTMLButtonElement>(s)!
  const actions=app.querySelector<HTMLElement>('#pieceActions')!
  const layer=document.createElement('div')
  layer.id='objects'
  $('#cast').append(layer)
  const fixed=document.createElement('div')
  fixed.className='supper fixedTable'
  fixed.dataset.table='-1'
  fixed.dataset.x=String(smallTableX)
  fixed.dataset.row='-1'
  fixed.setAttribute('aria-label','灶君小桌')
  fixed.innerHTML='<img alt="" draggable="false" src="'+furnishingArt(tableKind)+'"><output></output>'
  layer.after(fixed)
  let layoutChanged:(()=>void)|undefined
  const key='fucheng.street.furniture.v1'
  const saved:Record<District,Piece[]>={market:[],landmarks:[]}
  let seeded=false
  try{
    const data=JSON.parse(localStorage.getItem(key)||'{}')
    seeded=data.diningVersion===1
    for(const s of ['market','landmarks'] as const)if(Array.isArray(data[s])){
      saved[s]=data[s].filter((o:Piece)=>o&&kinds[o.kind]&&Number.isFinite(o.x)&&Number.isFinite(o.d))
    }
  }catch{/* local only */}
  // Seed only once. An empty street after the player packs up is intentional.
  if(!seeded&&!saved.market.some(o=>o.kind===tableKind)){
    // Leave existing decorations alone, including any custom floor plan.
    if(!saved.market.length){
      const floor=(key:string,col:number,row:number)=>{
        const kind=kinds.findIndex(k=>k===key)
        saved.market.push({kind,x:(col+spans[kind]/2)*tilePitch,d:row/3,flip:false})
      }
      for(const col of tableColumns)floor('carpet',col-1,2)
      for(const center of [15,47]){
        for(let i=-3;i<=3;i++)floor(Math.abs(i)===3?'bloom':'ceramic',center+i,3)
      }
      for(let row=0;row<4;row++){
        for(const col of [32,33])floor('cobbles',col,row)
        for(const col of [31,34])floor(row%2?'bloom':'sod',col,row)
      }
    }
    for(const [table,col] of tableColumns.entries()){
      const x=(col+.5)*tilePitch
      saved.market.push({kind:tableKind,x,d:1/3,flip:false,table})
      for(const side of [-3,3])saved.market.push({kind:stoolKind,x:x+side*tilePitch,d:1/3,flip:false})
    }
    for(const col of [15,47])saved.market.push({kind:benchKind,x:(col+.5)*tilePitch,d:1,flip:false})
  }
  let nextTable=Math.max(3,...saved.market.map(o=>o.table??-1))+1
  const used=()=>kinds.map((_,i)=>[...saved.landmarks,...saved.market].filter(o=>o.kind===i).length)
  let owned=used().map((n,i)=>Math.max(starterStock(i),n))
  let category='全部'
  const tabs=app.querySelectorAll<HTMLButtonElement>('#trayTabs button')
  function inventory(stock:number[]){
    const market=view().scene==='market'
    tabs.forEach(tab=>{
      tab.hidden=!market&&tab.dataset.category==='水上'
      tab.setAttribute('aria-pressed',String(tab.dataset.category===category))
    })
    owned=stock
    const placed=used()
    app.querySelectorAll<HTMLButtonElement>('[data-place]').forEach(el=>{
      const i=Number(el.dataset.place)
      const count=owned[i]-placed[i]
      el.dataset.count=String(count)
      el.hidden=!owned[i]||(!market&&aquatic(i))||(category!=='全部'&&categoryOf(i)!==category)
      el.disabled=count<1
      el.title=names[i]+'　'+count+' 件'+(playful(i)?'　'+playHint(i):'')
    })
  }
  let held=-1,selected:Piece|undefined,last:District|undefined
  let moving=false
  const grid=document.createElement('div')
  grid.id='placement'
  grid.setAttribute('aria-hidden','true')
  $('#cast').before(grid)
  const outline=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const lines=document.createElementNS(outline.namespaceURI!,'path')
  outline.append(lines)
  const highlight=document.createElement('div')
  highlight.className='target'
  const ghost=document.createElement('img')
  ghost.id='previewPiece'
  ghost.alt=''
  ghost.hidden=true
  $('#stage').append(ghost)
  type Cell={col:number,row:number}
  const cells=new Map<string,HTMLElement>()
  const tileKey=(col:number,row:number)=>col+','+row
  const kind=()=>selected?.kind??held
  let active:(Cell & {valid:boolean})|undefined
  let flash=0
  function metrics(v:View,water=kind()<0?category==='水上':aquatic(kind())){
    const pitch=tilePitch
    const cols=Math.floor(widths[v.scene]/pitch+1e-8)
    const size=pitch*v.scale
    const depth=$('#stage').clientHeight-v.roadEnd
    const unit=depth/311/v.scale
    const edge=depth*.28
    const rowHeight=water?size:tileDepth*v.scale
    // The stone apron begins 32 source pixels above the waterline.
    const shore=v.roadEnd-depth*32/311-7*v.scale
    const market=v.scene==='market'
    const top=water?v.roadEnd+edge:market?shore-4*rowHeight:v.roadStart+rowHeight/2
    const rows=water?1:market?4:Math.max(1,Math.min(5,Math.floor((v.roadEnd-top)/rowHeight)))
    return {cols,pitch,size,rowHeight,rows,top,scene:v.scene,water,unit}
  }
  type Layout=ReturnType<typeof metrics>
  function reserved(col:number,m:Layout){
    const x=(col+.5)*m.pitch
    if(m.water){
      // Match both cut sections in paintQuay, including their scrolling seam.
      const u=(x-1130)/m.unit+1163
      const period=(u%1480+1480)%1480
      const half=m.pitch/2/m.unit
      return Math.abs(period-377)<175+half||Math.abs(period-1163)<130+half
    }
    const halfWidth=m.scene==='market'?26:54
    return Math.abs((col+.5)*m.pitch-gates[m.scene])<halfWidth+m.pitch/2
  }
  const anchors=new Map<Piece,Cell>()
  // Derive joins from the displayed cells after layout. A held section temporarily
  // leaves its row, and only a valid preview can connect to the remaining rails.
  const rails=new Map<string,{img:HTMLImageElement,cell:Cell,flip:boolean}>()
  const isRail=(i:number)=>kinds[i]==='fencePiece'
  function updateRails(preview?:Cell){
    const pending=preview&&tileKey(preview.col,preview.row)
    function apply(img:HTMLImageElement,{col,row}:Cell,flip:boolean){
      const joins=(key:string)=>rails.has(key)||key===pending
      const left=joins(tileKey(col-1,row)),right=joins(tileKey(col+1,row))
      const src=fenceArt('fencePiece',{left,right,flip,col})!
      if(img.src!==src)img.src=src
    }
    for(const {img,cell,flip} of rails.values())apply(img,cell,flip)
    if(preview)apply(ghost,preview,!!selected?.flip)
  }
  function preferred(o:Piece,m:Layout):Cell{
    const span=spans[o.kind]
    const col=Math.max(0,Math.min(m.cols-span,Math.round((o.x+origin[m.scene])/m.pitch-span/2)))
    const row=Math.max(0,Math.min(m.rows-1,Math.round(o.d*(m.rows-1))))
    return {col,row}
  }
  // Keep existing valid placements first. Reflow old saves and resized
  // layouts without overwriting their saved coordinates.
  function layoutPieces(items:Piece[],m:Layout){
    const occupied=new Set<string>()
    function fits({col,row}:Cell,span:number){
      for(let j=0;j<span;j++){
        if(reserved(col+j,m)||occupied.has(tileKey(col+j,row)))return false
      }
      return true
    }
    function assign(o:Piece,cell:Cell){
      anchors.set(o,cell)
      for(let j=0;j<spans[o.kind];j++)occupied.add(tileKey(cell.col+j,cell.row))
    }
    const displaced=items.filter(o=>{
      const cell=preferred(o,m)
      if(!fits(cell,spans[o.kind]))return true
      assign(o,cell)
      return false
    })
    for(const o of displaced){
      const start=preferred(o,m),span=spans[o.kind]
      let best=start,distance=Infinity
      for(let row=0;row<m.rows;row++)for(let col=0;col<=m.cols-span;col++){
        const d=(row-start.row)**2+(col-start.col)**2
        if(d<distance&&fits({row,col},span)){best={row,col};distance=d}
      }
      assign(o,best)
    }
  }
  function position(v:View,m:Layout,cell:Cell,i:number){
    return {width:groundCover(i)?m.size*spans[i]+'px':isFence(i)?m.size+'px':'',left:((cell.col+spans[i]/2)*m.pitch-v.left)*v.scale+'px',
      top:m.top+(cell.row+(groundCover(i)?1:.76))*m.rowHeight+'px'}
  }
  function traceGrid(m:Layout,preview?:Cell,span=0){
    lines.setAttribute('d',placementLines(m.cols,m.rows,m.size,(col,row)=>{
      if(preview&&preview.row===row&&col>=preview.col&&col<preview.col+span)return 'preview'
      return cells.get(tileKey(col,row))?.dataset.owner??''
    },m.rowHeight))
  }
  function clearPreview(retrace=true){
    clearTimeout(flash)
    if(highlight.parentNode){
      highlight.remove()
      if(retrace)traceGrid(metrics(view()))
    }
    if(retrace&&active&&isRail(kind())){
      updateRails()
      ghost.src=fenceArt('fencePiece',{flip:selected?.flip})!
    }
    active=undefined
    ghost.hidden=true
    ghost.classList.remove('invalid')
  }
  function drawGrid(v:View,m:Layout){
    clearPreview(false)
    grid.hidden=app.dataset.tools!=='yard'
    if(grid.hidden)return
    Object.assign(grid.style,{left:-v.left*v.scale+'px',top:m.top+'px',
      gridTemplateColumns:'repeat('+m.cols+','+m.size+'px)',gridAutoRows:m.rowHeight+'px'})
    const fragment=document.createDocumentFragment()
    cells.clear()
    const occupied=new Map<string,string>()
    const floor=kind()<0?category==='鋪地':groundCover(kind())
    for(const [index,obj] of saved[v.scene].entries()){
      if(moving&&obj===selected||aquatic(obj.kind)!==m.water||groundCover(obj.kind)!==floor)continue
      const {col,row}=anchors.get(obj)!
      for(let j=0;j<spans[obj.kind];j++)occupied.set(tileKey(col+j,row),'placed-'+index)
    }
    for(let row=0;row<m.rows;row++){
      for(let col=0;col<m.cols;col++){
        const node=document.createElement('i')
        const id=tileKey(col,row)
        if(occupied.has(id))node.dataset.owner=occupied.get(id)
        else if(!reserved(col,m)){
          node.className='available'
          node.dataset.owner=id
        }
        cells.set(id,node)
        fragment.append(node)
      }
    }
    grid.replaceChildren(fragment,outline)
    traceGrid(m)
    if(moving){
      ghost.src=furnishingArt(kind())
      ghost.style.width=groundCover(kind())?spans[kind()]*m.size+'px':''
      ghost.style.height=(groundCover(kind())?m.rowHeight:sizes[kind()]*v.scale)+'px'
      ghost.style.transform='translate(-50%,-100%) scaleX('+(selected?.flip&&!isRail(kind())?-1:1)+')'
    }
  }
  function mark(cell:Cell,span:number,valid:boolean){
    const m=metrics(view())
    highlight.classList.toggle('invalid',!valid)
    Object.assign(highlight.style,{left:cell.col*m.size+'px',top:cell.row*m.rowHeight+'px',
      width:span*m.size+'px',height:m.rowHeight+'px'})
    grid.insertBefore(highlight,outline)
    traceGrid(m,cell,span)
  }
  function preview(x:number,y:number){
    const v=view(),m=metrics(v)
    const span=spans[kind()]
    const row=Math.floor((y-m.top)/m.rowHeight)
    // Anchor even-width objects to the left of their two centre cells.
    const col=Math.floor((v.left+x/v.scale)/m.pitch)-Math.floor((span-1)/2)
    if(row<0||row>=m.rows){
      clearPreview()
      const limit=v.scene==='market'?metrics(v,true).top+m.size+40:v.roadEnd+50
      if(y>=v.roadStart-36&&y<limit){
        ghost.hidden=false
        ghost.classList.add('invalid')
        ghost.style.left=x+'px'
        ghost.style.top=y+'px'
      }
      return
    }
    if(active?.row===row&&active.col===col)return
    clearPreview(false)
    let valid=true
    for(let j=0;j<span;j++){
      if(!cells.get(tileKey(col+j,row))?.classList.contains('available'))valid=false
    }
    active={col,row,valid}
    if(isRail(kind())){
      updateRails(valid?active:undefined)
      if(!valid)ghost.src=fenceArt('fencePiece',{flip:selected?.flip})!
    }else if(kinds[kind()]==='pickets')ghost.src=fenceArt('pickets',{col})!
    mark(active,span,valid)
    Object.assign(ghost.style,position(v,m,active,kind()))
    ghost.hidden=false
    ghost.classList.toggle('invalid',!valid)
  }
  function positionActions(v:View,m:Layout){
    if(!selected||app.dataset.tools!=='yard'){
      actions.hidden=true
      return
    }
    const {left,top}=position(v,m,anchors.get(selected)!,selected.kind)
    const x=parseFloat(left)
    actions.hidden=x<0||x>window.innerWidth
    actions.style.setProperty('--piece-x',left)
    // Keep the entire grid tappable while carrying an existing piece.
    const above=parseFloat(top)-sizes[selected.kind]*v.scale-7
    actions.style.top=Math.round(moving?Math.min(above,metrics(v,false).top-7):above)+'px'
  }
  function tables(){
    const result=saved.market.filter(o=>o.kind===tableKind).map(o=>{
      const a=view().scene==='market'?anchors.get(o):undefined
      return {id:o.table!,x:a?(a.col+spans[o.kind]/2)*tilePitch:o.x,y:(a?.row??Math.round(o.d*3))*tileDepth+tileDepth}
    })
    return result.length?result:[{id:-1,x:smallTableX,y:0}]
  }
  function pan(){
    clearPreview()
    const v=view(),m=metrics(v)
    positionActions(v,m)
    fixed.style.left=(smallTableX-v.left)*v.scale+'px'
    grid.style.left=-v.left*v.scale+'px'
    saved[v.scene].forEach((o,i)=>{
      const el=layer.children[i] as HTMLButtonElement
      el.style.left=position(v,m,anchors.get(o)!,o.kind).left
    })
  }
  function render(){
    const v=view(),m=metrics(v),items=saved[v.scene]
    const open=app.dataset.tools==='yard'
    const floorEditing=open&&category==='鋪地'
    layer.classList.toggle('floorEditing',floorEditing)
    // Floor previews share the floor stacking context, behind all raised pieces.
    if(ghost.parentElement===layer)$('#stage').append(ghost)
    anchors.clear()
    const land=metrics(v,false),water=metrics(v,true)
    fixed.hidden=v.scene!=='market'
    const alley=Math.min(v.curb+25*v.scale,land.top-6*v.scale)
    Object.assign(fixed.style,{left:(smallTableX-v.left)*v.scale+'px',top:alley+'px',width:2*servingWidth*v.scale+'px'})
    layoutPieces(items.filter(o=>!aquatic(o.kind)&&!groundCover(o.kind)),land)
    layoutPieces(items.filter(o=>groundCover(o.kind)),land)
    layoutPieces(items.filter(o=>aquatic(o.kind)),water)
    if(last!==v.scene||layer.children.length!==items.length){
      layer.innerHTML=items.map((o,i)=>'<button data-piece="'+i+'" aria-label="'+names[o.kind]+'"><img draggable="false" alt="" src="'+furnishingArt(o.kind)+'"></button>').join('')
      items.forEach((o,i)=>{
        const el=layer.children[i] as HTMLElement
        if(o.kind===tableKind){
          el.classList.add('diningTable')
          if(v.scene==='market'){
            el.classList.add('supper')
            el.dataset.table=String(o.table)
            el.append(document.createElement('output'))
          }
        }
        if(o.kind===stoolKind)el.classList.add('seat','stool')
        if(o.kind===benchKind)el.classList.add('seat','longSeat')
      })
      last=v.scene
    }
    rails.clear()
    items.forEach((o,i)=>{
      const el=layer.children[i] as HTMLButtonElement
      el.dataset.kind=String(o.kind)
      const cell=anchors.get(o)!
      el.dataset.x=String((cell.col+spans[o.kind]/2)*land.pitch)
      el.dataset.row=String(cell.row)
      el.classList.toggle('reversed',o.flip)
      const flat=groundCover(o.kind)
      el.classList.toggle('fence',isFence(o.kind))
      if(isFence(o.kind)){
        const cell=anchors.get(o)!
        const img=el.querySelector('img')!
        if(isRail(o.kind)&&!(moving&&selected===o)){
          rails.set(tileKey(cell.col,cell.row),{img,cell,flip:o.flip})
        }else img.src=fenceArt(kinds[o.kind],{col:cell.col,flip:o.flip})!
      }
      el.classList.toggle('ground',flat)
      el.classList.toggle('float',aquatic(o.kind))
      el.classList.toggle('light',o.kind===5||kinds[o.kind]==='lotus')
      el.classList.toggle('duck',kinds[o.kind]==='duck')
      el.classList.toggle('foliage',o.kind===1||o.kind===3)
      el.style.setProperty('--wind',-(o.x%60)/10+'s')
      el.disabled=!open||(floorEditing&&!flat)
      el.setAttribute('aria-pressed',String(selected===o))
      el.classList.toggle('lifting',moving&&selected===o)
      Object.assign(el.style,{height:(flat?land.rowHeight:Math.round(sizes[o.kind]*v.scale))+'px',...position(v,aquatic(o.kind)?water:land,anchors.get(o)!,o.kind),transform:'translate(-50%,-100%) scaleX('+(o.flip&&!isRail(o.kind)?-1:1)+')',zIndex:String(flat?-1:Math.round(100*cell.row/Math.max(1,land.rows-1)))})
    })
    updateRails()
    if(open&&moving&&groundCover(kind()))layer.append(ghost)
    app.querySelectorAll<HTMLButtonElement>('[data-place]').forEach(el=>{
      el.setAttribute('aria-pressed',String(Number(el.dataset.place)===held))
    })
    inventory(owned)
    if(open)syncTray()
    positionActions(v,m)
    drawGrid(v,m)
    layoutChanged?.()
  }
  function save(){
    render()
    try{localStorage.setItem(key,JSON.stringify({...saved,diningVersion:1}))}catch{/* local only */}
  }
  function cancel(){
    held=-1;selected=undefined;moving=false
    render()
  }
  function close(){
    category='全部'
    app.dataset.tools=''
    $('#showCast').setAttribute('aria-expanded','false')
    $('#arrange').setAttribute('aria-expanded','false')
    cancel()
  }
  // The side slots remain in the layout even when all furniture fits.
  const pieces=app.querySelector<HTMLElement>('#pieces')!
  const back=$('#trayBack'),next=$('#trayNext')
  function syncTray(){
    const end=pieces.scrollWidth-pieces.clientWidth
    back.disabled=pieces.scrollLeft<1
    next.disabled=pieces.scrollLeft>=end-1
  }
  tabs.forEach(tab=>tab.onclick=()=>{
    category=tab.dataset.category!
    cancel()
    pieces.scrollLeft=0
    syncTray()
  })
  pieces.onscroll=syncTray
  new ResizeObserver(syncTray).observe(pieces)
  back.onclick=()=>pieces.scrollBy(-pieces.clientWidth,0)
  next.onclick=()=>pieces.scrollBy(pieces.clientWidth,0)
  $('#arrange').onclick=()=>{
    const open=app.dataset.tools!=='yard'
    close()
    if(open){
      unselect();app.dataset.tools='yard';$('#arrange').setAttribute('aria-expanded','true')
      syncTray();render()
    }
  }
  app.querySelectorAll<HTMLButtonElement>('[data-place]').forEach(el=>el.onclick=()=>{
    const i=Number(el.dataset.place)
    unselect();selected=undefined;held=i===held?-1:i;moving=held!==-1;render()
  })
  function placeToy(i:number){
    if(!playful(i)||owned[i]<=used()[i])return
    // Enter via the normal editor so that seats and moving dolls are released.
    if(app.dataset.tools!=='yard')$('#arrange').click()
    category=categoryOf(i)
    selected=undefined;held=i;moving=true
    render()
    $('[data-place="'+i+'"]').scrollIntoView({block:'nearest',inline:'center'})
  }
  $('#flip').onclick=()=>{if(selected){selected.flip=!selected.flip;moving=false;save()}}
  $('#remove').onclick=()=>{
    const list=saved[view().scene]
    if(selected)list.splice(list.indexOf(selected),1)
    selected=undefined;moving=false;save()
  }
  $('#done').onclick=close
  function pick(piece:HTMLButtonElement){
    unselect()
    const item=saved[view().scene][Number(piece.dataset.piece)]
    moving=selected!==item||!moving
    selected=item;held=-1;render()
  }
  // A touch click can target the newly placed button. Only keyboard activation
  // needs a click handler, pointer selection uses the original press target.
  layer.onclick=e=>{
    const piece=(e.target as Element).closest<HTMLButtonElement>('button')
    if(piece&&!piece.disabled&&e.detail===0)pick(piece)
  }
  app.addEventListener('pointermove',e=>{
    if(!moving||e.pointerType==='touch'||e.buttons)return
    if((e.target as Element).closest('#stage'))preview(e.clientX,e.clientY)
    else clearPreview()
  })
  // Touch emits pointerleave on release. Leave the red footprint visible briefly.
  app.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')clearPreview()})
  function press(e:PointerEvent){
    const target=e.target as HTMLElement
    if(app.dataset.tools!=='yard'||!target.closest('#stage'))return false
    if(!moving){
      // The paper silhouette can cover the next row. Prefer the cell under
      // the pointer, then allow grabbing the exposed top of a tall piece.
      const v=view()
      const footprint=saved[v.scene].find(o=>{
        const m=metrics(v,aquatic(o.kind)),cell=anchors.get(o)!
        const col=Math.floor((v.left+e.clientX/v.scale)/m.pitch)
        return groundCover(o.kind)===(category==='鋪地')&&cell.row===Math.floor((e.clientY-m.top)/m.rowHeight)&&
          col>=cell.col&&col<cell.col+spans[o.kind]
      })
      const piece=footprint?layer.children[saved[v.scene].indexOf(footprint)] as HTMLButtonElement:target.closest<HTMLButtonElement>('#objects button')
      if(piece&&!piece.disabled){pick(piece);return true}
    }
    if(!moving){
      if(selected)cancel()
      return false
    }
    preview(e.clientX,e.clientY)
    if(!active?.valid){
      if(e.pointerType==='touch'){
        clearTimeout(flash)
        flash=window.setTimeout(()=>clearPreview(),800)
      }
      return true
    }
    if(!selected&&owned[held]<=used()[held])return true
    const drop=active,m=metrics(view())
    const obj:Piece=selected??{kind:held,x:0,d:0,flip:false}
    if(!selected&&obj.kind===tableKind&&m.scene==='market')obj.table=nextTable++
    obj.x=(drop.col+spans[obj.kind]/2)*m.pitch-origin[m.scene]
    obj.d=m.rows>1?drop.row/(m.rows-1):.5
    if(!selected)saved[view().scene].push(obj)
    selected=obj;held=-1;moving=false;save()
    placed?.(obj.kind,view().scene)
    mark(drop,spans[obj.kind],true)
    flash=window.setTimeout(()=>clearPreview(),480)
    return true
  }
  function activate(el:HTMLButtonElement,kind:number){
    const name=kinds[kind],img=el.querySelector('img')!
    if(name==='top'){
      if(el.dataset.step==='1')return
      el.dataset.step='1'
      if(!shortMotion.matches){
        img.src=furnishingArt(kind,1)
        img.animate([0,-10,7,-4,2,-2,3,-6,8,-9,0].map(deg=>({
          rotate:deg+'deg',transformOrigin:'50% 98%'
        })),{duration:1450,easing:'ease-out'})
      }
      window.setTimeout(()=>{img.src=furnishingArt(kind);el.dataset.step='0'},1450)
      return
    }
    let step=((Number(el.dataset.step)||0)+1)%waresArt[kind-8].length
    if(name==='gramophone')step=Number(previewRecord())
    if(name==='lift')chime(step)
    if(name==='lion')chime(0)
    el.dataset.step=String(step)
    img.src=furnishingArt(kind,step)
    el.classList.toggle('glow',['octagon','moonboat','terrazzo','skiff'].includes(name)&&step===1)
    if(!shortMotion.matches)img.animate(
      name==='lion'?[{rotate:'0deg'},{rotate:'-9deg'},{rotate:'6deg'},{rotate:'-3deg'},{rotate:'0deg'}]:
      [{transform:'none'},{transform:'translateY(-3px) rotate(-2deg)'},{transform:'none'}],{duration:name==='lion'?520:360})
  }
  // Keep the actual target while the doll approaches, even if the camera pans.
  function actionAt(x:number,y:number):FurnitureAction|undefined{
    let target:HTMLButtonElement|undefined
    for(const el of layer.querySelectorAll('button')){
      const kind=Number(el.dataset.kind)
      if(kind<9||(!waresArt[kind-8]&&!playful(kind)))continue
      const b=el.getBoundingClientRect()
      if(x<b.left||x>b.right||y<b.top||y>b.bottom)continue
      if(!target||Number(el.style.zIndex)>=Number(target.style.zIndex))target=el
    }
    if(!target)return
    const el=target,kind=Number(el.dataset.kind)
    return {el,kind,activate:()=>activate(el,kind)}
  }
  let placed:((i:number,scene:District)=>void)|undefined
  return {tables,onLayout:(f:()=>void)=>{layoutChanged=f},render,pan,press,actionAt,placeToy,close,inventory,used,onPlace:(f:(i:number,scene:District)=>void)=>{placed=f}}
}
