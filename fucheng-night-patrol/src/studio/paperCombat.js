import {heronPose,heronJoints} from './patterns'
const pi=Math.PI,tau=2*pi,{sin,cos,abs,min,max,sqrt,exp,pow}=Math
const sat=x=>min(1,max(0,x)), smooth=t=>sat(t)**2*(3-2*sat(t)),amp=(t,a,b)=>smooth((t-a)/(b-a)),curve=t=>1-(1-sat(t))**3
import {contact,liftCells,liftPitch,liftY,liftBeat} from './outings'
import {caneTrain,spring} from './garden'
import {surf} from '../patrol/coast'
import {cupPose} from './run'
import {W,H,top} from './rules'
let c,art,quiet
const opening=18,options={spark:true,chips:true,head:'indigo'}
const light={night:false}
const canvas=(w,h)=>{let el=document.createElement('canvas');el.width=w;el.height=h;return el}

function place(x,y,ang,k,sy,alpha,fn){
 if(alpha<=0||!k||!sy)return
 c.save();c.globalAlpha*=sat(alpha);c.translate(x,y);c.rotate(ang);c.scale(k,sy);fn();c.restore()
}

function path(d,col){c.fillStyle=col;c.fill(new Path2D(d))}
function oval(x,y,w,h,col){c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=col;c.fill()}

const redDust=[[143,41,47],[209,81,78],[255,177,149]]
const chalkStock=new Map()
let bytes=0
function chalkPrint(length,point,seed,tones=redDust,loop=false,scale=4){
 const W=scale,steps=Math.ceil(length*W*1.9)
 let rngSeed=(seed*92343011+141034)>>>0
 const random=()=>((rngSeed=(Math.imul(rngSeed,1664525)+1013904223)>>>0)/4294967296)
 const pulp=Float32Array.from({length:65536},random)
 const at=(i,j)=>pulp[(i&255)|((j&255)<<8)]
 const texture=(x,y)=>{
   const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j
   return ((1-f)*at(i,j)+f*at(i+1,j))*(1-g)+((1-f)*at(i,j+1)+f*at(i+1,j+1))*g
 }
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
 const path=[]
 for(let i=0;i<=steps;i++){
   const q=point(i/steps),[x,y]=q
   left=min(left,x);right=max(right,x);top=min(top,y);bottom=max(bottom,y)
   path.push(q)
 }
 const x0=Math.floor(left-5),y0=Math.floor(top-5)
 const tile=canvas(Math.ceil(right+5-x0)*W,Math.ceil(bottom+5-y0)*W)
 const pen=tile.getContext('2d'),im=pen.createImageData(tile.width,tile.height),p=im.data
 const [deep,body,milk]=tones
 const phase=random()*tau
 for(let i=0;i<=steps;i++){
   const t=i/steps,d=length*t,[x,y,tx,ty]=path[i]
   const u=(x-x0)*W,v=(y-y0)*W
   const lead=min(1,d/min(9,length*.35)),lift=min(1,(length-d)/min(11,length*.44))
   const fade=loop?1:.43+.57*smooth(min(lead+.2,lift))
   const contact=texture(x*.088+29,y*.088+17)
   const pressure=sat(.49+.24*ty+.21*tx+.18*sin(tau*t*2+phase)+.23*(contact-.5))
   const width=(.53+.99*pressure+.048*cos(d*1.55+phase))*(.2+.8*fade)
   const rake=.14*sin(phase+tau*t*3)+.14*(contact-.5)
   const reach=width+1.55
   const pitch=.63/max(1,Math.hypot(tx,ty));const n=Math.ceil(reach*W/pitch)
   for(let j=-n;j<=n;j++){
     const r=j*pitch/W
     const a=Math.floor(u-ty*r*W),b=Math.floor(v+tx*r*W),o=(b*tile.width+a)*4
     const fine=at(a,b)
     const grit=texture(a*.49,b*.49),fleck=texture(a*.21+12,b*.21+56)
     const tooth=.39*fine+.41*grit+.20*fleck
     const slope=.06*sin(d*.74+phase)+.035*sin(d*1.83)+.046*(contact-.5)
     const rim=abs(r-rake*.43)-width+slope
     const inside=1-amp(rim+(grit-.5)*.39+(fleck-.5)*.3,-.16,.19)
     const dust=rim>0?pow(max(0,1-rim/1.48),2.55):1
     // Sparse grains at the margins, very little loose dust at a distance.
     if(inside<.01&&tooth<.78-.28*dust)continue
     const skim=r/width
     const split=1-.46*exp(-pow((skim-.32-rake)*9,2))*(.56+.44*sin(d*.27))-.27*exp(-pow((skim+.57-rake)*15,2))*(1-pressure)
     const grain=amp(tooth,.11+.12*(1-pressure),.44)
     let alpha=inside*(.34+.66*grain)*split*(.81+.19*pressure)
     alpha+=dust*(1-inside)*(.16+.69*grain)*(.21+.79*fine)
     if(fine<.054)alpha*=.14
     if(!loop&&min(d,length-d)<.3)alpha*=.72
     const coverage=Math.round(255*min(1,alpha))
     if(p[o+3]>=coverage)continue
     const tone=sat(.38+.12*skim+.43*(.56-tooth)+.17*(contact-.5)+.12*(.5-pressure))
     const basin=min(1,tone*2.05)
     const highlight=sat((tone-.48)*2.3+.43*exp(-pow((skim-.52-rake)*5.6,2))*(.7+.3*cos(d*.26))+.12*(fleck-.5))
     for(let k=0;k<3;k++){
       const pigment=deep[k]+basin*(body[k]-deep[k])
       p[o+k]=pigment+(milk[k]-pigment)*highlight
     }
     p[o+3]=coverage
   }
 }
 pen.putImageData(im,0,0)
 return {tile,x:x0,y:y0,w:tile.width/W,h:tile.height/W,size:tile.width*tile.height*4}
}
function useChalk(key,make){
 if(!chalkStock.has(key)){
   const mark=make()
   while(chalkStock.size&&(bytes+mark.size>32*1024*1024||chalkStock.size>=80)){
     const first=chalkStock.keys().next().value
     bytes-=chalkStock.get(first).size;chalkStock.delete(first)
   }
   chalkStock.set(key,mark);bytes+=mark.size
 }
 return chalkStock.get(key)
}
function layChalk(mark){
 c.drawImage(mark.tile,mark.x,mark.y,mark.w,mark.h)
}

function cutPaper(seed,left,top,w,h,sheets){
 const px=7,plate=canvas(px*w,px*h),p=plate.getContext('2d')
 let state=seed|0
 const roll=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 function stock(hex){
   const sheet=canvas(px*w,px*h),s=sheet.getContext('2d')
   const W=sheet.width,H=sheet.height,rgb=parseInt(hex.slice(1),16)
   const tex=s.createImageData(W,H),data=tex.data
   const lattice=step=>{
     const stride=Math.ceil(W/step)+2
     const grid=Float32Array.from({length:stride*(Math.ceil(H/step)+2)},()=>roll()-.5)
     return (x,y)=>{
       x/=step;y/=step
       const i=(x|0)+(y|0)*stride,tx=x%1,ty=y%1
       return (grid[i]*(1-tx)+grid[i+1]*tx)*(1-ty)+(grid[i+stride]*(1-tx)+grid[i+stride+1]*tx)*ty
     }
   }
   const tooth=lattice(2.25),pulp=lattice(5.4),mottle=lattice(16.1)
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const noise=(roll()-.5)*27+tooth(x,y)*37+pulp(x,y)*26+mottle(x,y)*16
     const idx=(y*W+x)*4
     data[idx]=(rgb>>16)+noise;data[idx+1]=((rgb>>8)&255)+noise;data[idx+2]=(rgb&255)+noise*.91;data[idx+3]=255
   }
   s.putImageData(tex,0,0)
   s.scale(px,px);s.lineCap='round'
   for(let i=0;i<w*h*.65;i++){
     const x=w*roll(),y=h*roll(),a=roll()*Math.PI*2,l=.23+roll()**2*2.27
     const dx=Math.cos(a)*l,dy=Math.sin(a)*l
     s.beginPath();s.moveTo(x,y);s.quadraticCurveTo(x+dx*.56-dy*.16,y+dy*.55+dx*.16,x+dx,y+dy)
     s.lineWidth=.085+.155*roll()
     s.strokeStyle=roll()>.37?'rgba(255,255,234,.25)':'rgba(83,49,35,.16)'
     s.stroke()
   }
   return sheet
 }
 p.scale(px,px);p.translate(-left,-top)
 for(const [shape,pigment,height,facets=[]] of sheets){
    const piece=new Path2D(shape)
    p.save()
    p.translate(.12*height,.36*height)
    p.shadowBlur=px*(.29+.79*height);p.shadowOffsetY=.88*px*height;p.shadowOffsetX=.38*px*height
    p.shadowColor='rgba(53,29,19,.46)'
    p.fillStyle=pigment;p.fill(piece)
    p.shadowColor='transparent';p.fillStyle='rgba(55,31,22,.38)';p.fill(piece);p.restore()
    p.save();p.clip(piece);p.drawImage(stock(pigment),left,top,w,h)
    for(const [face,tint] of facets){p.fillStyle=tint;p.fill(new Path2D(face))}
    // Thin lit cut edge on the upper and left sides, without outlining everything.
    p.translate(.13,.19);p.fillStyle='#fff4cf59'
    const rim=new Path2D(shape);rim.rect(left-1,top-1,w+2,h+2);p.fill(rim,'evenodd')
    p.restore()
 }
 return ()=>c.drawImage(plate,left,top,w,h)
}
const charmPrint=cutPaper(123,-37,-13,44,29,[
 ['M-31 -7.2L-.25 -7.05L0 6.65L-31.8 7.65L-28.5 .48Z','#345783',1.26],
 ['M-28.2 -5.65L-1.2 -6L-1.45 5.18L-29 5.83L-26 .06Z','#fff9e8',.72],
 ['M-30.6 -6.9L-23 -5.8L-23.85 6.39L-31.67 7.13L-28.3 .4Z M-5.2 -6.6L-.8 -6.55L-.88 5.78L-5.6 5.57Z','#4c86b7',.83,[
    ['M-31 -8L-23 -6L-28.4 .5Z','#d3eeff4a'],['M-28.4 .5L-23.8 6.35L-32 8Z','#15396459']]],
 ['M-21.6 .03L-15.39 -5.12L-9.47 .25L-15.74 5.23Z M-8.27 -4.05L-6.92 -4.35L-7.13 3.82L-8.65 4.05Z','#e9ac35',.76,[
    ['M-22 .06L-15.39 -5.12L-15.74 5.23Z','#ffeb9277']]],
 ['M-18 .07L-15.49 -2.24L-12.97 .14L-15.56 2.29Z','#fff8d8',.63]
])

const milkInk=[[208,218,219],[255,251,240],[255,255,255]]
const blueInk=[[36,68,113],[68,134,176],[162,211,230]]
const honeyInk=[[200,127,24],[247,191,55],[255,240,141]]
const wrapBird=(v,span)=>v-span*Math.floor(v/span)
const imCache=new Map()
function atlas(name,slot){
 const key=name+slot
 if(imCache.has(key))return imCache.get(key)
 const g=canvas(288,288),k=g.getContext('2d')
 k.imageSmoothingQuality='high'
 if(name==='festival')k.drawImage(art.charms[slot],0,18,288,252)
 else{
   const im=art.sheet.get(name),n=name==='flight'?2:4,z=im.width/n
   k.drawImage(im,z*(slot%n),z*Math.floor(slot/n),z,z,0,0,288,288)
 }
 imCache.set(key,g);return g
}
function press(name,id,h,sprite=atlas(name,id)){
 const k=h*c.getTransform().a,scale=Math.hypot(k,h*c.getTransform().b)
 c.save()
 c.shadowOffsetX=scale*.014;c.shadowOffsetY=scale*.038;c.shadowColor='#49260966';c.shadowBlur=.026*scale
 c.drawImage(sprite,-h/2,-h/2,h,h)
 c.restore()
}
const inks=[blueInk,milkInk,honeyInk,[[87,134,173],[148,204,236],[240,250,252]],[[60,138,111],[111,205,151],[223,251,214]]]
// The strokes are cached at fixed lengths. A moving trail keeps its grain.
function swipe(x,y,a,len,width,tone=0,alpha=1,bend=0){
 if(!amount||abs(len)<1||alpha<=0)return
 const m=useChalk('line'+tone+'/'+bend,()=>chalkPrint(80,t=>{
    const gain=(.14+.86*pow(sin(t*pi*.85),.72))
    return [80*t,bend*4*t*(1-t),gain,gain*(1-2*t)*bend/20]
 },321+tone,inks[tone],false,4))
 place(x,y,a,len/80,width,amount*alpha,()=>layChalk(m))
}
function orbit(x,y,r,angle,sweep,tone,alpha,width=1){
 if(!amount||r<3||alpha<=0)return
 const R=92
 const m=useChalk('arc'+sweep+'-'+tone+'-'+width,()=>chalkPrint(R*sweep,u=>{
    const a=u*sweep,k=width*(.19+.81*pow(sin(u*pi*.9),.54))
    const q=R+.55*sin(a*4+.3)+.44*cos(8*a)
    return [q*cos(a),q*sin(a),-sin(a)*k,cos(a)*k]
 },1581+tone,inks[tone],false,3))
 place(x,y,angle,r/R,r/R,amount*alpha,()=>layChalk(m))
}

// Colour separations in flight.png coordinates. The original print keeps
// every silhouette, paper shadow and fibre. Only the ink changes.
const headInks={
 snow:[252,247,231],pale:[164,206,225],mist:[108,157,192],indigo:[58,88,134]
}
function whiteFeathers(shade=options.head){
 const key='pearl-'+shade
 if(imCache.has(key))return imCache.get(key)
 const src=art.sheet.get('flight'),unit=src.width/2,w=Math.round(unit)
 const plate=canvas(w,w),g=plate.getContext('2d')
 g.drawImage(src,unit,0,unit,unit,0,0,w,w)
 const im=g.getImageData(0,0,w,w),pix=im.data
 // R = powder blue, G = original indigo. Unmarked stock is pearl white.
 const mask=canvas(w,w),sep=mask.getContext('2d')
 sep.scale(w/unit,w/unit);sep.translate(-unit,0)
 function feather(sky,navy){
   sep.fillStyle='#f00';sep.fill(new Path2D(sky))
   if(navy){sep.fillStyle='#0f0';sep.fill(new Path2D(navy))}
 }
 // Long upper primaries. Let each tip end at its own fold.
 feather('M875 99H1007L1029 232Q988 227 964 179Q963 208 974 228Q938 218 925 192Q928 219 947 244Q907 240 882 211Z',
         'M875 93H1009L999 183Q971 176 959 149Q953 174 961 189Q935 173 923 169Q919 179 920 194Q897 188 882 176Z')
 // The smaller wing behind the head.
 feather('M1023 295L1036 237H1105L1092 298Q1074 330 1033 345Q1026 326 1023 295Z',
         'M1034 268L1049 235H1108L1098 275Q1085 299 1062 302Q1068 289 1064 281Q1046 294 1031 293Z')
 // Stagger the three near flight feathers. The uncoloured shoulder
 // follows the arc where the top paper layer overlaps the back.
 feather('M832 192L855 189Q879 224 908 243Q915 273 960 304Q920 299 907 288Q927 317 958 338Q928 334 911 326Q934 354 966 364Q941 367 923 362Q944 383 969 391Q928 403 876 377L836 333Z',
         'M832 188L855 191Q878 223 882 224Q880 251 902 271Q876 269 856 249L844 266Q872 274 900 320Q868 310 841 303L846 323Q868 325 903 362Q869 357 843 338Z')
 // Both steering feathers share the blue back, leaving their pale caps.
 feather('M648 394L782 395Q886 435 938 405Q980 417 1029 411Q1012 439 961 460L644 528Z')
 const map=sep.getImageData(0,0,w,w).data
 for(let i=0;i<pix.length;i+=4){
    if(!pix[i+3])continue
    const x=((i/4)%w+.5)/w,y=(Math.floor(i/4/w)+.5)/w
    const r=pix[i],gr=pix[i+1],b=pix[i+2]
    const gray=(r+2*gr+b)/4
    if(x>.801&&r>gr*1.4&&gr<134)continue
    let col
    // Keep the original printed gold eye through every feather separation.
    if(x>.744&&x<.83&&y>.51&&y<.572&&r>gr+16&&gr>b+38)continue
    if(x>.645&&y>.455&&b-r<25&&gray<152){
       const v=(gray-46)*.68
       col=headInks[shade].map(ch=>ch+v)
    }else if(b>r+17){
       const back=sat((94-gray)/42),v=(gray-83)*.74
       const wing=[236+v-17*back,241+v-11*back,238+v]
       const sky=[147+v-16*back,199+v-5*back,226+v]
       const navy=map[i+1]/255,powder=map[i]/255
       col=wing.map((ch,k)=>ch+(sky[k]-ch)*powder+(pix[i+k]-ch)*navy)
    }else if(gray>150){
       const v=(gray-223)*.66
       col=[254+v,250+v,238+v]
    }else continue
    for(let k=0;k<3;k++)pix[i+k]=col[k]
 }
 g.putImageData(im,0,0)
 imCache.set(key,plate);return plate
}
// The pupil depends only on evolution, including alternate plumage.
const birdPupilRatio=.64,birdPupilInk='#201f23'
function magpiePupil(g,x,y,size){
 g.save()
 g.fillStyle=birdPupilInk
 g.beginPath()
 g.arc(x+size*.8026,y+size*.5469,size*.01468*birdPupilRatio,0,tau)
 g.fill()
 g.restore()
}
// Lift only the gold ink in the evolved magpie eye. Preserve the grain
// and partial coverage of the original paper edge, even on the navy atlas.
function brightMagpieEye(g,size){
 const cx=size*.8026,cy=size*.5469,radius=size*.01468
 const x0=Math.floor(cx-radius),y0=Math.floor(cy-radius),w=Math.ceil(radius*2)+2
 const patch=g.getImageData(x0,y0,w,w),px=patch.data
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
   if(Math.hypot(x0+x+.5-cx,y0+y+.5-cy)>radius+.5)continue
   const i=(y*w+x)*4
   const coverage=sat((px[i]-px[i+2]-25)/90)
   px[i]+=coverage*43
   px[i+1]+=coverage*56
   px[i+2]+=coverage*20
 }
 g.putImageData(patch,x0,y0)
}
function magpiePrint(evolved,pearl,shade=options.head){
 const key=(evolved?'bright-gold-':'pupil-')+(pearl?shade:'original')
 if(!imCache.has(key)){
   const stock=pearl?whiteFeathers(shade):atlas('flight',1)
   const print=canvas(stock.width,stock.height),g=print.getContext('2d')
   g.drawImage(stock,0,0)
   if(evolved)brightMagpieEye(g,stock.width)
   else magpiePupil(g,0,0,stock.width)
   imCache.set(key,print)
 }
 return imCache.get(key)
}
const amount=.5

function ribbon(points,weight,primary=0){
 if(!amount||points.length<2)return
 const count=points.length-1
 const pen=useChalk('taper'+primary,()=>chalkPrint(140,t=>{
    const k=.05+.95*Math.pow(t,.84)
    return [140*t,.23*sin(11*t),k,0]
 },515+primary,inks[primary],false,5))
 const chalk=useChalk('taper1',()=>chalkPrint(140,t=>[140*t,.13*sin(12*t),t,0],511,milkInk,false,5))
 for(let i=0;i<count;i++){
   const p=points[i],q=points[i+1],dx=q.x-p.x,dy=q.y-p.y
   const len=Math.hypot(dx,dy)
   if(len<.05)continue
   const t=i/count
   place(p.x,p.y,Math.atan2(dy,dx),1,1,amount*(.3+.7*(i+1)/count),()=>{
     const segment=(mark,h,dy)=>c.drawImage(mark.tile,(140*t-mark.x)*5,0,700/count,mark.tile.height,-.32,mark.y*h+dy,len+.7,mark.h*h)
     segment(pen,weight,0)
     segment(chalk,.27*weight,.18*weight)
   })
 }
}
// All flame centres and their tails use a shared centre, radius and angle.
// Only pressure and dry pigment vary along the arc.
function flamePath(u,hot=false){
  const a=-1.31*(1-u)
  const w=(hot?.85:3.05)*(.035+.965*u**.83)
  return [90*cos(a),90*sin(a),-sin(a)*w,cos(a)*w]
}
function wisp(j,a,cx,cy,rad,t,pulse){
  const blue=useChalk('wisp'+j,()=>chalkPrint(118,u=>flamePath(u),384+j,blueInk,false,5))
  const hot=useChalk('ember'+j,()=>chalkPrint(88,u=>flamePath(.25+.75*u,true),372+j,milkInk,false,5))
  const scale=rad/90
  place(cx,cy,a,scale,scale,amount*(.9+.09*pulse),()=>{
    layChalk(blue);layChalk(hot)
    for(let z=0;z<7;z++){
      const h=(z/7+t*.83)%1,theta=-1.31*h
      const l=90+sin(z*7.6+j)*(4+h*3),k=1-amp(h,.21,1)
      swipe(l*cos(theta),l*sin(theta),theta+pi*.5,2+2*k,.48+.33*k,z%3===1?2:1,.96*k)
    }
  })
}
// The ordinary four paper cuts keep their original stock and grain.
const flameSheets=[
 ['M2 -29C-10 -22 -2 -16 -8 -10Q-13 -6 -11 -16C-23 -5 -11 1 -15 6C-18 10 -12 20 0 20C16 19 21 8 14 -4Q11 -9 16 -13Q7 -13 8 -3C2 -7 13 -14 6 -21Q6 -13 1 -13C-5 -14 4 -25 2 -29Z','#32547d',1.65],
 ['M0 -17C1 -9 -7 -9 -7 1Q-11 0 -11 -4C-17 11 -6 17 0 17C14 17 17 6 11 0Q11 6 6 5C9 -2 -4 -5 0 -17Z','#719fae',1],
 ['M1 -6C-6 -2 -3 3 -7 5C-12 10 -5 16 0 16Q10 16 9 6Q7 10 5 8C6 0 0 1 1 -6Z','#fff6db',1.14],
 ['M1 4Q2 7 4 9Q6 14 0 14Q-7 13 -2 8Z','#f5bc3d',.81]
]
const baseFlame=cutPaper(213,-24,-33,49,61,flameSheets)
function saltTint(rgb){
 const data=new Uint8ClampedArray([...rgb,255])
 jadeSalt(data)
 return '#'+Array.from(data.slice(0,3),v=>v.toString(16).padStart(2,'0')).join('')
}
const jadePaper=[[85,134,145],[124,163,171],[177,203,199],[222,231,213],[253,248,222]].map(saltTint)

// Back-to-front stack from the evolved print. The green bevel underneath
// is a shadow of the silhouette, not an extra flame.
const evolvedSheets=[
 ['M2 -29C-9 -21 -1 -15 -8 -9Q-13 -6 -11 -16C-21 -5 -10 1 -13 6C-16 10 -10 18 0 18C14 17 19 7 13 -4Q11 -9 16 -13Q7 -12 8 -2C1 -6 13 -14 6 -21Q6 -13 1 -12C-5 -13 4 -25 2 -29Z',jadePaper[2],.42,
   [['M-14 -9Q-18 -2 -10 5C-12 12 -4 15 1 17C-15 21 -19 11 -15 5Z M10 13Q16 4 11 -4Q13 -5 14 -9L20 8L15 15Z',jadePaper[1]]]],
 ['M0 -17C1 -9 -7 -9 -7 1Q-11 0 -11 -4C-17 11 -6 17 0 17C14 17 17 6 11 0Q11 6 6 5C9 -2 -4 -5 0 -17Z','#97d4fa',.98,
   [['M-12 -3Q-8 11 -5 10Q-4 15 2 17L-11 21L-16 2Z M8 13Q11 7 9 3L12 -1L14 12Z','#67a9d5']]],
 ['M1 -9C-5 -3 -2 2 -6 4Q-8 4 -8 1C-13 11 -6 15.5 0 15.5C9 15.5 12.5 8 8 2Q8 6 5 5C5 -1 0 0 1 -9Z','#fffdf6',.84],
 ['M.8 -4.7C-3.9 -.8 -1.6 3 -4.6 5.6Q-6.1 5.6 -6.1 3.6C-9.3 10.4 -4.6 13.5 0 13.5C6.1 13.5 9.2 8.1 6.1 4.1Q6 7.3 3.8 6.4C3.8 1.3 0 2 .8 -4.7Z','#f7b636',.65,
   [['M1.6 -5Q-.8 0 .8 5.4L0 13.5Q-12 12 -7 0Z','#ffda66']]],
 ['M0 3.2Q.9 7 3.65 7.9Q1 8.9 0 12.4Q-1 8.9 -3.65 7.9Q-.9 7 0 3.2Z','#ffffff',.3]
]
const jadeFlame=cutPaper(214,-24,-34,49,62,[
 ['M2 -29C-10 -22 -2 -16 -8 -10Q-13 -6 -11 -16C-23 -5 -11 1 -15 6C-18 10 -12 20 0 20C16 19 21 8 14 -4Q11 -9 16 -13Q7 -13 8 -3C2 -7 13 -14 6 -21Q6 -13 1 -13C-5 -14 4 -25 2 -29Z',jadePaper[0],1.6],
 ...evolvedSheets
])
const jadeEmber=cutPaper(226,-11,-16,23,29,[
 ['M1 -14C-6 -9 -2 -4 -6 -2Q-8 -3 -7 -6C-13 4 -6 9 0 9C8 9 11 1 6 -5Q6 -1 4 -2Q5 -8 1 -14Z',jadePaper[0],1.05],
 ['M1 -14C-5 -9 -1 -4 -6 -1Q-8 -2 -7 -6C-11 2 -6 7 0 7C7 7 10 1 6 -5Q6 0 3 -1Q5 -8 1 -14Z',jadePaper[2],.34],
 ['M0 -8C-1 -4 -5 -1 -4 2L-6 -1Q-9 6 0 7Q9 6 6 -1L4 1Q4 -3 0 -8Z','#98d7fc',.56],
 ['M0 -4.4C.3 -1.4 -5.5 1 -4 4.8Q.7 8 4.5 4.5Q5.4 1.6 0 -4.4Z',evolvedSheets[2][1],.5],
 ['M0 -1.6Q-4.6 3.4 -2 5Q1 6.7 3 3.6Q3 1 0 -1.6Z','#ffcb4c',.38],
 ['M0 1Q.4 2.7 1.55 3Q.3 3.4 0 4.9Q-.3 3.4 -1.55 3Q-.4 2.7 0 1Z',evolvedSheets[4][1],.16]
])
function jadeTail(j,a,x,y,r,pulse){
 const path=(t,w)=>{
   const h=(t-1)*.79,k=w*(.04+.96*t**.78)
   return [90*cos(h),90*sin(h),-sin(h)*k,cos(h)*k]
 }
 const mint=useChalk('mint-tail'+j,()=>chalkPrint(72,t=>path(t,2.6),481+j,inks[4],false,5))
 const ice=useChalk('ice-tail'+j,()=>chalkPrint(72,t=>path(t,1.46),512+j,inks[3],false,5))
 place(x,y,a,r/90,r/90,amount*(.88+.12*pulse),()=>{
   layChalk(mint);layChalk(ice)
   for(let i=0;i<3;i++){
     const h=-.76+.19*i,rad=90+(i%2?4:-3)
     swipe(rad*cos(h),rad*sin(h),h+pi/2,3.4,.66,i%2?2:4,.8)
   }
 })
}
// Stamp each spark on the floor. Its shadow, base and hit position are fixed.
// Only the tip flickers, so walking away leaves an identifiable path.
function emberFloor(s,f){
 for(const e of f.embers||[]){
   const age=f.n-e.born,left=s.q.emberLife-age,seed=e.born*1.3
   const fade=amp(age,0,3)*amp(left,0,5)
   let hit=9
   for(let i=s.hits.length-1;i>=0;i--){
     const event=s.hits[i];if(event.n<f.n-6)break
     if(event.n<=f.n&&event.born===e.born){hit=f.n-event.n;break}
   }
   const pulse=1-amp(hit,0,6)
   const scale=(.86+.045*sin(seed+age*.52)+.14*pulse)*(.56+.44*fade)
   place(e.x,e.y+3,0,1,1,fade,()=>{
     weaponAura(0,-6,18,jadePool)
     footing(0,1,20,1+e.born%4,.86)
     place(0,-5.5,.1*sin(age*.41+seed),scale,scale*(1+.08*cos(age*.37+seed)),1,jadeEmber)
     if(pulse>0)starlet(6,-13-.6*hit,.65,.24,pulse)
     if(amount)swipe(1.5*sin(age*.25),-16-age*.12,-1.44,2.6,.85,1,.82)
   })
 }
}
function ghost(s,f,front){
 if(!front&&s.evolved)emberFloor(s,f)
 for(const {x,y,a,j} of f.flames){
   if((sin(a)>0)!==front)continue
   let pulse=0
   for(let i=s.hits.length-1;i>=0;i--){
     const h=s.hits[i];if(h.n<f.n-8)break
     if(h.n<=f.n&&h.key===j){pulse=1-amp(f.n-h.n,0,9);break}
   }
   if(amount){
     if(s.evolved)jadeTail(j,a,f.x,f.y-6,s.q.reach,pulse)
     else wisp(j,a,f.x,f.y-6,s.q.reach,f.t,pulse)
   }
   const k=(s.evolved?.94:.83)+.045*cos(9*f.t+j)+.12*pulse
   weaponAura(x,y-7,38,s.evolved?jadePool:mistPool)
   footing(x,y+13,32,1+j%4,.85)
   place(x,y-6,sin(a)*.24+.085*sin(9*f.t+j),k,k*(1+.08*sin(f.t*11+j)),1,s.evolved?jadeFlame:baseFlame)
 }
}
function birds(s,f){
 for(const b of f.birds){
   const {x,y,pitch,side,k,squash,j,dip}=b
   const dots=[]
   for(let i=max(0,f.n-12);i<=f.n;i++){
     const z=s.frames[i].birds[j]
     dots.push({x:z.x-9*z.side*cos(z.pitch)-7*sin(z.pitch),y:z.y+7*cos(z.pitch)-9*z.side*sin(z.pitch)})
   }
   const pearl=s.evolved
   ribbon(dots,1.9+.75*dip,pearl?3:0)

   footing(x,y+34-14*dip,38,j+1,.78);weaponAura(x,y,44,mistPool);place(x,y,pitch,side*k,k*squash,1,()=>press('flight',1,62,magpiePrint(s.evolved,pearl)))
   if(s.evolved&&b.step%54>=26&&b.step%54<30&&f.n>=opening-3&&f.foes.length){
     starlet(b.tip.x,b.tip.y,.5+.14*(b.step%54-26),-.24)
   }
 }
 for(const {age,from,to} of f.rays){
   const dx=to.x-from.x,dy=to.y-from.y,L=Math.hypot(dx,dy)
   const alpha=1-amp(age,3,8),w=1+.25*sin(pi*age/6)
   place(from.x,from.y,Math.atan2(dy,dx),1,1,alpha,()=>{
     const retract=amp(age,3,9)*L
     swipe(retract,0,0,L-retract,w*2.48,0)
     swipe(retract,0,0,L-retract,w*.84,1)
     swipe(retract+L*.26,-4,0,L*.56,.49,2,.88)
     if(age<4)starlet(L,0,.69,.08)
   })
 }
}
function starlet(x,y,k=1,a=0,alpha=1){
 if(!amount)return
 place(x,y,a,k,k,alpha,()=>{
   swipe(-9,0,0,16,1.24,2);swipe(0,-11,pi/2,20,1.17,2)
   swipe(-6,0,0,11,.84,1);swipe(0,-9,pi/2,15,.83,1)
 })
}
const heronPapers=new Map()
function heronPaper(col){
 if(heronPapers.has(col))return heronPapers.get(col)
 const z=68,tile=canvas(z*2,z*2),g=tile.getContext('2d')
 const source=art.sheet.get('flight')
 g.drawImage(source,899,304,z,z,0,0,z,z)
 const pixels=g.getImageData(0,0,z,z),a=pixels.data,value=parseInt(col.slice(1),16)
 const luma=[],rgb=[value>>16,(value>>8)&255,value&255]
 let sum=0
 for(let i=0;i<a.length;i+=4){
   const v=(a[i]+2*a[i+1]+a[i+2])*.25
   luma.push(v);sum+=v
 }
 const mean=sum/luma.length
 for(let i=0;i<a.length;i+=4){
   const grain=Math.max(-29,Math.min(29,luma[i/4]-mean))
   for(let k=0;k<3;k++)a[i+k]=rgb[k]+grain*.84
   a[i+3]=255
 }
 g.putImageData(pixels,0,0)
 g.save();g.translate(2*z,0);g.scale(-1,1);g.drawImage(tile,0,0,z,z,0,0,z,z);g.restore()
 g.save();g.translate(0,2*z);g.scale(1,-1);g.drawImage(tile,0,0,2*z,z,0,0,2*z,z);g.restore()
 // Four orientations join at the actual cut edges of the stock.
 const paper=c.createPattern(tile,'repeat')
 const a0=(value%7)*.172
 paper.setTransform(new DOMMatrix().translate(value%17,value%11).rotate(a0*57.29578).scale(.133))
 heronPapers.set(col,paper)
 return paper
}
function sheetCut(d,color){
 c.fillStyle=heronPaper(color)
 c.fill(typeof d==='string'?new Path2D(d):d)
}
function heronLeg(j,i,gold){
 const ink=i?(gold?'#8e652e':'#716040'):(gold?'#684732':'#484032')
 const {hip,heel,toe,pitch}=j
 const piece=new Path2D()
 piece.moveTo(hip.x,hip.y)
 piece.lineTo(heel.x,heel.y)
 piece.lineTo(toe.x,toe.y)
 c.save()
 c.lineCap='round';c.lineJoin='round';c.lineWidth=1.7
 c.strokeStyle=heronPaper(ink);c.stroke(piece)
 c.translate(toe.x,toe.y);c.rotate(pitch)
 sheetCut('M-3.2 .22 Q-2.4-.23 -.54-1.12 Q.24-1.57 1-.95 Q5-.96 8.2.16 Q8.7.46 8 .85 L2.6.7 L5.9 1.95 Q5.8 2.55 5 2.45 L-.25.87 L-3.2 1 Q-4 .61-3.2 .22Z',ink)
 c.restore()
}
function heronPuppet(p,gold){
 const {headX:x,headY:y,rush:r,load:l,step}=p
 const k=r+.6*l,base=gold?'#c1832d':'#94523a',main=gold?'#e1a33c':'#ad6948'
 const cream=gold?'#fae0a0':'#f0d5ae',deep=gold?'#9e5426':'#653e37',wing=gold?'#efb346':'#b67351'
 const tip='#2c2e38',cheek='#5086ac'
 const joints=heronJoints(p)
 heronLeg(joints[0],0,gold);heronLeg(joints[1],1,gold)
 // A folded tail and two flat scalloped cuts in the same family as flight.png.
 const fold=.23*k+.022*sin(step*2)
 place(0,0,fold,1,1,1,()=>{
   sheetCut('M-12-3 Q-19-1-26 9 Q-27.5 11-24.6 10.4 L-20 9 Q-21 11.5-17 10 Q-9 8-4 2Z',tip)
   sheetCut('M-10-5 Q-20-2-25 7 Q-19 8-13 7 Q-10 6-3 2Z',deep)
 })
 const back=-9.7-.58*l-.8*r,belly=11.5-1.55*k+3.12*r
 // The head and neck share a continuous contour with the breast. The upper
 // stem straightens in pursuit, while the warm bib keeps a slim crescent.
 const rump=7.55-4.55*k
 const neckX=x-8.47+2.05*k+2.8*r,neckY=y-.74-4.38*k-2.18*r
 const skin=new Path2D()
 skin.moveTo(-23,rump)
 skin.bezierCurveTo(-19,-1-6*k,-8,back,-.2,back)
 skin.bezierCurveTo(6+1.6*k,back,neckX-2.4-3.6*k,neckY+6.4-6.3*k-.49*r,neckX,neckY)
 skin.bezierCurveTo(x-5.2+3*r,y-9.3+2.14*r,x+5.5,y-9.4+2.5*r,x+8.44,y)
 // As the bird drops into the sprint, the throat and breast flow into
 // a single convex contour. Match the tangents on both sides of the keel.
 const keel=4.3+2.9*r
 const throatX=x+5.02-2*k+2.3*r,throatY=y+7.24-.47*k-1.94*r
 const tangentX=-2.22-2.16*r,tangentY=10.96-7.33*r
 skin.bezierCurveTo(x+7.8,y+3.2-1.4*r,throatX-.27*tangentX,throatY-.27*tangentY,throatX,throatY)
 skin.bezierCurveTo(throatX+tangentX,throatY+tangentY,17.5+1.7*r,belly-1.3*(1-r),keel,belly)
 skin.bezierCurveTo(keel-10.1,belly+1-r,-12,belly-2.4-2*r,-23,rump)
 skin.closePath()
 sheetCut(skin,main)
 c.save();c.clip(skin)
 const bib=new Path2D()
 bib.moveTo(-21,10)
 bib.bezierCurveTo(-4,9+1.8*r,13+1.1*k,7+3.85*r,x-.7-4*k,y+7.53-.64*k)
 bib.quadraticCurveTo(x+.2,y+2.9+r,x+7.7,y+2.5)
 bib.lineTo(x+18,y);bib.lineTo(x+18,24);bib.lineTo(-20,25);bib.closePath()
 sheetCut(bib,cream)
 c.restore()
 // Short overlap shadow. No painted outlines, secondary bars or breast marks.
 place(.6,-1.25,fold,1,1,1,()=>{
   sheetCut('M9-4 Q1-11-10-6 Q-20-.7-23.7 8 Q-24.4 9-20 9 Q-13 10.2-7 8 Q5 6.8 9-4Z',deep)
   sheetCut('M8.8-4.6 Q-1-12-13-4 Q-19-.5-24.7 7 Q-22 9-16.5 7 Q-16.7 9-10.6 8.2 Q3.4 5.7 8.8-4.6Z',base)
   const front='M10.4-3.8 C6-10.7-6-10.3-14.6-4 Q-21.1.6-23 5 Q-21 6-16 4 Q-19.8 8-10.4 5.2 Q-12.7 8.2-4.4 5.8 C3.1 3.3 8.6-.8 10.4-3.8Z'
   place(.26,.58,0,1,1,.155,()=>path(front,'#4a291e'))
   sheetCut(front,wing)
 })
 // Keep the original blue face and gold iris on both coats.
 place(x,y,p.beakPitch,1,1,1,()=>{
   sheetCut('M-5.7-2.9 Q.2-9.7 8.7-.73 L7.8 3.2 Q5 3.05 2.4 4.2 C-1.8 5.15-5.15 2.08-5.7-2.9Z',cheek)
   const cap=new Path2D()
   cap.moveTo(-15.3,1.34-7.47*r)
   cap.bezierCurveTo(-10.5,-.8-6.58*r,-9.48,-5.7-1.44*r,-5.35,-7.14-.18*r)
   cap.bezierCurveTo(-.77,-8.8+1.4*r,5.47,-7.41+1.57*r,8.39,-.55)
   cap.bezierCurveTo(5.1,-3.2,2.84,-4.34,-.1,-4.18)
   cap.bezierCurveTo(-4,-3.9,-6.01,.83-5.36*r,-11.8,2.82-6.1*r)
   cap.quadraticCurveTo(-11,1.7-5.17*r,-10.86,.2-5.4*r)
   cap.quadraticCurveTo(-13.86,1.67-7.25*r,-15.3,1.34-7.47*r)
   cap.closePath();sheetCut(cap,tip)
   sheetCut('M6.2 0 L8.04-2.28 Q14.65-1.64 20.6 0 Q14.65 1.64 8.04 2.28Z',tip)
   const eye=new Path2D()
   const radius=1.75
   eye.arc(2.18,-.52,radius,0,tau)
   sheetCut(eye,'#efbd5e')
   if(!gold){
     const pupil=new Path2D()
     pupil.arc(2.18,-.52,radius*birdPupilRatio,0,tau)
     sheetCut(pupil,birdPupilInk)
   }
 })
}
function drawRunningChalk(p,evolved){
 if(!amount||p.rush<=0||p.active===false)return
 const foot=p.ground-p.y,phase=p.step*.67
 const curl=useChalk('stride',()=>chalkPrint(89,t=>{
   const a=t*tau*1.81,r=1.3+12.3*t+.22*sin(3*a)
   return [r*cos(a),r*sin(a),-.76*sin(a),.76*cos(a)]
 },442,milkInk,false,7))
 const puff=useChalk('stride-dust',()=>chalkPrint(26,t=>{
   const a=1.02+t*4.69,r=3.9+.44*cos(3*a)
   return [r*cos(a),r*sin(a),-.62*sin(a),.62*cos(a)]
 },507,milkInk,false,6))
 const k=p.rush*(evolved?.66:.62)
 place(5.4,foot-7.4,0,1.14,.68,k,()=>{
   place(0,0,phase,1,1,1,()=>layChalk(curl))
 })
 // A little dry chalk drifts off with each push-off, without a solid fill.
 for(let i=0;i<3;i++){
   const age=wrapBird(p.step/pi+i/3,1)
   swipe(-17-age*28-i*6,foot-1-i*4.8,-.02,9+14*(1-age),i===1?.77:.6,1,k*(1-age*.77))
 }
 for(let i=0;i<2;i++){
   const age=wrapBird(p.step/pi/2+i*.5,1),r=.6+age*.79
   place(-13-25*age,foot-2-age*age*8,-age*1.67,r,r,k*sin(pi*age),()=>layChalk(puff))
 }
}
function drawHeron(s,f,p=f.heron){
 const {d,evolved}=s,W=d.w,H=d.h
 const x=wrapBird(p.x,W),y=wrapBird(p.y,H)
 const xs=[x],ys=[y]
 if(evolved){
   if(x<260)xs.push(x+W)
   if(x>W-260)xs.push(x-W)
   if(y<190)ys.push(y+H)
   if(y>H-190)ys.push(y-H)
 }
 for(const u of xs)for(const v of ys){
   const bx=d.x-W/2+u,by=d.y-H/2+v
   if(p.trail>1)place(bx,by,p.heading,1,1,p.fade,()=>{
     const len=p.trail
     swipe(-len,0,0,len,3.2,evolved?2:0,.91)
     swipe(-len*.94,-.6,0,len*.96,1.54,1,1)
     swipe(-len*.72,-8,.018,len*.65,1.34,evolved?0:2,.92,-.53)
     swipe(-len*.5,7,-.036,len*.48,1.22,1,.92,.68)
     if(options.spark)for(let j=0;j<6;j++){
       const age=((p.n+j*7)%16)/16
       const xx=-.96*len*age-10,yy=(j%2?-1:1)*(7+11*age+.83*j)
       swipe(xx,yy,.12*sin(j),4+8*age,.96,j%3,1-age)
       if(evolved&&j%3===1)starlet(xx,yy,.59*(1-age),.23,1-age)
     }
   })
   if(bx<d.x-W/2-65||bx>d.x+W/2+65||by<d.y-H/2-65||by>d.y+H/2+65)continue
   footing(bx,by+p.ground-p.y,37+15*p.rush,p.bird+1);weaponAura(bx,by,44)
   place(bx,by,0,p.side,1,1,()=>{
     drawRunningChalk(p,evolved)
     heronPuppet(p,evolved)
     if(options.spark&&p.load>.3)starlet(p.headX+20.6,p.headY,.74*p.load,.04,p.load)
     if(evolved&&options.spark){
       for(let j=0;j<2;j++){
         const k=.246+.216*sin(p.n*.21+3*j)
         starlet(-23+14*j,-11-7*j,k,.15,.92)
       }
     }
   })
 }
}

// Make a paper swatch for each facet. Geometry, direction and lighting belong
// to each growing crystal, not to a printed cluster.
const saltStock=new Map()
function saltChalk(face,ev){
 const key=2*face+(ev?1:0)
 if(!saltStock.has(key)){
   const g=canvas(96,96),ctx=g.getContext('2d')
   const img=ctx.createImageData(96,96),data=img.data
   let seed=311+face
   const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
   const grain=Array.from({length:128},()=>rnd()*32-16)
   const rgb=[[85,134,145],[124,163,171],[177,203,199],[222,231,213],[253,248,222]][face]
   for(let y=0;y<96;y++)for(let x=0;x<96;x++){
     const i=(96*y+x)*4,d=(rnd()-.5)*62+grain[(x+y*.23)|0]
     // Keep the paper grain in the colour, without holes in the facet.
     const fibre=rnd()<.046?-14:6*(rnd()-.5)
     for(let k=0;k<3;k++)data[i+k]=rgb[k]+d+fibre
     data[i+3]=255
   }
   if(ev)jadeSalt(data)
   ctx.putImageData(img,0,0)
   const pat=c.createPattern(g,'repeat')
   pat.setTransform(new DOMMatrix().scale(.28))
   saltStock.set(key,pat)
 }
 return saltStock.get(key)
}
// The spreading front controls WHEN a cluster sprouts. Its foot never
// travels with the front. Positive local Y points into the lawn.
function saltBed(radius,outer,seed,a){
 const drift=.5+.5*sin(8.75*seed),dx=cos(a),dy=sin(a)
 const dist=radius*((outer?.78:.7)+.17*drift)
 const h=(outer?39:31)*(1+.14*sin(3.87*seed)+.036*dy)
 return {seed,dx,dy,dist,x:dist*dx,y:dist*dy,h,
   width:h*(.206+.035*cos(6.9*seed)),
   lean:dx*(.22+.099*cos(4.8*seed))+.026*sin(7*seed),
   twin:seed%4!==0}
}
function saltPrism(h,w,lean,seed,ev){
 const dx=lean*h,cut=.67+.061*cos(seed*2.23)
 const tip=[dx,-h],l=[cut*dx-w,-h*(cut+.048*sin(seed*2.87))]
 const r=[cut*dx+w,-h*(cut+.055*cos(seed*3.53))]
 const ridge=[dx*(cut-.09)-w*(.11+.39*cos(3*seed)),-h*(cut-.148)]
 const foot=[-w*.79,-.065*h],toe=[w*(.68+.11*sin(seed*3)),-.04*h]
 const base=[-.09*w,0],outline=[foot,l,tip,r,toe,base]
 function facet(tone,...pts){
   c.beginPath();c.moveTo(...pts[0])
   for(let k=1;k<pts.length;k++)c.lineTo(...pts[k])
   c.closePath()
   c.fillStyle=saltChalk(tone,ev);c.fill()
 }
 facet(0,...outline)
 facet(2,foot,l,ridge,base)
 facet(1,base,ridge,r,toe)
 facet(4,l,tip,ridge)
 facet(3,tip,r,ridge)
 facet(3,foot,l,[l[0]+.41*w,l[1]*.89])
 facet(0,toe,[r[0]-.13*w,r[1]*.66],r)
 c.beginPath();c.moveTo(...outline[0])
 for(const q of outline.slice(1))c.lineTo(...q)
 c.closePath();c.lineWidth=.51;c.strokeStyle='#fffdecda';c.stroke()
 for(const [from,to] of [[l,tip],[ridge,base],[l,ridge]]){
   const x=to[0]-from[0],y=to[1]-from[1]
   swipe(...from,Math.atan2(y,x),Math.hypot(x,y),.49,1,.83)
 }
}
function saltGrains(b,t,ev){
 for(let j=0;j<(ev?10:5);j++){
   const a=b.seed*7.49+j*2.39,u=sat((t-.054*(j%3))/.49)
   if(!u||u>=1)continue
   const drift=(1-(1-u)**2)*(ev?34:22)
   const x=(b.dx*.83+cos(a)*.88)*drift
   const y=(b.dy*.83+sin(a)*.46)*drift-(15+9*cos(5.42*a))*4*u*(1-u)
   const size=(1.2+1.85*(.5+.5*cos(3*a)))*(1-.32*u)
   place(x,y,a+u*(j%2?2:-3),size,size,amp(u,0,.11)*(1-amp(u,.65,1)),()=>{
     c.fillStyle=ev?'#548e78':'#6e9291';c.fillRect(-.38,-.26,1,1)
     c.fillStyle=j%4===0?(ev?'#aeefd1':'#c7e7e1'):'#fffdee';c.fillRect(-.5,-.5,1,1)
   })
 }
}
function standingSalt(b,t,ev){
 footing(0,0,b.width*2.2,2,amp(t,0,.08))
 const {seed,h,width:w,lean}=b
 const rise=amp(t,0,.182)+.057*sin(pi*amp(t,.117,.284))
 if(!rise)return
 const side=abs(lean)>.105?Math.sign(lean):(seed%2?1:-1)
 footing(0,1,w*(b.twin?4.1:3.1),1+seed%4,.85);weaponAura(0,-h*rise*.45,h*.82,ev?jadePool:mistPool)
 swipe(-w*1.25,0,-.035,2.5*w,1.65,ev?4:3,.68)
 // Both prisms end in the same small seam. Only the tips fan outward.
 if(b.twin){
   const second=amp(t,.044,.225)
   if(second>0)place(-side*.76*w,-.54,0,1,second,1,()=>{
     saltPrism(h*(.55+.15*cos(seed*7)),w*.78,lean*.45-side*(.38+.12*sin(9*seed)),seed+51,ev)
   })
 }
 place(b.twin?side*w*.36:0,0,0,1,rise,1,()=>saltPrism(h,w,lean,seed,ev))
 swipe(-w*.99,.22,.067,1.88*w,.83,1,.89)
 if(options.spark&&seed%3===0)starlet(h*lean+side*w*.37,-h*rise,.62*sin(pi*sat((t-.12)/.34)),.19)
 if(options.chips)saltGrains(b,t,ev)
}
// The floor marks and the upright prisms share the same fixed roots.
const saltLayouts=new Map()
function saltLayout(radius,ev){
 const outer=radius>145,count=outer?14:ev?10:9
 const key=radius+'/'+count
 if(!saltLayouts.has(key)){
   saltLayouts.set(key,Array.from({length:count},(_,j)=>{
     const seed=j+3+(outer?17:0)
     const a=tau*(j+(outer?.38:.71))/count+.076*sin(4.6*seed)
     const b=saltBed(radius,outer,seed,a)
     const onset=(outer?.40:.155)+.161*(b.dist/radius-.7)/.25
     return {...b,a,j,onset}
   }))
 }
 return saltLayouts.get(key)
}
// Draw every spoke beneath both rings and the puppet. Only the chalk
// advances across the ground. The crystal grows vertically at its end.
function saltLines(s,shot){
 if(!amount)return
 const {x,y,age,life,r}=shot,u=age/life,outer=r>145
 const fade=1-amp(u,.8,1)
 if(!fade)return
 for(const b of saltLayout(r,s.evolved)){
   const start=12+(outer?12:0)+4*sin(b.seed)
   const reach=(b.dist-start)*amp(u,outer?.13:0,b.onset+.04)
   if(reach<1)continue
   const px=x+start*b.dx,py=y+start*b.dy
   swipe(px,py,b.a,reach,1.53,s.evolved?4:3,.96*fade)
   if(reach>3)swipe(px+2*b.dx+.52*b.dy,py+2*b.dy-.52*b.dx,b.a,reach-2,.73,1,.87*fade)
 }
}
function bloom(s,f,shot,front){
 const {x,y,age,life}=shot,u=age/life,ev=s.evolved,outer=shot.r>145
 const fade=1-amp(u,.8,1)
 if(!fade)return
 const beds=[]
 for(const b of saltLayout(shot.r,ev)){
   const {a,j}=b
   if((b.y>0)!==front)continue
   // Three rings break the soil in sequence, leaving only the main two standing.
   if(!outer&&j%2===0&&u<.6){
     const first={...b,x:cos(a)*34,y:sin(a)*32,h:b.h*.56,width:b.width*.59,twin:false}
     if(abs(first.x)>17)beds.push({...first,t:u-.044,opacity:1-amp(u,.31,.56)})
   }
   const t=u-b.onset
   if(t>0)beds.push({...b,t,opacity:1})
 }
 for(const b of beds.sort((a,b)=>a.y-b.y)){
   place(x+b.x,y+b.y,0,1,1,fade*b.opacity,()=>standingSalt(b,b.t,ev))
 }
}

const bellPeriod=20
// The loop and shell turn together around the joint at the base of the loop.
// Angles are absolute in screen space, distances in the artwork's units.
// Store both trajectories so scrubbing and slow motion use the same motion.
const ferrule=8, mouth=41, pendulumSteps=24
function ringMotion(evolved){
 const length=mouth-ferrule, arm=27, center=18, mass=.031
 const I=center*25+mass*length*length, J=mass*arm*28, cross=mass*length*arm
 const g=2.55, end=(evolved?3:1)*bellPeriod,poses=[]
 const push=t=>abs(t)<3?(1+cos(pi*t/3))/6:0
 let angle=0,tail=0,v=0,w=0
 for(let i=0;i<=(end+21)*pendulumSteps;i++){
   const t=i/pendulumSteps-7
   poses.push({angle,tail,w})
   // A short gust starts the stroke. Let the second swing coast, then
   // add energy before the third strike. No angle resets between strokes.
   const drive=(evolved?.196:.16)*push(t+.15)+(evolved?.116*push(t+.15-2*bellPeriod):0)
   const brake=amp(t,end-bellPeriod/4+.5,end+.5)
   const hinge=.044*J*(w-v), a=angle-tail
   const M=cross*cos(a),N=cross*sin(a),det=I*J-M*M
   const body=I*(drive-(.011+.59*brake)*v)-g*(center+mass*length)*sin(angle)-N*w*w+hinge
   const weight=-mass*g*arm*sin(tail)+N*v*v-hinge-J*(.195+.1*brake)*w
   // Solve the two coupled torques before advancing either arm.
   v+=(body*J-weight*M)/(det*pendulumSteps)
   w+=(weight*I-body*M)/(det*pendulumSteps)
   angle+=v/pendulumSteps
   tail+=w/pendulumSteps
 }
 return poses
}
const bellTracks=[ringMotion(false),ringMotion(true)]
function bellPose(s,n,first){
 const ev=s.evolved,start=first-bellPeriod/4
 const end=start+bellPeriod*(ev?3:1)
 if(n<=start-7||n>=end+13)return null
 const origin=s.frames[first].shots.find(p=>p.kind===16)
 const k=ev?1.08:.91
 const time=(n-start+7)*pendulumSteps,j=Math.floor(time),u=time-j
 const track=bellTracks[+ev],a=track[j],b=track[j+1]
 const angle=a.angle+(b.angle-a.angle)*u,tail=a.tail+(b.tail-a.tail)*u,w=a.w+(b.w-a.w)*u
 // A little flex at the thread keeps the light paper trailing the bead.
 return {x:origin.x,y:origin.y-89*k-33,k,angle,tongue:tail+.62*w,paper:tail-.32*w,
   alpha:amp(n,start-7,start-2)*(1-amp(n,end+2,end+13))}
}

// Broad ceramic shapes and a single rosette. A soft cut-shadow sits only
// at the paper overlaps. Surface fibres stay below the motif's contrast.
const bellPaper=[]
function makeWindBell(ev){
 function print(left,top,width,height,pieces){
   const k=6,card=canvas(width*k,height*k),g=card.getContext('2d')
   g.scale(k,k);g.translate(-left,-top)
   for(const [colour,form,shadow] of pieces){
     g.fillStyle=colour;g.shadowColor=shadow?'#59321335':'transparent'
     g.shadowOffsetY=k*.68;g.shadowBlur=k*.74
     g.fill(typeof form==='string'?new Path2D(form):form,'evenodd')
   }
   const img=g.getImageData(0,0,card.width,card.height),px=img.data
   let seed=117
   for(let i=0;i<px.length;i+=4)if(px[i+3]){
     seed=(Math.imul(1664525,seed)+1013904223)>>>0
     const d=15*(seed/4294967296-.5)
     for(let j=0;j<3;j++)px[i+j]+=d
   }
   g.putImageData(img,0,0)
   return ()=>c.drawImage(card,left,top,width,height)
 }
 const circle=(x,y,r)=>{const p=new Path2D();p.arc(x,y,r,0,tau);return p}
 const rim=ev?'#edaf40':'#396568',accent=ev?'#ffd071':'#518186'
 const loop=print(-8,-7,16,18,[
   [ev?'#ac5727':'#7b533c','M-2 4H2V10H-2Z M-5 0A5 5 0 1 1 5 0A5 5 0 1 1-5 0M-2.5 0A2.5 2.5 0 1 0 2.5 0A2.5 2.5 0 1 0-2.5 0'],
   ['#eab351','M-2.7 5H2.7V10H-2.7Z']
 ])
 const flower=new Path2D(),count=ev?8:5
 for(let j=0;j<count;j++){
   const a=j*tau/count
   const petal=ev?'M0 -1Q-5 -6 0 -12Q5 -6 0 -1Z':'M0 -1C-8 -6-3 -12 0 -10C3 -12 8 -6 0 -1Z'
   flower.addPath(new Path2D(petal),new DOMMatrix().translate(0,23).rotate(a*180/pi))
 }
 const body=print(-29,4,58,44,[
   [ev?'#9a3426':'#cbaf84','M-25 32C-25 17-15 7 0 7C15 7 25 17 25 32Q25 43 0 43Q-25 43-25 32Z',true],
   [ev?'#c94631':'#fff2d9','M-25 31C-25 17-15 6.5 0 6.5C15 6.5 25 17 25 31Q25 40 0 40Q-25 40-25 31Z'],
   [ev?'#8a28222e':'#ac794524','M11 8.65Q25 15 25 31Q25 39 2 40Q27 30 11 8.65Z'],
   [rim,'M-25 30C-20 36 17 37 25 30V32C25 46-25 46-25 32Z',true],
   [ev?'#803524':'#2c4644','M-18 40Q-14 35 0 35Q14 35 18 40Q11 43 0 43Q-11 43-18 40Z'],
   [ev?'#fff0b6':'#c54b37',flower,true],
   [ev?'#c44823':'#ffd466',circle(0,23,3.6)],
   ...(ev?[['#ffc44b',circle(0,23,2.2)]]:[])
 ])
 const tongue=print(-6,-3,12,24,[
   ['#875031','M-1 -1H1V18H-1Z'],
   ['#ac612f',circle(0,6.4,3.8),true],['#fbc358',circle(0,5.7,3.55)]
 ])
 const slip=print(-10,-2,20,40,[
   [rim,'M-8 0H8V34L-8 35Z',true],
   [accent,'M-8 0H8V32L-8 33Z'],
   [ev?'#b2612a':'#f6dd9f',circle(0,3.4,1.2)]
 ])
 return {loop,body,tongue,slip}
}
function bellPuppet(p,ev){
 const paper=bellPaper[+ev]??=makeWindBell(ev)
 place(p.x,p.y,0,p.k,p.k,p.alpha,()=>{
   place(0,ferrule,p.angle,1,1,1,()=>{
     c.translate(0,-ferrule)
     paper.loop()
     place(0,2,0,1,1,1,paper.body)
     // Relative angles keep the three parts connected as the paper trails.
     place(0,mouth,p.tongue-p.angle,1,1,1,()=>{
       paper.tongue()
       place(0,14,p.paper-p.tongue,1,1,1,paper.slip)
     })
   })
 })
}
function ringBell(s,p,time,first){
 // The hook is the pivot, so the little pool of light follows the shell.
 const arm=(25-ferrule)*p.k
 place(p.x-arm*sin(p.angle),p.y+ferrule*p.k+arm*cos(p.angle),0,1,1,p.alpha,()=>{
   weaponAura(0,0,42*p.k)
 })
 bellPuppet(p,s.evolved)
 // The chalk accents recede as the bell swings away from each strike.
 if(!amount||!options.spark)return
 const stroke=s.evolved?max(0,min(2,Math.round((time-first)/bellPeriod))):0
 const a=abs(time-first-stroke*bellPeriod)
 const k=(1-amp(a,0,5))*p.alpha
 if(k>.01)place(p.x,p.y+ferrule*p.k,p.angle,p.k,p.k,k,()=>{
   c.translate(0,2-ferrule)
   for(const side of [-1,1]){
     const l=25
     starlet(side*l, 34, (.47+.33*k),-.11)
     if(s.evolved)swipe(side*(l+3),34,side>0?-.42:pi+.42,13*k,1.45,2)
   }
 })
}
// Dry gold has a narrow ochre edge for contrast against the warm court.
const ringingGold=[[186,98,17],[255,187,32],[255,232,106]]
const ringingLight=[[250,177,44],[255,230,106],[255,250,194]]
function bellArc(x,y,r,angle,style,opacity){
 const ink=useChalk('bell-'+style,()=>chalkPrint(99,t=>{
   const a=(t-.5)*(style===2?.68:.786)
   const edge=82+.28*sin(t*8.4)+.13*cos(t*17)
   const w=(.18+.82*sin(pi*t)**.42)*[2.1,.9,.78][style]
   return [edge*cos(a),edge*sin(a),-sin(a)*w,cos(a)*w]
 },942+style,style===1?ringingLight:ringingGold,false,4))
 place(x,y,angle,r/82,r/82,amount*opacity,()=>layChalk(ink))
}
function bellWave(s,p){
 if(!amount)return
 const {x,y,age,life}=p,u=age/life,r=p.r*sat(age/.36)
 const fade=1-amp(u,.71,1)
 if(r<1||!fade)return
 for(let j=0;j<8;j++){
   const a=(j+.5)*pi/4+u*.09
   bellArc(x,y,r,a,0,fade)
   bellArc(x,y,r*.983,a,1,fade)
   if(s.evolved){
     bellArc(x,y,r*.795,a-.04,2,.87*fade)
     const b=a-pi/8,edge=r*.968,glint=amp(r,19,55)*(.75+.21*sin(j*2+u*8))
     if(options.spark&&glint>0)starlet(x+cos(b)*edge,y+sin(b)*edge,glint*.91,b+.27,fade)
     const off=b+.114
     swipe(x+.77*r*cos(off),y+.77*r*sin(off),off,edge*.157,1.3,2,fade*.8)
   }
 }
}

function bellFooting(s,f){
 for(const first of s.casts){
   const p=bellPose(s,f.n,first)
   if(!p)continue
   const origin=s.frames[first].shots.find(shot=>shot.kind===16)
   place(origin.x,origin.y,0,1,1,p.alpha*.8,()=>footing(0,0,39*p.k,2))
 }
}
function drawBell(s,f,time=f.n){
 for(const first of s.casts){
   const p=bellPose(s,time,first)
   if(p)ringBell(s,p,time,first)
 }
}
// One flat eight-sided print, at the exact radius of the contact polygon.
// Four corner leaves borrow the green and honey pigments from street paving.
const glazeStock=[]
function glazePattern(ev,part='whole'){
 const plate=canvas(640,640),g=plate.getContext('2d')
 const dark=ev?'#28525c':'#294f7b',mid=ev?'#468681':'#507ca4',light=ev?'#a7c9b2':'#99b9c8'
 const milk='#f6eaca',gold=ev?'#e3a343':'#8fb4ca',bud=ev?'#bd5038':'#365f8e',tip=ev?'#ee9260':'#6597ba'
 g.translate(320,320);g.scale(3.2,3.2)
 function poly(col,rad){
   g.beginPath()
   for(let j=0;j<8;j++){
     const a=(j+.5)*pi/4
     g.lineTo(rad*cos(a),rad*sin(a))
   }
   g.closePath();g.fillStyle=col;g.fill()
 }
 const ink=(colour,d)=>{g.fillStyle=colour;g.fill(new Path2D(d))}
 const dot=(colour,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=colour;g.fill()}
 // Indigo and cream reserve, or jade glaze with cinnabar buds.
 if(part!=='flower'){
   poly(dark,100);poly(ev?gold:milk,96.5);poly(dark,94.4);poly(milk,88)
   for(let j=0;j<8;j++){
     g.save();g.rotate(j*pi/4)
     ink(milk,'M0 -91 L5.2 -88.5 L0 -86.1 L-5.2 -88.5Z')
     g.restore()
   }
 }
 if(part!=='rim')paintFlower()
 function paintFlower(){
   for(let j=0;j<8;j++){
     g.save();g.rotate(j*pi/4)
     ink(mid,'M-30 -74 Q-12 -81 -4 -70 Q-15 -64 -30 -74Z M30 -74 Q12 -81 4 -70 Q15 -64 30 -74Z')
     ink(light,'M-30 -74 Q-21 -71 -12 -72 Q-18 -67 -30 -74Z M30 -74 Q21 -71 12 -72 Q18 -67 30 -74Z')
     ink(ev?bud:dark,'M0 -79 Q14 -69 0 -60 Q-14 -69 0 -79Z')
     dot(ev?gold:milk,0,-70,2.9)
     g.rotate(pi/8)
     ink(dark,'M0 -82 C-2 -75 -11 -75 -6 -66 Q-3 -61 0 -59 Q3 -61 6 -66 C11 -75 2 -75 0 -82Z')
     ink(gold,'M0 -76 L3.6 -69 L0 -64 L-3.6 -69Z')
     g.restore()
   }
   // A continuous eight-petal medallion. No shadow or second plate.
   for(let j=0;j<8;j++){
     g.save();g.rotate(j*pi/4)
     ink(mid,'M0 -59 Q12 -54 13 -45 C18 -33 8 -19 0 -14 C-8 -19 -18 -33 -13 -45 Q-12 -54 0 -59Z')
     ink(dark,'M0 -59 Q12 -54 13 -45 Q8 -49 0 -46 Q-8 -49 -13 -45 Q-12 -54 0 -59Z')
     ink(light,'M0 -53 L5 -46 L0 -20 L-5 -46Z')
     g.restore()
   }
   for(let j=0;j<8;j++){
     g.save()
     g.rotate((j+.5)*pi/4)
     ink(dark,'M0 -55 Q6 -46 10 -45 Q24 -33 0 -10 Q-24 -33 -10 -45 Q-6 -46 0 -55Z')
     ink(milk,'M0 -48 C1 -44 13 -42 11 -34 Q10 -25 0 -15 Q-10 -25 -11 -34 C-13 -42 -1 -44 0 -48Z')
     ink(bud,'M0 -43 C13 -38 9 -29 0 -19 C-9 -29 -13 -38 0 -43Z')
     ink(tip,'M0 -39 Q8 -32 0 -23 Q-8 -32 0 -39Z')
     dot(ev?gold:dark,0,-32,2.8)
     g.restore()
   }
   dot(milk,0,0,15);dot(dark,0,0,12.5);dot(gold,0,0,9.8)
   dot(ev?bud:milk,0,0,6.7);dot(ev?milk:dark,0,0,3.1)
 }
 // Fine mottling is baked once. No frame noise and no alpha below the glaze.
 const pic=g.getImageData(0,0,640,640),rgba=pic.data
 let seed=913
 function random(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
 const noise=Array.from({length:160*160},random)
 for(let i=0;i<rgba.length;i+=4){
   if(!rgba[i+3])continue
   const x=(i/4)%640,y=Math.floor(i/2560)
   const d=38*(random()-.5)+17*(noise[(x>>2)+160*(y>>2)]-.5)
   for(let j=0;j<3;j++)rgba[i+j]+=d
 }
 g.putImageData(pic,0,0);return plate
}

// Compose at full opacity so the ground shows through each print only once.
const centreStock=[]
function spinningPrint(ev,time){
 const stock=centreStock[+ev]??={
   rim:glazePattern(ev,'rim'),flower:glazePattern(ev,'flower'),
   plate:canvas(640,640)
 }
 if(stock.time!==time){
   const g=stock.plate.getContext('2d')
   g.clearRect(0,0,640,640)
   g.drawImage(stock.rim,0,0)
   g.save()
   g.translate(320,320)
   g.rotate(tau*(time%20)/20)
   // The longest tip (82) stays inside the rim's apothem (88 cos π/8).
   g.scale(.98,.98)
   g.drawImage(stock.flower,-320,-320)
   g.restore()
   stock.time=time
 }
 return stock.plate
}
function windowPrint(s,f){
 const plate=glazeStock[+s.evolved]??=glazePattern(s.evolved)
 for(const p of f.shots){
   const r=p.outer,print=p.slot===0?spinningPrint(s.evolved,f.t):plate
   place(p.x,p.y,0,1,1,.5*p.opacity,()=>c.drawImage(print,-r,-r,2*r,2*r))
 }
}

// A cloud of powder, expanding, curling upwards, then breaking into wisps.
// Sample the paper once, never draw a different random grain each frame.
let kiteDust
function powderPrint(){
 const cloud=canvas(156,156),g=cloud.getContext('2d'),pix=g.createImageData(156,156),a=pix.data
 let seed=217
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 for(let i=0;i<156*156;i++){
   const x=(i%156-78)/74,y=(Math.floor(i/156)-78)/74
   const r=Math.hypot(x,y)+.03*sin(8*x+7*y)+.02*cos(15*x-8*y)
   const k=rnd(),shade=15*k-6
   a[4*i]=247+shade;a[4*i+1]=247+shade;a[4*i+2]=229+shade
   a[4*i+3]=245*(.31+.69*k)*(1-amp(r,.52,1))*(k<.12?.27:1)
 }
 g.putImageData(pix,0,0);return cloud
}
function kiteSteam(s,p,edge=s.evolved){
 if(!amount)return
 const t=(p.age+1)/16,out=1-amp(t,.35,1)
 const span=curve(t),u=amp(t,0,.22)
 const x=p.x+(s.id===0?3*cos(p.dir):edge?-6:8)*(s.id===15&&s.alternate?-1:1)*span,y=p.y-5-11*t*t
 kiteDust??=powderPrint()
 const curl=useChalk('vapour',()=>chalkPrint(26,t=>{
   const a=t*4.51+.62,r=2+4.1*t,k=.64*(1-.34*t)
   return [r*cos(a),r*sin(a),-sin(a)*k,cos(a)*k]
 },190,milkInk,false,6))
 place(x,y,0,1,1,out,()=>{
   for(let j=0;j<6;j++){
     const a=j*tau/6+.16*sin(17*j)+.31*p.key
     const r=(6+2.7*cos(8*j+2))*(.47+u*.72)*(1-.62*t*t)
     const dist=2+span*(9+2*cos(7*j))+.56*j
     const dx=dist*cos(a),dy=dist*.81*sin(a)-t*j*.73
     place(dx,dy,0,1,1,.93,()=>c.drawImage(kiteDust,-r,-r,2*r,2*r))
     if(j%2===0)place(dx,dy,a+t*1.6,r*.21,-r*.2,.94,()=>layChalk(curl))
   }
   const core=(8+3*u)*(1-amp(t,.28,.83))
   if(core>.05)c.drawImage(kiteDust,-core,-core,2*core,2*core)
   for(let j=0;j<6;j++){
     const a=1.4+j*2.4,d=8+span*(14+3*sin(6*j))
     swipe(d*cos(a),d*.79*sin(a),a-.24,1.1+2.7*abs(sin(j)),.86,1,.94*amp(t,0,.24))
   }
 })
}
function kiteTrail(s,n,key,fade=1){
 if(!amount||!fade)return
 const dots=[],last=s.frames[n].shots.find(p=>p.key===key)
 if(!last)return
 // Keep a complete wave in the trail even as samples get closer together.
 for(let j=n;j>=0;j--){
   const p=s.frames[j]?.shots.find(p=>p.key===key)
   if(!p)break
   dots.push({x:p.x,y:p.y-5})
   if(Math.hypot(last.x-p.x,last.y-p.y)>last.wavelength+22)break
 }
 dots.reverse()
 place(0,0,0,1,1,fade,()=>ribbon(dots,2.32,last.sacred?2:0))
}

// Three separate chalk passes. Cache only the paper impression, so individual
// grains do not swim from frame to frame as the feet or the camera move.
const footMarks=new Map()
function footMark(variant){
 const key=variant+(light.night?8:0)
 if(footMarks.has(key))return footMarks.get(key)
 const ink=light.night?[[8,10,30],[15,22,44],[47,53,78]]:[[77,49,33],[109,75,45],[162,125,85]]
 const tile=canvas(336,98),g=tile.getContext('2d')
 g.setTransform(7,0,0,7,168,49)
 const blue=light.night?[[13,19,40],[24,38,65],[53,76,100]]:[[87,60,45],[119,88,65],[176,139,87]]
 const lines=[
  [-16,15,-1.96,.77,.84],
  [20,-20,.19,.97,.97],
  [-16,12,2.72,.69,.78]
 ]
 lines.forEach(([x1,x2,y,width,a],i)=>{
   const seed=1483+variant*53+i*11
   const l=x1+1.6*sin(seed),r=x2+1.32*cos(seed)
   const chalk=chalkPrint(abs(r-l),t=>{
     const pressure=.54+.46*pow(sin(t*pi),.58)
     const x=l+(r-l)*t
     const wobble=.17*sin(t*4+seed)+.12*sin(t*12+variant)+.07*cos(t*23+i)
     return [x,y+wobble-.028*x,pressure*width,-.041]
   },seed,i===2?blue:ink,false,7)
   g.globalAlpha=a
   g.drawImage(chalk.tile,chalk.x,chalk.y,chalk.w,chalk.h)
 })
 footMarks.set(key,tile)
 return tile
}
function footing(x,y,w,variant,opacity=1){
 c.save()
 c.globalAlpha*=opacity*(light.night?.74:.62)
 c.drawImage(footMark(variant),x-w*.5,y-w*7/48,w,w*14/48)
 c.restore()
}
function poolStamp(tint,peak,shoulder){
 const plate=canvas(192,192),g=plate.getContext('2d')
 const glow=g.createRadialGradient(96,96,0,96,96,96)
 for(const [d,a] of [[0,peak],[.33,peak*.8],[.55,shoulder],[.78,shoulder*.22],[1,0]]){
   glow.addColorStop(d,'rgba('+tint+','+a+')')
 }
 g.fillStyle=glow;g.fillRect(0,0,192,192)
 return plate
}
const jadePool=poolStamp('145,249,197',.39,.15)
const starPool=poolStamp('255,216,144',.31,.113)
const mistPool=poolStamp('163,207,252',.26,.12)
function pool(tile,x,y,r,h=r){
 c.drawImage(tile,x-r,y-h,2*r,2*h)
}
// Scale only the weapon pass. The building windows share the warm stamp.
const weaponHaloStrength=.70
function weaponAura(x,y,r,stamp=starPool){
 if(!light.night)return
 c.save()
 c.globalAlpha*=weaponHaloStrength
 pool(stamp,x,y,r)
 c.restore()
}
function whorl(x,y,r,u,colour,mode){
 const opacity=1-amp(u,.65,1)
 for(let j=0;j<4;j++){
   const a=tau*j/4+u*.2
   orbit(x,y,r,a-1.55,1.47,colour,.91*opacity,1.77)
   orbit(x,y,r-2,a-1.55,1.34,1,opacity,.91)
   if(mode==='burst')starlet(x+cos(a)*r,y+sin(a)*r,.6,a,opacity)
 }
}
function ground(s,f,showLines){if(s.id===5){
   if(light.night)for(const a of f.shots)if(a.opacity>.25)weaponAura(a.x,a.y,a.outer*1.18,mistPool)
   return windowPrint(s,f)
 }
 if(s.id===16)bellFooting(s,f)
 if(showLines&&s.id===3)for(const shot of f.shots)if(shot.kind===3)saltLines(s,shot)
 if(s.id===1)place(0,0,0,1,1,1,()=>ghost(s,f,false))
 for(const p of f.shots){
   const {x,y,r,age,life}=p,u=age/life,fade=1-amp(u,.75,1)
   if(p.kind===3)bloom(s,f,p,false)

   if(p.kind===16)bellWave(s,p)
   if(p.kind===2){
     weaponAura(x,y,38)
     whorl(x,y,r*(.91+.09*u),u,p.sacred?2:0,'burst')
     for(let side of [-1,1]){
       footing(x-side*13*sin(p.dir),y+side*13*cos(p.dir)+5,26,side+2,.72*fade)
       place(x-side*13*sin(p.dir),y+side*13*cos(p.dir),p.dir,-1,p.sacred?-side:-1,fade,()=>press('flight',2,35))
     }
     if(p.sacred)for(let j=0;j<10;j++){
       const a=j*tau/10,R=r*(.38+.69*curve(u))
       starlet(x+R*cos(a),y+R*sin(a),1.1*(1-u),a,fade)
     }
   }
 }
}
function air(s,f,time){
 if(s.id===1)place(0,0,0,1,1,1,()=>ghost(s,f,true))
 if(s.id===4)birds(s,f)
 for(const p of f.shots){
   const {x,y,dir,key}=p
   if(p.kind===3)bloom(s,f,p,true)
   if(p.kind!==0&&p.kind!==15)continue
   footing(x,y+12,p.kind===15?36:25,1,.72)
   weaponAura(x,y-4,p.kind===15?36:25)
   if(p.kind===15){
     if(f.kitePuffs.some(cloud=>cloud.key===key))continue
     kiteTrail(s,f.n,key)
     place(x,y-5,dir+pi/2,1,1,1,()=>press('festival',0,52))
   }else{
     const dots=[]
     for(let j=8;j>=0;j--){
       const prev=s.frames[f.n-j]?.shots.find(a=>a.key===key)
       if(prev)dots.push({x:prev.x,y:prev.y-4})
     }
     ribbon(dots,2.19,p.sacred?2:0)
     place(x+cos(dir)*13,y-4+sin(dir)*13,dir,1.08,1.06,1,charmPrint)
   }
 }
 for(const puff of f.charmPuffs||[]){
   place(puff.x,puff.y-4,0,.76,.76,1,()=>kiteSteam(s,{...puff,x:0,y:0},false))
 }
 for(const puff of f.kitePuffs||[]){
   kiteSteam(s,puff)
 }
 for(const pair of f.pairs){
   for(const side of [-1,1]){
     const b=cupPose(pair,side),z=cupPose({...pair,age:max(.001,pair.age-.093)},side)
     footing(b.x,b.y+4,28,side+2,.76)
     weaponAura(b.x,b.y-b.height,23)
     const dx=b.x-z.x,dy=b.y-b.height-z.y+z.height
     swipe(z.x,z.y-z.height,Math.atan2(dy,dx),Math.hypot(dx,dy),1.52,side>0?2:1,.96,1)
     place(b.x,b.y-b.height,b.angle,1,b.face,1,()=>press('flight',2,37))
   }
 }
}
function pencil(len,seed=0){
 const L=len<16?max(1,Math.round(len)):len>240?len:Math.round(len/8)*8
 const mark=useChalk('l'+L+'/'+seed,()=>chalkPrint(L,t=>[t*L,0,1,0],Math.round(2*L)+7*(2+seed)))
 c.save()
 c.scale(len/L,1)
 layChalk(mark)
 c.restore()
}
function stroke(x,y,dx,dy,alpha=1){
 const L=Math.hypot(dx,dy)
 if(L>.1)place(x,y,Math.atan2(dy,dx),1,1,alpha,()=>pencil(L))
}
function arrow(x,y,a,k=9){
 for(const v of [-.56,.56])stroke(x,y,-k*cos(a+v),-k*sin(a+v))
}
function circle(x,y,r,u,bold=1,id=1){
 if(!(r>0))return
 // One closed lap. Both edges of a moving wave share the same wrist motion.
 const variant=(id-1)%5,phase=(31+variant*71)*2.399963
 const seed=31+Math.round(r*5)+variant*71
 const start=-1.28+.18*sin(phase)
 const mark=useChalk('hand/'+seed+'/'+r,()=>{
   const drift=min(.75,r*.012)
   return chalkPrint(tau*r,t=>{
     const a=start+tau*t,co=cos(a),si=sin(a)
     const b=2*a+phase,d=3*a-.55*phase,f=5*a+phase
     const h=r+drift*(.54*sin(b)+.32*cos(d)+.14*sin(f))
     const slope=drift*(1.08*cos(b)-.96*sin(d)+.7*cos(f))
     const nib=(1+.06*cos(3*a+phase)+.03*sin(7*a-.61*phase))/Math.hypot(slope,h)
     return [h*co,h*si,(co*slope-si*h)*nib,(si*slope+co*h)*nib]
   },seed,redDust,true,r>95?3:4)
 })
 c.save()
 c.translate(x,y)
 c.globalAlpha*=bold
 // Reveal pressure across the existing contour without extending either end.
 const sweep=.06+.94*curve(sat(u/.24))
 if(sweep<1){
   c.save();c.globalAlpha*=.64;layChalk(mark);c.restore()
   c.beginPath();c.moveTo(0,0)
   c.arc(0,0,r+6,start,start+tau*sweep)
   c.closePath();c.clip()
   c.globalAlpha*=.84
 }else c.globalAlpha*=.94+.06*amp(u,.66,1)
 layChalk(mark)
 c.restore()
}
function trainRow(a,t){
 const {x,y,halfW:w,halfH:h}=contact(a)
 if(a.delay<=0){caneTrain(c,x,y,w,h);return}
 for(const side of [-1,1])stroke(0,y+side*h,W,0)
 for(let x=(t*94)%121;x<W;x+=121)arrow(x,y,0,11)
}

// Paper bursts and fragments use the same tile clock as impact().
const firePrint=cutPaper(912,-50,-50,100,100,[
 ['M-37 -11L-40 -38L-18 -31L-10 -40L1 -34L14 -43L28 -29L39 -34L36 -13L44 0L34 13L39 38L19 33L8 41L-7 36L-21 41L-27 32L-40 37L-35 14L-43 3Z','#b23d29',1.4],
 ['M-30 -6Q-42 -27 -21 -26Q-17 -42 -1 -32Q14 -43 22 -25Q40 -27 32 -9Q47 4 29 13Q35 31 12 28Q-1 43 -12 29Q-32 36 -29 15Q-46 8 -30 -6Z','#e97834',1.2],
 ['M-23 -3L-31 -25L-9 -18L3 -34L11 -15L30 -21L20 -4L32 8L14 11L20 29L1 19L-15 30L-14 12L-34 15Z','#ffbd51',1],
 ['M-5 -8L1 -26L6 -10L21 -17L13 -3L26 4L9 7L11 21L-1 11L-14 21L-9 5L-25 0L-11 -4L-17 -17Z','#fff4ce',.6]
])
function liftBurst(a,t){
 const {phase,cell}=liftBeat(a),x=a.x,w=a.radius
 const warn=a.delay>0
 // A seam of warm light on the actual elevator, fading as the first tile goes off.
 const glow=amp(-a.delay,-1.75,-.2)*(1-amp(phase,0,1.6))
 if(glow>0)place(x,top-3,0,1,1,glow,()=>{
   pool(starPool,0,-35,54,75)
   c.fillStyle='#ffeaaa';c.fillRect(-1.6,-72,3.2,72);c.fillRect(-31,-2,62,2)
   c.fillStyle='#ffd075';c.fillRect(-2,-89,4,6)
 })
 // Consume the warning from the doorway down, never extending it behind the blast.
 const first=warn?0:cell+1
 if(first<liftCells){
   const start=top+first*liftPitch
   for(const side of [-1,1])stroke(x+side*w,start,0,H-start)
   for(let i=first;i<liftCells;i++){
     const y=liftY(i)
     if(i>first)for(const sign of [-1,1])stroke(x+sign*w,y-liftPitch/2,-sign*9,0)
     arrow(x,y+(quiet?0:sin(t*6-i)*3),pi/2,12)
   }
 }
 if(warn)return
 for(let i=max(0,cell-2);i<=cell;i++){
   const age=phase-i,y=liftY(i)
   const k=quiet?1:.96+.09*sin(pi*sat(age))
   if(i===cell){
     pool(starPool,x,y,w*1.9,75)
     place(x,y,0,w/40*k,liftPitch/80*k,1,firePrint)
   }else if(!quiet){
     const fade=1-amp(age,1,2.65)
     place(x,y,0,w/40,liftPitch/80,fade*.56,()=>{
       for(let j=0;j<5;j++){
         const dir=j*2.4+i
         const spread=8+age*8
         oval(cos(dir)*spread,sin(dir)*spread-(age-1)*12,15,12,'#ffedce')
       }
     })
   }
   if(quiet)continue
   for(let j=0;j<13;j++){
     const dir=j*tau/13+i*1.83,r=29+(13+j%4*6)*curve(age/2)
     const dx=cos(dir)*r,dy=sin(dir)*r+age*age*3
     place(x+dx,y+dy,dir,1,1,1-amp(age,.6,2.5),()=>{
       if(age<1)stroke(-5,0,9+j%3*4,0,.9)
       c.rotate(j+age*2)
       path('M-3 -4L4 -3L2 3L-3 2Z',['#bc3f25','#ffbb4e','#fff3d5'][j%3])
     })
   }
 }
}
function stampArt(x,y,r,t,fruit){
 const u=t<0?amp(t,-.62,0):1
 if(t<0)oval(x,y,6+6*u,2+u,'#70433044')
 if(t>=0){
   const age=sat(t/.18)
   for(let j=0;j<8;j++){
     const a=j*tau/8+.23,R=r*(.72+.27*age)
     stroke(x+cos(a)*R,y+sin(a)*R,-cos(a)*r*.21,-sin(a)*r*.21,.95)
   }
 }
 const k=(.74+.22*u)*Math.min(1.45,r/38)
 place(x,y-6-(1-u)*52,t<0?sin(t*7)*.088:0,k,k,1,()=>{
   if(fruit){
    path('M0 -8Q-14 -12 -14 0Q-14 15 0 15Q14 14 14 0Q13 -12 0 -8','#9f4324')
    path('M0 -9Q-14 -12 -14 0Q-12 10 -1 10Q12 9 13 -2Q11 -11 0 -9','#da6d37')
    path('M0 -6Q-10 -9 -11 -18Q-1 -17 0 -6M0 -6Q1 -18 13 -18Q10 -8 0 -6','#526039')
    oval(-6,-3,2.5,1.8,'#f3bf7c')
   }else{
    path('M-16 4L-15 -9L-6 -10L-6 -17Q-10 -28 0 -30Q11 -28 6 -17L6 -10L16 -9L15 4Z','#873922')
    path('M-15 0V-9H-6L-4 -19Q-8 -27 0 -28Q9 -25 5 -18L6 -9H15V0Z','#c05333')
    path('M-15 -2H15V0H-15ZM-5 -16H5V-13H-5Z','#f3c485')
   }
 })
}
function strike(a,t){
 const {x,y,delay,radius:r}=a,u=sat(1-delay/(a.initial||1.5)),live=delay<=0
 if(a.type==='row')return trainRow(a,t)
 if(a.type==='lift')return liftBurst(a,t)
 if(a.type==='wave'){
   if(live)surf(c,contact(a).x,r,y?-1:1,false)
   else{
     const edge=y?1058:22,dir=y?-1:1
     stroke(edge,130,0,367)
     for(let j=155;j<498;j+=64)arrow(edge+dir*(7+(t*38)%37),j,y?pi:0,11)
     stroke(0,497,1080,0,.82)
   }
   return
 }
 if(a.type==='halo'){
   for(let s of [-1,1])circle(x,y,r+24*s,quiet?1:u,1,a.ownerId)
   for(let j=0;j<20;j++){
     const theta=j*tau/20,rad=r+(live?0:sin(t*6)*6)
     if(live){
       place(x+cos(theta)*r,y+sin(theta)*r,theta,1,1,1,()=>{
         swipe(-20,0,0,40,3,2)
         stroke(15,-5,-32,0);stroke(12,5,-26,0)
       })
     }else if(j%2===0){
       const s=j%4===0?1:-1
       arrow(x+cos(theta)*rad,y+sin(theta)*rad,theta+(s===1?0:pi),7)
     }
   }
   return
 }
 if(!live)circle(x,y,r,quiet?1:u,1,a.ownerId)
 if(a.type==='spring'){
   spring(c,a,t,quiet)
 }else{
   if(live)circle(x,y,r,1,.75,a.ownerId)
   stampArt(x,y,r,-delay,a.type==='fruit')
 }
}
function trace(m,t,actor){
 if(m.prepare){
   const dx=m.end.x-m.x,dy=m.end.y-m.y,L=Math.hypot(dx,dy)
   if(L>15)place(m.x,m.y,Math.atan2(dy,dx),1,1,1,()=>{
     const w=m.r+10
     for(let s of [-1,1])stroke(0,w*s,L,0,.83)
     stroke(15,0,L-15,0)
     arrow(L,0,0,11)
     if(L>56)arrow(20+(t*63)%(L-22),0,0,8)
   })
 }
 if(m.near&&Math.hypot(m.x-actor.x,m.y-actor.y)>m.r+10){
  const angle=Math.atan2(actor.y-m.y,actor.x-m.x)
  for(let j=-1;j<=1;j++){
    const a=angle+j*.48,l=j===0?9:5
    stroke(m.x+cos(a)*(m.r+3),m.y+sin(a)*(m.r+3),cos(a)*l,sin(a)*l)
  }
 }
}

export function beginPaint(ctx,sheet,charms,night,reduced=false){
 quiet=reduced
 c=ctx; art={sheet,charms};light.night=night
}
export function tell(a,t){strike(a,t)}
export function warnEnemy(m,t,actor,dashes){
 const prepare=dashes&&m.cool>4
 const reach=m.speed*(m.kind===4?(m.elite?5:4):3.4)*.64
 const end={x:m.x+cos(m.angle)*reach,y:m.y+sin(m.angle)*reach}
 trace({...m,prepare,end,near:!prepare&&Math.hypot(actor.x-m.x,actor.y-m.y)<m.r+38},t,actor)
}
export function paintGear(states,front){
 for(const s of states.values()){
   const f=s.frames[s.n]
   if(!f)continue
   c.save()
   if(!front)ground(s,f,true)
   else{
     air(s,f,f.n)
     if(s.id===19)for(const p of f.herons)drawHeron(s,f,p)
     if(s.id===16)drawBell(s,f)
   }
   c.restore()
 }
}
export function weaponBadge(id){
 const cv=canvas(320,320),prev=c
 c=cv.getContext('2d')
 if(id===16)bellPuppet({x:185,y:26,k:3.23,angle:.21,tongue:.18,paper:.32,alpha:1},false)
 else if(id===5)c.drawImage(glazePattern(false),0,0,320,320)
 else place(136,165,0,4.3,4.3,1,()=>heronPuppet(heronPose(0,0,1,1.42,0,0,0,0),false))
 c=prev
 return cv.toDataURL()
}
function jadeSalt(data){
 const linear=Array.from({length:256},(_,n)=>{
   const v=n/255
   return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
 })
 const srgb=v=>255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)
 const luminance=(r,g,b)=>.2126*r+.7152*g+.0722*b
 const jade=[0x76,0xe3,0xac].map(v=>linear[v]),mid=luminance(...jade)
 for(let j=0;j<data.length;j+=4){
   if(!data[j+3])continue
   const y=luminance(linear[data[j]],linear[data[j+1]],linear[data[j+2]])
   const k=Math.min(y/mid,(1-y)/(1-mid))
   for(let ch=0;ch<3;ch++){
     const tint=y+k*(jade[ch]-mid)
     data[j+ch]=srgb(.9*tint+.1*linear[data[j+ch]])
   }
 }
}
