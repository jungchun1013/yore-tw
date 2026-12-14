import {gardenPrint,plantLayers} from './shopGarden'
import {decodeSheet} from './paper'
import {reprint} from './ink'
import { drawInscription } from './inscriptions'
import harborArt from '../../docs/first-night/art/harbor.png'
import { hash, paperFill } from '../render/kit';
import { type District, isCook, marketDepth, streets, widths, origin, residents } from './maps';

export const base = import.meta.env.BASE_URL + 'art/tainan/';
export const art = (key:string) => key==='fox'||key==='fox-sit' ? base+'fox-rig/standing-preview.webp' : base + 'edition-10/' + key + '.webp';
const cache = new Map<string, HTMLImageElement>();
export const hayashiPrint=()=>cache.get('hayashi')!

export async function loadScenery() {
  const keys = new Set(Object.values(streets).flat().map(([key]) => key));
  ['counter','danzi','wagui','milkfish','rice','toast','pastry'].forEach(key => keys.add(key));
  residents.forEach(({id})=>keys.add(id))
  const harbor=new Image()
  harbor.src=harborArt
  await decodeSheet(harbor)
  cache.set('quay',harbor)
  await Promise.all([...keys].map(async key => {
    const im = new Image();
    im.src = ['confucius','confuciusWall','panggong'].includes(key)
      ? import.meta.env.BASE_URL+'art/patrol/street/'+key+'.png' : art(key);
    await decodeSheet(im);
    cache.set(key, im);
  }));
}

type C = CanvasRenderingContext2D;
function piece(c: C, key: string, x: number, h: number, y = 0,live=false) {
  const img = cache.get(key)!;
  const w = h * img.width / img.height;
  c.save();
  if(key==='confuciusWall'){
    c.beginPath();c.rect(x-w/2,-h,w,h);c.clip()
  }
  c.shadowColor = '#57331924'; c.shadowOffsetY = 3; c.shadowOffsetX = 1.5; c.shadowBlur = 4;
  c.drawImage((live&&gardenPrint(key,img)?.wall)||img, x-w/2, y-h, w, h);
  if(key==='confucius'||key==='panggong'){
    const temple=key==='confucius'
    c.shadowColor='transparent'
    drawInscription(c,temple,x,y-h*(temple?.596:.83))
  }
  c.restore();
}

function cut(c: C, fill: string, path: string, depth = 0) {
  c.save();
  c.shadowColor = '#55301626'; c.shadowBlur = depth * 2; c.shadowOffsetY = depth;
  c.fillStyle = fill; c.fill(new Path2D(path)); c.restore();
}

// Keep pigment continuous even in pale areas. The variation is in ink load,
// with a fine paper tooth and a softer, slightly larger fibre pattern.
function inkDeposit(amount:number, x:number, y:number) {
  const fine = hash(x,y) - .5;
  const fibres = hash(x>>1,y>>1) - .5;
  return amount * (1 + .125*fine + .062*fibres);
}

// Small variations in pressure across the print. Interpolate to avoid a tiled screen.
function pressure(x:number,y:number) {
  const col=Math.floor(x), row=Math.floor(y);
  const u=x-col, v=y-row;
  const a=hash(col,row)*(1-u)+hash(col+1,row)*u;
  const b=hash(col,row+1)*(1-u)+hash(col+1,row+1)*u;
  return (a*(1-v)+b*v)-.5;
}

type RidgeStyle = 'angular' | 'soft';

function ridgePaths(style:RidgeStyle, market:boolean) {
  if (style==='angular') {
    // Both streets share the same two sunset silhouettes.
    const far='M0 .495 L.07 .52 .279 .315 .59 .56 .788 .356 1 .542 V1.07 H0Z'
    const near='M0 .60 L.142 .48 .336 .637 .577 .435 .82 .63 1 .475 V1.07 H0Z'
    return { far, near };
  }

  // Long shoulders and short saddles alternate. The nearer ridge crosses the
  // distant one in the valleys, leaving a low stretch of sky below the sun.
  // Keep the summit in the gap between the taller market façades.
  const summit=market
    ? 'C.335 .452 .367 .393 .394 .382 Q.41 .376 .426 .405 L.454 .449 Q.467 .464 .486 .468'
    : 'C.317 .455 .337 .414 .358 .388 Q.368 .374 .381 .388 L.408 .423 Q.429 .428 .444 .453 L.465 .481 Q.475 .493 .486 .487';
  const far=`
    M0 .505 Q.034 .476 .058 .482 L.102 .438
    Q.111 .428 .123 .442 L.153 .478
    C.181 .484 .203 .548 .224 .565
    L.272 .478 Q.281 .463 .294 .465
    ${summit} L.502 .479
    Q.514 .472 .528 .493 Q.557 .546 .604 .595
    L.649 .513 Q.662 .498 .676 .503
    Q.692 .504 .716 .534 Q.733 .553 .762 .559
    C.803 .56 .814 .491 .852 .486
    Q.874 .481 .891 .453 L.919 .419
    Q.931 .405 .944 .427 Q.972 .47 1 .474
    V1.07 H0Z`;
  const near=`
    M0 .627 Q.043 .637 .071 .612
    C.114 .587 .149 .503 .18 .506
    Q.193 .506 .214 .533 L.237 .548
    Q.259 .55 .282 .59 Q.326 .652 .378 .665
    C.419 .648 .445 .609 .489 .603
    Q.511 .6 .536 .563 L.567 .518
    Q.58 .502 .592 .516 L.619 .542
    Q.644 .542 .671 .574 C.718 .632 .744 .624 .782 .669
    Q.815 .671 .852 .613 L.885 .568
    Q.896 .554 .909 .562 C.94 .575 .967 .538 1 .505
    V1.07 H0Z`;
  return { far, near };
}

function printHorizon(c:C, w:number, h:number, market:boolean, style:RidgeStyle,light:"day"|"dusk"|"night"="dusk") {
  const scale = c.getTransform().a;
  const plate = document.createElement('canvas');
  const top = Math.floor(h*.30);
  plate.width = Math.ceil(w*scale);
  plate.height = Math.ceil((h-top)*scale);
  const ink = plate.getContext('2d')!;
  // Crop continuously as the viewport narrows, rather than stretching the peaks.
  const span = Math.max(w,1.02*h);
  const fit = new DOMMatrix([span,0,0,h,(w-span)*.48,0]);
  const shape=(path:string)=>{
    const outline=new Path2D();
    outline.addPath(new Path2D(path),fit);
    return outline;
  };
  const paths=ridgePaths(style,market);
  const far=shape(paths.far), near=shape(paths.near);
  const colors = light==='night'?{far:[72,87,124],near:[26,62,79],sun:[255,230,166]}:
    light==='day'?{far:[141,175,166],near:[84,135,111],sun:[239,166,68]}:{ far:[180,164,127], near:[141,147,110], sun:[214,106,40] };

  function ridge(outline:Path2D, color:number[], crest:number, pale:number, knockout?:Path2D) {
    const [r,g,b]=color;
    const pixels=ink.createImageData(plate.width,plate.height);
    const data=pixels.data;
    for(let y=0;y<plate.height;y++){
      const depth=Math.max(0,(top+y/scale-crest*h)/((1-crest)*h));
      for(let x=0;x<plate.width;x++){
        const u=x/plate.width;
        const slope=depth+.12*(.5-u)*depth*(1-depth);
        const grain=.025*pressure(x/(4*scale),y/(4*scale));
        const amount=.79+(pale-.79)*slope+grain;
        const i=4*(y*plate.width+x);
        data[i]=r; data[i+1]=g; data[i+2]=b;
        data[i+3]=255*inkDeposit(amount,x,y);
      }
    }
    ink.putImageData(pixels,0,0);
    ink.save();
    ink.scale(scale,scale);
    ink.translate(0,-top);
    ink.globalCompositeOperation='destination-in';
    ink.fill(outline);
    if (knockout) {
      // Remove part of the back ink where the front plate will print.
      ink.globalCompositeOperation='destination-out';
      ink.fillStyle='rgba(0,0,0,.66)';
      ink.fill(knockout);
    }
    ink.restore();
    c.drawImage(plate,0,top,plate.width/scale,plate.height/scale);
  }
  ridge(far,colors.far,.32,.48,near);
  ridge(near,colors.near,.44,.42);

  // Broad, slightly oblique density change within one circular print.
  // Keep the lightest area tinted, with no stripe or drawn cloud edge.
  // Use the same crop as the ridges so the sun stays over their saddle.
  const radius=Math.min(h*.091,w*.094);
  const cx=Math.min(w*.72,fit.e+span*(h<300?.675:.658))
  const cy=h*(w<540?.257:.222)
  const size=Math.ceil(radius*2*scale);
  plate.width=plate.height=size;
  const sun=ink.createImageData(size,size);
  const [red,green,blue]=colors.sun;
  for(let y=0;y<size;y++){
    const v=(y+.5)/size;
    for(let x=0;x<size;x++){
      const u=(x+.5)/size;
      const offset=v-.53+.16*(u-.5);
      const density=light==='night'?.95:.57+.117*(1-Math.cos(Math.PI*offset*1.75))+.064*(u-.5);
      const coverage=density+.035*pressure(x/(3*scale),y/(3*scale));
      const i=4*(y*size+x);
      sun.data[i]=red; sun.data[i+1]=green; sun.data[i+2]=blue;
      sun.data[i+3]=255*inkDeposit(coverage,x+173,y+281);
    }
  }
  ink.putImageData(sun,0,0);
  c.save();
  c.beginPath(); c.arc(cx,cy,radius,0,2*Math.PI); c.clip();
  c.drawImage(plate,cx-radius,cy-radius,2*radius,2*radius);
  c.restore();
}

// Sky and road remain continuous while the row of shops scrolls past.
export function sidewalkDepth(room:number){
  return Math.min(34,room*.17)
}

export function landscape(canvas: HTMLCanvasElement, scene: District, curb: number, style:RidgeStyle,scale:number) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const d = Math.min(devicePixelRatio, 2);
  canvas.width = w*d; canvas.height = h*d;
  const c = canvas.getContext('2d')!;
  c.scale(d,d);
  const market = scene === 'market';
  paperFill(c,0,0,w,h,'#f8e7d0');
  const dusk=c.createLinearGradient(0,0,0,curb*.54)
  dusk.addColorStop(0,'#53617ada')
  dusk.addColorStop(.52,'#ce92793a')
  dusk.addColorStop(1,'#ffd7a637')
  c.fillStyle=dusk;c.fillRect(0,0,w,curb)
  printHorizon(c,w,curb,market,style);
  // A few small ink swifts above the distant ridge.
  const k = Math.min(w/920, curb/390);
  c.save(); c.translate(w*(curb<300?.36:.416),curb*(w<540?.265:.222)); c.scale(k,k);
  for (const [x,y,r] of [[0,0,1],[24,-10,.68],[-21,11,.55]]) {
    c.save(); c.translate(x,y); c.scale(r,r);
    cut(c,'#736856','M-10 -5 Q-1 -3 0 1 Q3 -4 11 -3 Q3 -1 0 4 Q-3 -1 -10 -5');
    c.restore();
  }
  c.restore();
  if(market){
    const horizon=curb-marketDepth*scale
    paperFill(c,0,horizon,w,h-horizon,'#e9c9a6')
    return
  }
  const sidewalk = sidewalkDepth(h-curb);
  paperFill(c,0,curb-7,w,h-curb+7,'#dfcaa6');
  c.fillStyle='#c4a880'; c.fillRect(0,curb+sidewalk-5,w,6);
  paperFill(c,0,curb+sidewalk,w,h-curb,'#efdfc3');
  for(let i=0; i<w/95; i++) {
    c.fillStyle='#b6987066'; c.fillRect(i*95+23,curb+sidewalk-10,1,10);
  }
}

// The two stretches of the original waterfront on either side of the seated
// tiger form a scrolling quay. The dolls occupy a separate, deeper foreground.
export function paintQuay(canvas:HTMLCanvasElement,land:number,height:number,scale:number){
  const img=cache.get('quay')!
  const w=widths.market
  const unit=height/(941-630)/scale
  const h=343*unit
  canvas.width=w*2;canvas.height=Math.ceil(h*2)
  canvas.style.top=(land/scale-32*unit)+'px'
  canvas.style.height=h+'px'
  const c=canvas.getContext('2d')!
  c.scale(2,2)
  c.imageSmoothingQuality='high'
  const period=825+1672-1017
  const start=1130-(825+1355-1017)*unit
  for(let x=start-Math.ceil(start/(period*unit))*period*unit;x<w;x+=period*unit){
    c.drawImage(img,0,598,825,343,x,0,825*unit+.35,h)
    c.drawImage(img,1017,598,655,343,x+825*unit,0,655*unit+.35,h)
  }
  const fade=c.createLinearGradient(0,0,0,10*unit)
  fade.addColorStop(0,'transparent')
  fade.addColorStop(1,'black')
  c.globalCompositeOperation='destination-in'
  c.fillStyle=fade;c.fillRect(0,0,w,h)
  reprint(canvas,land/scale-32*unit)
  let wake=canvas.parentElement!.querySelector<HTMLCanvasElement>('#wake')
  if(!wake){
    wake=document.createElement('canvas')
    wake.id='wake';document.getElementById('quayNight')!.after(wake)
  }
  wake.width=w;wake.height=Math.ceil(h)
  wake.style.top=canvas.style.top;wake.style.height=canvas.style.height
  const ctx=wake.getContext('2d')!
  ctx.drawImage(canvas,0,0,w,h)
  const glints=ctx.getImageData(0,0,w,wake.height),p=glints.data
  for(let i=0;i<p.length;i+=4){
    const y=i/(4*w*unit)
    const pos=((i/4%w-start)/unit%period+period)%period
    const hull=y<165&&Math.abs(pos-377)<180||y<202&&Math.abs(pos-1163)<132
    if(hull||y<108||p[i]<138||p[i+1]-p[i+2]<38||p[i]-p[i+1]>66){p[i+3]=0;continue}
    p[i]=255;p[i+1]=201;p[i+2]=114
  }
  ctx.putImageData(glints,0,0)
}

// A folded red runner and a bamboo lot cup distinguish the reader's table.
function fortuneDesk(c:C,x:number){
  c.save();c.translate(x,0)
  piece(c,'counter',0,32,46)
  cut(c,'#a84132','M-71 14 L60 14 L63 43 L-69 42 Z',1)
  cut(c,'#dfb277','M-69 37 L62 38 L62 40 L-69 39 Z')
  cut(c,'#f7e3ba','M-12 10 L23 8 L31 13 L-8 14 Z',1)
  c.translate(-55,13);c.rotate(-.10)
  for(let i=-2;i<=2;i++){
    c.save();c.rotate(i*.143)
    c.fillStyle='#edba72';c.fillRect(-2,-38-i,4,29)
    c.fillStyle='#b44e2a';c.fillRect(-2,-38-i,4,6)
    c.restore()
  }
  cut(c,'#784529','M-13 -22 H13 L10 0 H-10 Z',1)
  cut(c,'#c37b41','M-10 -22 H6 L5 0 H-7 Z')
  cut(c,'#e3b966','M-13 -19 H13 V-16 H-13 Z M-11 -6 H11 V-3 H-11 Z')
  c.restore()
}
// Composite paper grain on a small, reusable sheet instead of clipping tens
// of thousands of individual fibres against the full street canvas.
let garden:HTMLCanvasElement|undefined, hedge:HTMLCanvasElement|undefined
function museumGarden(street:C){
  if(!garden){
    garden=document.createElement('canvas')
    garden.width=600;garden.height=260
    const c=garden.getContext('2d')!
    c.scale(2,2);c.translate(30,110)
    hedge=document.createElement('canvas')
    hedge.width=600;hedge.height=260
    const leaves=hedge.getContext('2d')!
    leaves.scale(2,2);leaves.translate(30,110)
    drawGarden(leaves,c)
  }
  street.drawImage(hedge!,origin.landmarks+396,-110,300,130)
  street.drawImage(garden,origin.landmarks+396,-110,300,130)
}
function drawGarden(c:C,boards:C){
  c.save()
  const paper=document.createElement('canvas')
  paper.width=240;paper.height=144
  const fibres=paper.getContext('2d')!
  fibres.scale(2,2)
  for(let i=0;i<5600;i++){
    fibres.fillStyle=hash(i,3)>.49?'#ffffd222':'#43281519'
    fibres.fillRect(hash(i,1)*120,hash(i,2)*72,.3+hash(i,4)*1.15,.38+hash(i,5)*.55)
  }
  const grain=c.createPattern(paper,'repeat')!
  grain.setTransform(new DOMMatrix().scale(.5))
  function sheet(shape:Path2D,color:string){
    c.save()
    c.shadowColor='#42301969';c.shadowOffsetY=3;c.shadowOffsetX=1;c.shadowBlur=4
    c.fillStyle=color;c.fill(shape);c.shadowColor='transparent'
    c.fillStyle=grain;c.fill(shape)
    c.restore()
  }
  function shrub(x:number,y:number,w:number,h:number,color:string,tilt:number){
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(w/100,h/60)
    const shape=new Path2D('M-49 -15Q-59 -30 -43 -35Q-43 -48 -27 -46Q-19 -61 -4 -53Q11 -67 22 -51Q37 -54 38 -39Q56 -37 49 -22Q59 -5 37 -5Q30 4 15 -3Q4 4 -8 -2Q-27 4 -34 -6Q-50 -3 -49 -15Z')
    sheet(shape,color)
    c.restore()
  }
  shrub(56,-8,106,89,'#747b43',-.06)
  shrub(131,-4,101,55,'#656f3a',.03)
  shrub(196,-7,84,73,'#7c8449',.035)
  shrub(25,-2,86,59,'#9da04f',-.05)
  shrub(74,-28,75,46,'#acaf5b',.08)
  shrub(175,-13,81,44,'#a1a753',-.03)
  shrub(116,-3,85,50,'#909848',.03)
  shrub(225,-1,67,41,'#93974c',-.08)
  for(const [x,y,a] of [[41,-42,-.36],[41,-41,1],[131,-38,.17],[189,-62,.21],[188,-62,2.55]]){
    c.save();c.translate(x,y);c.rotate(a)
    cut(c,'#d0c75d','M0 0 Q-2 -11 14 -10 Q14 0 0 0',.8)
    c.restore()
  }
  c.restore();c=boards;c.save()
  cut(c,'#884b32','M0 -26L231 -25L232 -16L0 -16Z',.7)
  const timber=['#a66443','#ad7049','#995738','#a36040']
  for(let i=0;i<17;i++){
    c.save()
    const x=6+i*13.6+(hash(i,5)-.5)*3
    const height=31+hash(i,56)*6,w=4.1+hash(i,82)*1.5
    c.translate(x,3+hash(i,117));c.rotate((hash(i,12)-.5)*.115)
    const board=new Path2D()
    board.moveTo(-w,0);board.lineTo(-w+.3,-height);board.lineTo(w,-height+.35);board.lineTo(w-.3,0);board.closePath()
    sheet(board,timber[Math.floor(hash(i,76)*4)])
    c.clip(board)
    c.fillStyle='#aca49894'
    const wear=8+hash(i,90)*7
    c.beginPath();c.moveTo(-w,0)
    for(let j=-w;j<=w+1;j+=.55)c.lineTo(j,-wear-.37*j+hash(i,Math.round(j*10))*3)
    c.lineTo(w,0);c.fill()
    c.restore()
  }
  c.restore()
}
export const headroom = 375;
// All large paper pieces are painted once, independently of pointer motion.
export function paintStreet(canvas:HTMLCanvasElement, scene:District,live=false) {
  const c = canvas.getContext('2d')!;
  canvas.width = widths[scene]*2; canvas.height = (headroom+100)*2;
  c.scale(2,2); c.translate(0,headroom);
  c.imageSmoothingQuality = 'high';
  if(scene==='market') {
    cut(c,'#f4dfbe',`M1040 -${marketDepth} H1070 L1118 -44 1130 19 H951 L1058 -44Z`);
    if(!live)piece(c,'banyan',990,210,-47);
  }
  if(scene==='landmarks'){
    if(!live) museumGarden(c)
    else c.drawImage(garden!,origin.landmarks+396,-110,300,130)
  }
  for(const [key,x,h,y] of streets[scene]){
    if(live&&isTree(key))continue
    piece(c,key,x,h,y,live)
  }
  if(live)return
  for(const r of residents)if(r.scene===scene&&!isCook(r.id))piece(c,r.id,r.x,r.h,27)
  if(scene==='market') {
    fortuneDesk(c,residents.find(r=>r.id==='yue-lao')!.x)
  }
}

// Small paper scraps and fallen petals at the edges of the road.
export function scatter(canvas:HTMLCanvasElement,scene:District) {
  const c=canvas.getContext('2d')!;
  const width=widths[scene];canvas.width=width*2; canvas.height=440;
  c.scale(2,2);
  for(let i=0;i<54;i++){
    const x=hash(i,19)*width,y=hash(i,23)*212;
    c.fillStyle='#a78c6245';
    if(i%3===0) c.fillRect(x,y,hash(i,11)*30+7,1.25);
    const tree = scene==='landmarks' ? [265,1660,2190,2735] : [30,1030,2190];
    const t = tree[i%tree.length];
    c.save(); c.translate(origin[scene]+t+(hash(i,8)-.5)*385,y*.72);
    c.rotate(hash(i,5)*Math.PI*2);
    c.fillStyle=scene==='market' ? '#ac994792' : (t===265||t===2735) ? '#e7857499' : '#c66943ac';
    c.beginPath();c.ellipse(0,0,2.3,5,0,0,Math.PI*2);c.fill();c.restore();
  }
}

const isTree=(key:string)=>['banyan','sakura','poinciana','maple'].includes(key)
export function livingStreet(canvas:HTMLCanvasElement,scene:District){
  const street=canvas.parentElement!
  street.querySelectorAll('.canopy,.hedge,.fortuneCounter,.shopPlant').forEach(el=>el.remove())
  paintStreet(canvas,scene,true)
  reprint(canvas,-headroom)
  const ink=document.getElementById('shopsNight')!
  for(const [key,x,h,y] of streets[scene])plantLayers(ink,key,cache.get(key)!,x,h,y)
  if(scene==='landmarks'){
    const bush=hedge!
    bush.className='hedge'
    bush.style.left=origin.landmarks+396+'px'
    canvas.before(bush)
  }else{
    const desk=document.createElement('canvas')
    desk.className='fortuneCounter';desk.width=400;desk.height=180
    const c=desk.getContext('2d')!
    c.scale(2,2);c.translate(100,36);fortuneDesk(c,0)
    desk.style.left=residents.find(r=>r.id==='yue-lao')!.x-100+'px'
    street.append(desk)
  }
  const sources=streets[scene].filter(([key])=>isTree(key))
  if(scene==='market')sources.push(['banyan',990,210,-47])
  for(const [key,x,h,y=0] of sources){
    const im=cache.get(key)!
    const w=h*im.naturalWidth/im.naturalHeight
    const el=document.createElement('div')
    el.className='canopy'
    el.dataset.tree=key
    el.style.cssText='left:'+(x-w/2)+'px;top:'+(y-h)+'px;width:'+w+'px;height:'+h+'px;--wind:-'+(x%87/11)+'s'
    const img=im.cloneNode() as HTMLImageElement
    img.draggable=false;img.alt=''
    el.append(img)
    if(key==='poinciana'||(key==='maple'&&scene==='landmarks'))canvas.after(el)
    else canvas.before(el)
  }
}

// Day and night share paths with the sunset proof but use independent inks.
export function colourSky(canvas:HTMLCanvasElement,scene:District,h:number,style:RidgeStyle,scale:number,night:boolean){
  const w=canvas.width,c=canvas.getContext('2d')!,height=canvas.height
  paperFill(c,0,0,w,height,night?'#8f8193':'#fff2d4')
  const sky=c.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,night?'#151e43f5':'#9dcad6e0')
  sky.addColorStop(.41,night?'#354b75de':'#deebdd9a')
  sky.addColorStop(1,night?'#ab777543':'#fbe5b145')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  if(night){
    for(let i=0;i<48;i++){
      const sx=hash(i,5)*w,sy=hash(i,7)*h*.31
      c.fillStyle=i%4?'#ffedc47a':'#fff1bfce'
      c.beginPath();c.arc(sx,sy,.48+hash(i,3)*.95,0,Math.PI*2);c.fill()
    }
  }else{
    const k=Math.min(w/920,h/390)
    c.save();c.translate(w*(h<300?.36:.416),h*(w<540?.265:.222));c.scale(k,k)
    for(const [x,y,r] of [[0,0,1],[24,-10,.68],[-21,11,.55]]){
      c.save();c.translate(x,y);c.scale(r,r);cut(c,'#5a645f','M-10 -5 Q-1 -3 0 1 Q3 -4 11 -3 Q3 -1 0 4 Q-3 -1 -10 -5');c.restore()
    }
    c.restore()
  }
  const market=scene==='market'
  printHorizon(c,w,h,market,style,night?'night':'day')
  const ground=market?h-marketDepth*scale:h-7
  paperFill(c,0,ground,w,height-ground,night?'#706882':market?'#e7c6a2':'#dcc9a9')
  if(night){
    c.fillStyle='#615c7a87';c.fillRect(0,ground,w,height-ground)
  }
  if(!market){
    const line=h+sidewalkDepth(height-h)
    c.fillStyle=night?'#534a65':'#b79f7d';c.fillRect(0,line-5,w,6)
    paperFill(c,0,line,w,height-line,night?'#736984':'#f0e1c5')
    if(night){c.fillStyle='#665e7d88';c.fillRect(0,line,w,height-line)}
  }
}
