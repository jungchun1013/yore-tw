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
    if(!bloom){c.restore();return}
    for(let j=0;j<7;j++){
      const x=j*8-23,y=-6-14*hash(j,7)
      if(j%2){
        ink(c,'M'+x+' '+y+'q-9 -1 -8 -7q9 1 8 7','#c1bf63')
        continue
      }
      for(let v=0;v<5;v++)dot(c,x+3*Math.cos(v*tau/5),y+3*Math.sin(v*tau/5),3,3,v%2?'#d95337':'#ee7751')
      dot(c,x,y,2,2,'#ffce67')
    }
    c.restore()
  }
  // Keep the lawn open. The koi channel runs along the plinth between the planted banks.
  paperFill(c,0,0,1080,610,'#c6c78e')
  paperFill(c,0,0,1080,165,'#f3dfba')
  layer('M0 61L128 24L398 106L697 65L865 31L1080 94V167H0Z','#c5c198')
  layer('M0 102L284 52L552 124L811 79L1080 108V169H0Z','#a5ad83')
  for(let i=0;i<12;i++)bush(i*99,159,1.45+hash(i,7)*.56)
  print('banyan',51,182,197)
  print('banyan',998,184,165)
  for(const [x,k] of [[238,.58],[820,-.67]]){
    c.save();c.translate(x,173);c.scale(k,Math.abs(k));chikanPine(c,0,0);c.restore()
  }
  layer('M350 144H730V190H350Z','#a99275')
  print('haishen',540,183,163)
  // One continuous channel below the steles, bending around both garden edges.
  const bank='M-8 394C45 358 29 318 118 296S181 252 145 235Q105 212 226 194C311 184 368 212 539 212S780 183 855 195C976 214 972 226 927 248S886 289 962 307S1030 351 1088 405'
  const channel=new Path2D(bank+'V165H763L740 174H339L313 165H-8Z')
  cut(channel,'#667f79')
  c.save()
  c.clip(channel)
  ink(c,'M-5 188Q96 174 227 184T480 190T756 186T1086 188V412H-5Z','#9db5a642')
  for(let i=0;i<82;i++){
    const x=hash(i,10)*1080,y=178+hash(i,21)*(x<165||x>910?139:28)
    dot(c,x,y,4+hash(i,9)*10,1,'#e9deb477')
  }
  for(const [x,y,k] of [[57,289,1],[152,200,-.87],[405,191,1],[542,199,-.78],[678,190,-.85],[903,202,1],[1009,286,-1]]){
    c.save();c.translate(x,y);c.scale(k,.86)
    ink(c,'M-10 -3L-4 -1Q6 -7 10 0Q6 4 -4 1L-10 3L-7 0Z','#efe1bf')
    dot(c,4,-.5,3,2.4,'#bd613d');c.restore()
  }
  c.restore()
  const edge=new Path2D(bank)
  c.save()
  c.lineJoin='round'
  for(const [width,color] of [[10,'#897355'],[7,'#bda078']] as const){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(edge)
  }
  c.restore()
  for(const [x,y,k] of [[91,302,.8],[122,294,1],[236,192,1],[261,191,.55],[824,193,.9],[952,218,.7],[978,311,1],[999,319,.6]]){
    c.save();c.translate(x,y);c.scale(k,k)
    layer('M-13 3L-6 -7L7 -8L14 2L8 5Z','#8b8168')
    ink(c,'M-13 3L-6 -7L7 -8L3 0Z','#d1bc96')
    c.restore()
  }
  for(let i=0;i<9;i++){
    c.save();c.translate(turtleX(i),176);c.scale(.76,.65)
    cut(shape(0,2,20,5),'#6c624f')
    layer('M-13 -6V-46Q-13 -52 -6 -52Q0 -57 6 -52Q13 -52 13 -46V-6Z','#98846d')
    layer('M-12 -9V-46Q-10 -51 -4 -51Q0 -55 6 -51Q12 -51 12 -46V-9Z','#d2c4ad')
    ink(c,'M-8 -42H8V-15H-8Z','#b3a58e')
    ink(c,'M-7 -41H8V-15H-7Z','#e1d3be')
    for(const s of [-1,1])dot(c,5*s,-46,3,2,'#ae9c84')
    layer('M-18 0Q-17 -14 0 -14Q17 -14 18 0Z','#96856c')
    for(const s of [-1,1])cut(shape(13*s,0,5,3),'#b19e7e')
    cut(shape(0,-3,8,7),'#c8b393')
    for(const s of [-1,1])dot(c,4*s,-4,1.2,1.4,'#534635')
    c.restore()
  }
  layer('M-5 163H311L333 175Q218 163 124 186T-5 210ZM754 163H1085V207Q1018 200 955 182T742 175Z','#8e985e')
  layer('M-6 222Q151 219 127 253Q118 271 71 279Q15 292 -6 322ZM1084 222Q973 215 954 252Q947 274 1019 290L1084 325Z','#949e5f')
  for(const [x,y,k] of [[12,188,1.2],[89,179,.85],[294,175,.8],[776,174,.91],[1017,184,1],[1071,191,1.2],[8,262,1.3],[84,255,.84],[995,260,.8],[1056,272,1.29],[8,405,1],[1066,406,.91]])bush(x,y,k,true)
  for(let i=0;i<75;i++){
    const y=234+hash(i,61)*369,margin=y<370?190:55
    const x=margin+hash(i,14)*(1080-2*margin)
    c.save();c.translate(x,y);c.scale(.55+hash(i,27)*.63,.7)
    ink(c,'M-5 -4L-1 -1L4 -6L1 0H-2Z',i%3?'#93995766':'#fff1b977')
    c.restore()
  }
  for(const [x,y,k] of [[11,609,1.4],[73,624,1.2],[1000,631,1.36],[1062,614,1.6]])bush(x,y,k,true)
}

// Cache the same fibrous stock as the garden for every animated jet.
let jet:HTMLCanvasElement|undefined
function paperJet(){
  if(jet)return jet
  jet=document.createElement('canvas');jet.width=200;jet.height=260
  const g=jet.getContext('2d')!
  g.scale(2,2);g.translate(50,99)
  const cut=paperLayer(g)
  const piece=(d:string,col:string)=>cut(new Path2D(d),col)
  piece('M-30 10Q-13 -19 -38 -55Q-23 -55 -13 -41Q-19 -75 2 -91Q16 -70 12 -34Q21 -54 37 -50Q20 -26 29 9Q0 24 -30 10Z','#506975')
  piece('M-25 10Q-14 -15 -29 -49Q-14 -43 -10 -27Q-14 -73 1 -83Q8 -52 5 -21Q16 -42 29 -45Q15 -16 23 11Z','#819fa0')
  piece('M-15 11Q-7 -12 -5 -52Q0 -43 2 -6L14 -29L10 12Z','#bac9bc')
  piece('M-38 -55Q-27 -61 -19 -48L-28 -51L-30 -44ZM-9 -75Q-7 -89 2 -91Q10 -87 11 -74L2 -80L-3 -74ZM23 -46Q30 -56 38 -51L30 -41L30 -46Z','#f4edd5')
  piece('M-29 5Q-18 0 -14 9Q-5 3 1 11Q7 4 13 9Q20 0 30 5Q28 18 0 19Q-24 18 -29 5Z','#eee7cd')
  return jet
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
        const tx=x+(a.x-x)*u,ty=176+(a.y-176)*u-185*u*(1-u)
        dot(c,tx,ty,7-i*.75,6-i*.75,'#566d72')
        dot(c,tx-1,ty-2,4-i*.5,3-i*.4,'#fff8dc')
      }
    }
    dot(c,x,176,5,3,'#c83824');dot(c,x,175,2,1,'#fff1bc')
    c.translate(a.x,a.y)
    c.scale(1,.4+t*.65)
    ink(c,'M-10 2L-8 -33L0 -46L8 -33L10 2L0 5Z','#b0331f')
    ink(c,'M-8 0L-7 -32L0 -43V2Z','#e05c36')
    ink(c,'M-2 -30H2L1 -15H-1ZM-2 -11H2V-7H-2Z','#fff3cd')
  }else{
    c.translate(a.x,a.y)
    const k=springRadius(a)/a.radius
    c.scale(k,k)
    dot(c,0,0,41,41,'#53666b')
    dot(c,0,0,38,38,'#a4b5aa')
    dot(c,0,-2,33,30,'#748e92')
    c.drawImage(paperJet(),-50,-99+(quiet?0:Math.sin(now*14)*3),100,130)
    for(let i=0;i<5;i++){
      const u=quiet?.4:(now*1.9+i*.26)%1
      dot(c,(i%2?1:-1)*(18+u*24),-42-i%3*13-23*Math.sin(Math.PI*u)+u*35,3,4.5,'#f6efd9')
    }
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
