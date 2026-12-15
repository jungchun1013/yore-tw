import {paperFill,hash,type C} from '../render/kit'
import {paperLayer} from '../theatre/fences'
import {chikanPine} from '../theatre/scenery'
import {turtleX,springRadius,type Strike} from './outings'
import {clamp} from './rules'

const tau=2*Math.PI
const shape=(x:number,y:number,w:number,h:number)=>{
  const s=new Path2D()
  s.ellipse(x,y,w,h,0,0,tau)
  return s
}
function ink(c:C,path:string,color:string){
  c.fillStyle=color;c.fill(new Path2D(path))
}
function dot(c:C,x:number,y:number,w:number,h:number,color:string){
  c.fillStyle=color;c.fill(shape(x,y,w,h))
}

// Front elevation in the same paper theatre as the shopping street. The two
// garden wings frame the combat floor and leave the middle open for touch.
export function court(c:C,images:Map<string,HTMLImageElement>){
  const cut=paperLayer(c)
  const layer=(path:string,color:string)=>cut(new Path2D(path),color)
  function print(key:string,x:number,y:number,h:number){
    const im=images.get(key)!,w=h*im.width/im.height
    c.drawImage(im,x-w/2,y-h,w,h)
  }
  function bush(x:number,y:number,k:number,bloom=false){
    c.save();c.translate(x,y);c.scale(k,k)
    layer('M-36 3Q-48 -17 -31 -22Q-26 -39 -10 -32Q1 -50 21 -31Q39 -31 34 -15Q49 -10 38 2Z','#68733f')
    layer('M-33 -4Q-41 -16 -23 -21Q-18 -30 -7 -25Q-1 -42 16 -27Q31 -27 28 -15Q42 -9 32 -4Z','#99a14d')
    for(let j=0;j<7;j++){
      const x=j*8-23,y=-6-14*hash(j,7)
      if(!bloom||j%2){
        ink(c,'M'+x+' '+y+'q-9 -1 -8 -7q9 1 8 7','#c1bf63')
        continue
      }
      for(let v=0;v<5;v++)dot(c,x+3*Math.cos(v*tau/5),y+3*Math.sin(v*tau/5),3,3,v%2?'#d95337':'#ee7751')
      dot(c,x,y,2,2,'#ffce67')
    }
    c.restore()
  }
  paperFill(c,0,0,1080,610,'#e6c9a6')
  // Herringbone bricks retain a quiet, warm centre.
  c.save();c.globalAlpha=.16
  for(let j=0;j<21;j++)for(let i=-1;i<24;i++){
    c.fillStyle=hash(i+9,j)>.48?'#b17a5b':'#d69c6b'
    c.fillRect(i*50+(j%2)*25,173+j*22,49,21)
  }
  c.restore()
  paperFill(c,0,0,1080,134,'#efc292')
  layer('M0 43L213 12L504 73L810 18L1080 61V135H0Z','#b5b184')
  layer('M0 90L262 28L520 97L908 29L1080 56V152H0Z','#8d996c')
  for(let i=0;i<14;i++)bush(i*84,112,1.6+hash(i,33))
  layer('M0 97H1080V154H0Z','#b46646')
  layer('M0 94H1080V103H0Z','#84492f')
  for(let x=0;x<1080;x+=28)for(let j=0;j<6;j++){
    const l=x+j%2*14
    c.fillStyle=hash(x,j)>.45?'#ce805a':'#bf7352'
    c.fillRect(l,103+8*j,27,7)
  }
  for(const [x,k] of [[402,1],[675,.93]]){
    print('chikan',x,147,143*k)
  }
  for(const [x,k] of [[221,.64],[797,-.72]]){
    c.save();c.translate(x,145);c.scale(k,Math.abs(k));chikanPine(c,0,0);c.restore()
  }
  print('banyan',45,145,176);print('banyan',1050,143,166)
  for(const x of [275,805]){
    for(let j=0;j<8;j++){
      const w=28+j*1.2,y=102+j*7
      layer('M'+(x-w)+' '+y+'h'+(2*w)+'v7h-'+(2*w)+'Z','#d68e64')
      c.fillStyle='#f1be8e';c.fillRect(x-w,y,w*2,2)
    }
  }
  // Separate ochre bank, jade pool, sunlit ripples and cut-paper koi.
  layer('M-6 147H1086V224Q997 247 882 190Q818 168 736 199Q610 216 375 203Q288 177 220 187Q104 227 -6 224Z','#b69975')
  layer('M-5 130H1086V200Q967 228 859 169Q792 151 728 187Q550 211 357 187Q272 153 185 182Q100 221 -5 199Z','#527d76')
  layer('M-4 149Q156 133 235 155T410 153L736 146Q816 135 901 159L1090 141V197Q967 226 859 165Q792 147 728 183Q550 207 357 183Q272 149 185 178Q100 217 -4 195Z','#7faea0')
  for(let i=0;i<48;i++){
    const x=hash(i,6)*1070,y=158+hash(i,12)*22
    dot(c,x,y,4+hash(i,77)*13,.9,'#fff2b584')
  }
  for(const [x,y,s] of [[157,176,1],[430,172,-1],[611,182,1],[705,166,-1],[939,175,-1]]){
    c.save();c.translate(x,y);c.scale(s,1)
    ink(c,'M-11 -4L-4 -1Q7 -8 12 0Q9 5 -4 1L-11 4L-9 0Z','#fff3d1')
    dot(c,6,-.8,4,2.7,'#df6236');dot(c,-1,1,2,1.4,'#dd6834');c.restore()
  }
  for(let i=0;i<9;i++){
    c.save();c.translate(turtleX(i),149)
    dot(c,0,4,22,6,'#325d5944')
    layer('M-12 -5V-41L-14 -44Q-12 -53 -6 -51Q0 -60 6 -51Q13 -53 14 -44L12 -41V-5Z','#806b55')
    layer('M-11 -11V-41L-13 -44Q-11 -51 -6 -49Q0 -57 6 -49Q11 -50 12 -44L10 -41V-11Z','#c0ac85')
    ink(c,'M-7 -42H7V-17H-7Z','#928269')
    ink(c,'M-6 -41H6V-18H-6Z','#d5c4a1')
    for(let j=0;j<5;j++)dot(c,0,-38+j*4,1.3,1.5,'#77624c')
    dot(c,0,-47,2.8,2.8,'#f0dcab')
    layer('M-20 -1Q-18 -19 -1 -18Q18 -19 20 -1L14 2H-13Z','#6a6751')
    layer('M-18 -4Q-12 -15 0 -15Q14 -14 18 -4Z','#98926d')
    for(const sign of [-1,1])cut(shape(14*sign,1,5,3.4),'#b0a07e')
    cut(shape(0,-3,9,8),'#d3bd96')
    for(const sign of [-1,1])dot(c,4*sign,-4,1.3,1.6,'#443727')
    dot(c,0,.5,3.6,1.1,'#624a38')
    c.restore()
  }
  for(const sign of [1,-1]){
    c.save()
    if(sign<0){c.translate(1080,0);c.scale(-1,1)}
    layer('M-10 134H139Q197 159 152 163Q74 182 -10 165Z','#748348')
    for(let i=0;i<5;i++)bush(i*47,143+(i%2)*12,1.1-i*.06,!!(i%2))
    print('stoneLantern',205,160,56)
    for(const [x,y,k] of [[25,212,1],[84,203,.68],[249,171,.5],[316,189,.6],[353,192,.36]]){
      c.save();c.translate(x,y);c.scale(k,k)
      layer('M-25 1L-21 -15L-5 -27L13 -25L27 -4L20 3Z','#93826b')
      layer('M-21 -15L-5 -27L12 -25L7 -13L-14 -9Z','#cbbb96')
      c.restore()
    }
    layer('M-8 215Q188 183 217 238Q220 269 161 279Q71 285 59 371Q41 407 -6 414Z','#c7a37a')
    layer('M-6 209Q188 177 211 232Q219 263 159 272Q66 280 52 366Q39 403 -8 407Z','#98a05c')
    layer('M-2 249Q170 201 170 245Q98 277 63 311L-3 334Z','#669082')
    for(let j=0;j<8;j++)dot(c,19+j*16,250+Math.cos(j)*9,8,1.3,'#f4e4ad99')
    for(const [x,y,k] of [[26,240,1],[91,232,.68],[142,234,.74],[20,379,1.3],[55,332,.74]])bush(x,y,k,true)
    layer('M-5 533Q35 491 93 530Q108 577 215 578Q242 584 259 616H-4Z','#979f54')
    for(let i=0;i<5;i++)bush(i*47,570+Math.sin(i*.7)*27+i*10,1+hash(i,40)*.6,i%2===0)
    c.restore()
  }
}

export function spring(c:C,a:Strike,now:number,quiet:boolean){
  const t=clamp(1-a.delay/1.55,0,1)
  if(!t)return
  c.save()
  const x=turtleX(a.turtle??4)
  if(a.delay>0){
    // Carry the water from a single stone mouth to the warning on the paving.
    for(let i=0;i<6;i++){
      const u=quiet?0:clamp(t*1.35-.04*i,0,1)
      if(u>0&&u<1){
        const tx=x+(a.x-x)*u,ty=151+(a.y-151)*u-185*u*(1-u)
        dot(c,tx,ty,7-i*.75,6-i*.75,'#29747b')
        dot(c,tx-1,ty-2,4-i*.5,3-i*.4,'#fff8dc')
      }
    }
    dot(c,x,151,6,4,'#c83824');dot(c,x,150,3,2,'#fff1bc')
    c.translate(a.x,a.y)
    dot(c,0,0,a.radius,a.radius,'#bb331b1f')
    c.strokeStyle='#bc3a23';c.lineWidth=2;c.setLineDash([8,5]);c.stroke(shape(0,0,a.radius,a.radius))
    c.setLineDash([]);c.lineWidth=3;c.stroke(shape(0,0,a.radius*(1-.86*t),a.radius*(1-.86*t)))
    c.scale(1,.4+t*.65)
    ink(c,'M-10 2L-8 -33L0 -46L8 -33L10 2L0 5Z','#b0331f')
    ink(c,'M-8 0L-7 -32L0 -43V2Z','#e05c36')
    ink(c,'M-2 -30H2L1 -15H-1ZM-2 -11H2V-7H-2Z','#fff3cd')
  }else{
    c.translate(a.x,a.y)
    const k=springRadius(a)/a.radius
    c.scale(k,k)
    dot(c,0,0,41,41,'#276572d4')
    dot(c,0,0,38,38,'#8bcfc1')
    dot(c,0,-2,34,30,'#3d949c')
    c.save()
    c.scale(1,quiet?1:1+Math.sin(now*17)*.075)
    c.shadowColor='#2c443e60';c.shadowOffsetY=3;c.shadowBlur=3
    ink(c,'M-30 12Q-13 -12 -22 -49L-39 -77L-24 -73L-8 -58L-7 -101L1 -112L11 -87L9 -51L24 -73L38 -76Q10 -33 31 12L14 23L-7 26Z','#236976')
    ink(c,'M-24 10Q-7 -21 -22 -65L-7 -47L1 -101L6 -43L30 -68Q9 -37 23 8L7 15Z','#58b7ba')
    ink(c,'M-9 13L-3 -58L4 -10L13 -36L9 11L4 18Z','#c6ebd8')
    ink(c,'M-40 -77L-33 -83L-15 -76L-12 -64L-27 -72ZM-9 -95L-7 -107L1 -115L11 -101L9 -86L0 -102ZM15 -67L27 -83L38 -81L43 -71L30 -76Z','#fff7da')
    c.restore()
    for(let i=0;i<11;i++){
      const u=quiet?.45:(now*2.6+i*.27)%1
      dot(c,(i%2?1:-1)*(14+u*28),-60-i%4*8-28*Math.sin(tau*u)+u*42,3,5,'#e6fff6')
    }
    for(let i=0;i<8;i++)dot(c,(i-3.5)*8,21-Math.abs(i-3.5)*3,6,4+i%3,'#fffae4')
  }
  c.restore()
}

const carriages=new Map<boolean,HTMLCanvasElement>()
export function caneTrain(c:C,x:number,y:number,w:number,h:number,horizontal:boolean){
  let train=carriages.get(horizontal)
  if(!train){
    train=document.createElement('canvas');train.width=288;train.height=240
    const g=train.getContext('2d')!
    g.scale(3,3);g.translate(48,40)
    const cut=paperLayer(g)
    const layer=(d:string,k:string)=>cut(new Path2D(d),k)
    const iron='#363b44',sun='#eba541',red='#b43826',vanilla='#fff0bd'
    for(const i of [-30,-16,16,30]){
      cut(shape(i,22,7,7),iron);dot(g,i,22,3,3,'#a69373')
    }
    layer('M-42 9H42V21H-42Z',iron)
    if(horizontal){
      layer('M1 11V-21H27V-9H40V10Z',sun)
      layer('M0 -20H28V-25H-2Z',iron)
      ink(g,'M6 -16H18V-4H6ZM30 -9V-17H36V-9Z',iron)
      layer('M-43 -8H-1V14H-43Z',red)
    }else{
      layer('M-29 -19H29V16H-29Z',sun)
    }
    g.save()
    if(horizontal)g.translate(-22,17)
    for(let j=0;j<(horizontal?7:4);j++){
      const width=horizontal?40:66
      g.save();g.translate((j%3-1)*2,-29+j*3);g.rotate((j%3-1)*.056)
      g.fillStyle=['#879049','#a89d58','#d4b976'][j%3];g.fillRect(-width/2,0,width,3.3)
      for(let i=0;i<4;i++){g.fillStyle='#70623d';g.fillRect(7-width*.5+i*12,0,1.3,3)}
      g.restore()
    }
    for(const sign of [-1,1]){g.fillStyle='#704632';g.fillRect(sign*(horizontal?13:20)-1,-30,3,horizontal?25:15)}
    g.restore()
    if(!horizontal){
      layer('M-32 -12L-29 -21H29L32 -12Z','#334947')
      layer('M-25 -11H25V9H-25Z','#ce672e')
      ink(g,'M-21 -8H-4V2H-21ZM4 -8H21V2H4Z','#25474c')
      layer('M-34 4H34V19H-34Z',sun)
      ink(g,'M-34 5L0 13L34 5V9L0 17L-34 9Z',vanilla)
      cut(shape(0,1,6,6),iron);dot(g,0,1,4,4,vanilla)
    }else dot(g,37,-4,4,4,vanilla)
    layer('M-41 16H42V22H-41Z',red)
    for(const sign of [-1,1])cut(shape(sign*24,20,4.3,4.3),iron)
    carriages.set(horizontal,train)
  }
  c.drawImage(train,x-w*48/42,y-h*40/29,2*w*48/42,2*h*40/29)
}
