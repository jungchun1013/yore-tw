// All pins and cutting paths are measured at 300 units of printed height.
// The canvases are created once per drawing and reused in the street and pose book.
import type {Pose} from './puppet'
import type {Resident} from './maps'
type C=CanvasRenderingContext2D
type Part={sheet:HTMLCanvasElement,x:number,y:number}
type Sample=[number,number,number,number]
type Pin=[string,number,number]
const tau=Math.PI*2
function paper(w:number,x:number,y:number):Part{
  const sheet=document.createElement('canvas')
  sheet.width=Math.ceil(w*1.5);sheet.height=450
  return {sheet,x,y}
}
function draw(c:C,p:Part,angle=0,dx=0,dy=0){
  c.save();c.translate(p.x+dx,p.y+dy);c.rotate(angle)
  c.drawImage(p.sheet,-p.x,-p.y,p.sheet.width/1.5,300)
  c.restore()
}
function press(im:HTMLImageElement){
  const w=300*im.naturalWidth/im.naturalHeight
  const body=paper(w,w/2,284)
  body.sheet.getContext('2d',{willReadFrequently:true})!.drawImage(im,0,0,body.sheet.width,450)
  function split(from:Part,[path,x,y]:Pin,overlap=7){
    const p=paper(w,x,y),shape=new Path2D(path)
    const front=p.sheet.getContext('2d',{willReadFrequently:true})!,back=from.sheet.getContext('2d',{willReadFrequently:true})!
    front.save();front.scale(1.5,1.5);front.clip(shape);front.drawImage(from.sheet,0,0,w,300);front.restore()
    back.save();back.scale(1.5,1.5);back.globalCompositeOperation='destination-out'
    back.fill(shape);back.restore()
    // Grow only adjoining material into the hidden side of a cut. Never
    // leave a duplicate tool or an outline outside the original silhouette.
    const W=p.sheet.width,H=p.sheet.height
    const ink=front.getImageData(0,0,W,H).data,under=back.getImageData(0,0,W,H)
    const d=under.data,old=d.slice()
    for(let j=0;j<d.length;j+=4){
      if(!ink[j+3])continue
      const col=(j/4)%W
      for(let k=1;k<=overlap*1.5;k++){
        const stride=k*4
        const n=old[j+stride*W+3]>242?j+stride*W:old[j-stride*W+3]>242?j-stride*W:
          col>=k&&old[j-stride+3]>242?j-stride:col+k<W&&old[j+stride+3]>242?j+stride:-1
        if(n<0)continue
        d[j]=old[n];d[j+1]=old[n+1];d[j+2]=old[n+2];d[j+3]=Math.min(255,d[j+3]+ink[j+3])
        break
      }
    }
    back.putImageData(under,0,0)
    return p
  }
  // Print an underlap using a clean patch of the same material from the master.
  function fill(p:Part,shape:string,[u,v,a,b]:Sample,[x,y,width,height]:Sample){
    const scale=im.naturalHeight/300
    const c=p.sheet.getContext('2d',{willReadFrequently:true})!
    c.save();c.setTransform(1.5,0,0,1.5,0,0);c.globalCompositeOperation='destination-over'
    c.clip(new Path2D(shape));c.drawImage(im,u*scale,v*scale,a*scale,b*scale,x,y,width,height);c.restore()
  }
  function join(p:Part,x:number,y:number,r:number,h:number,ink:Sample){
    fill(p,`M${x-r} ${y}a${r} ${h} 0 1 0 ${r*2} 0a${r} ${h} 0 1 0 ${-2*r} 0`,ink,[x-r,y-h,r*2,h*2])
  }
  return {body,w,split,fill,join}
}

function tiger(im:HTMLImageElement){
  const {body,w,split,join,fill}=press(im)
  const fur:Sample=[196,239,29,22],cream:Sample=[89,179,22,14]
  const tail=split(body,['M245 121H330V300H250L252 265Q265 235 238 219L217 194L225 155L238 138Z',243,241],2)
  join(tail,238,244,19,17,fur)
  const head=split(body,['M0 0H245L239 157L218 179L177 176Q176 198 161 198Q151 221 138 212L113 244L80 220L63 212L32 208L0 180Z',113,174],3)
  fill(body,'M60 228Q53 157 122 158Q191 155 225 214L209 233L143 220L102 255Z',fur,[51,148,184,122])
  join(body,212,248,39,39,fur)
  join(body,111,200,36,35,cream)
  join(body,150,190,24,28,cream)
  join(body,90,247,30,32,fur)
  const ears=[
    split(head,['M0 0H100L84 34Q56 46 38 88L9 90H0Z',55,59]),
    split(head,['M156 0H249V94L217 92Q204 57 166 38Z',202,58])
  ]

  const paws=[78,141,199].map((x,i)=>{
    const left=[29,110,171][i],right=[110,171,232][i]
    const paw=split(body,[`M${left} 281Q${x} 230 ${right} 279V300H${left}Z`,x,269],1)
    join(body,x,253,25,31,fur)
    join(paw,x,269,17,11,[x-12,272,22,13])
    return paw
  })
  const bell=split(head,['M92 139L111 135L135 142Q153 186 116 189Q80 185 92 139Z',116,144])
  join(head,116,165,26,24,cream)
  const lids=paper(w,0,0)
  const lc=lids.sheet.getContext('2d',{willReadFrequently:true})!
  lc.scale(1.5,1.5)
  for(const side of [-1,1]){
    lc.save();lc.translate(side<0?72:162,117);lc.scale(side<0?1:-1,1)
    lc.clip(new Path2D('M-33 -19Q-10 -18 29 5Q20 31 -11 22Q-31 19 -33 -19Z'))
    lc.drawImage(im,89*im.height/300,179*im.height/300,20*im.height/300,14*im.height/300,-36,-22,70,52)
    lc.lineCap='round';lc.strokeStyle='#633c2b';lc.lineWidth=4
    lc.stroke(new Path2D('M-25 -3Q-8 13 16 6'));lc.restore()
  }
  return (c:C,t:number,a:Pose['action'],u:number)=>{
    const nap=a==='nap',rest=nap||a==='rest',p=Math.sin(u*Math.PI)
    const step=a==='walk'?Math.sin(u*tau):0,flight=a==='jump'?p:a==='play'?p*.55:0
    const wave=a==='greet'||a==='play'?p:0,up=a==='lift'?1:0
    const bite=a==='eat'?p*(1-Math.cos(u*tau*3))*.5:0
    const breath=Math.sin(t*(nap?1.5:2.65)), swish=Math.sin(t*(nap?1.1:2.9))
    c.translate(-w/2,-300-48*flight-7*Math.abs(step)+up*(9+6*breath))
    draw(c,tail,.19*swish+.12*step-.15*wave+.15*up,-2,rest?4:0)
    draw(c,body,step*.046,0,rest?5:0)
    paws.forEach((paw,i)=>{
      const k=i===1?1:-1
      const salute=i===0?wave:0
      const lift=Math.max(0,step*k)*11
      draw(c,paw,step*k*.18+salute*.54,step*k*5-salute*8,-lift+up*6-20*salute+flight*k*5)
    })
    c.save();c.translate(113,174+breath*3+(rest?12:0)+bite*18)
    c.rotate(.023*swish+step*.055-wave*.115-bite*.05);c.translate(-113,-174)
    ears.forEach((ear,i)=>draw(c,ear,(i?1:-1)*(.039*swish+wave*.13+up*.16+(nap?.09:0))))
    draw(c,head)
    draw(c,bell,.12*swish+step*.21-.13*wave)
    if(nap||bite>.5||flight>.48||(t+1)%4.5<.13)draw(c,lids)
    c.restore()
  }
}

type Pattern={jaw:number,neck:Sample,hands:Pin[],cloth:Sample,feet?:number,trim?:Pin[]}
const patterns:Record<Resident|'tudigong',Pattern>={
  luban:{jaw:142,neck:[116,187,25,9],cloth:[140,218,22,12],
    hands:[['M78 117H101V167H182L187 206H164L152 191H90L65 200L60 164L78 159Z',121,183]]},
  bookseller:{jaw:140,neck:[70,153,14,12],cloth:[69,226,23,20],feet:273,
    hands:[['M59 151L101 151L109 180L128 207L114 218H39L41 188L59 182Z',82,185]]},
  'fruit-seller':{jaw:139,neck:[57,148,20,7],cloth:[51,240,40,10],feet:275,
    hands:[['M50 155L92 142L119 157L132 199L113 217H42L25 202L32 184L44 181Z',79,196]]},
  boatman:{jaw:138,neck:[79,147,22,9],cloth:[82,221,15,12],feet:271,
    hands:[['M58 157L95 145L134 157L149 197L39 199L42 166Z',91,184]]},
  mazu:{jaw:168,neck:[97,181,20,16],cloth:[97,226,17,29],
    hands:[['M91 178L125 177L131 222H87Z',108,211]],
    trim:[['M29 117H45L48 176H26Z',36,126],['M172 117H186L193 176H167Z',178,126]]},
  chef:{jaw:162,neck:[116,182,10,10],cloth:[104,205,29,10],feet:266,
    hands:[['M0 126H48L57 131L63 143L59 157L68 168L75 175L94 168L91 205L48 216H0Z',87,189],['M145 158H215V230H163L140 200Z',149,187]]},
  baker:{jaw:151,neck:[116,171,15,9],cloth:[111,201,18,10],feet:264,
    hands:[['M0 109H42L48 125L53 126L70 161L76 169L100 157L98 201L40 207H0Z',96,180],['M160 149H221V220L149 192Z',153,181]]},
  ricecook:{jaw:145,neck:[103,175,20,13],cloth:[96,196,20,8],feet:263,
    hands:[['M0 104H46L56 119L58 138L56 154L71 164L84 158L85 202H0Z',84,179],['M147 144H222V213H164L146 198Z',152,178]]},
  zaojun:{jaw:145,neck:[110,153,10,10],cloth:[108,227,11,22],
    hands:[['M63 143L77 145L94 170L102 154L144 151L142 203L126 216L68 211Z',102,198]],
    trim:[['M0 38H44V86H0Z',44,61],['M164 38H215V86H164Z',164,61]]},
  'yue-lao':{jaw:141,neck:[68,148,14,10],cloth:[64,225,10,24],
    hands:[['M50 170L83 170L86 202L76 216L47 211Z',64,195]],
    trim:[['M24 135L44 135L49 185L24 173Z',34,137],['M117 135H135L150 176L122 170Z',128,139]]},
  tudigong:{jaw:155,neck:[85,143,20,15],cloth:[97,223,12,17],
    hands:[['M77 168H155L155 219L81 222Z',112,205]]}
}
function resident(key:keyof typeof patterns,im:HTMLImageElement){
  const {body,w,split,join,fill}=press(im),r=patterns[key]
  const mid=w/2,y=r.jaw
  // Tools held above the shoulder must leave the body before the face is lifted.
  const hands=r.hands.map(pin=>split(body,pin,r.hands.length>1?0:6))
  const jaw=key==='baker'?'M0 0H240V152H150Q120 147 94 151H0Z':
    key==='chef'?'M0 0H240V158H150Q112 166 82 157H0Z':
    key==='bookseller'?'M0 0H170V144H113Q80 128 51 144H0Z':
    `M0 0H${w}V${y-14}L${mid+38} ${y-5}Q${mid} ${y+12} ${mid-38} ${y-5}L0 ${y-14}Z`
  const head=split(body,[jaw,mid,y])
  const trim=r.trim?.map(pin=>split(head,pin))??[]
  const legs=r.feet?[0,1].map(i=>split(body,[`M${i*mid} ${r.feet}h${mid}V300H${i*mid}Z`,mid+(i?1:-1)*w*.115,r.feet!])):[]
  join(body,mid,y+8,33,19,r.neck)
  const bottom=Math.min(249,y+92)
  fill(body,`M${mid-25} ${y+6}H${mid+25}L${mid+48} ${bottom}H${mid-48}Z`,r.cloth,[mid-49,y,98,110])
  for(const piece of hands)join(body,piece.x,piece.y,21,21,r.cloth)
  if(r.hands.length>1){
    // The raised utensil and bowl pivot independently. Back both shoulder
    // cuts with cloth from the same apron, below the moving sleeves.
    for(const arm of hands)join(body,arm.x,arm.y-11,15,13,r.cloth)
    const spoon=hands[0]
    join(body,spoon.x,spoon.y,18,16,[spoon.x-10,spoon.y,7,8])
    join(head,mid-48,y-22,22,12,[mid-35,y-20,12,9])
  }
  for(const leg of legs)join(leg,leg.x,leg.y,11,9,[leg.x-7,leg.y+1,14,6])
  for(const piece of trim)join(head,piece.x,piece.y,7,9,r.neck)
  return (c:C,t:number,a:Pose['action'],u:number)=>{
    const breath=Math.sin(t*2.63),sway=Math.sin(t*1.83)
    const step=a==='walk'?Math.sin(u*tau):0,chat=a==='talk'?Math.sin(t*9):0
    const stir=a==='cook'?Math.sin(t*10):0,rest=a==='rest'||a==='eat'
    const bite=a==='eat'?(1-Math.cos(u*tau*3))*.5:0
    c.translate(-mid,-300-Math.abs(step)*6)
    legs.forEach((leg,i)=>draw(c,leg,(i?1:-1)*(.17*step+(rest?.14:0)),0,-Math.max(0,(i?step:-step)*10)-(rest?6:1)))
    draw(c,body,.012*sway+step*.02,-sway,legs.length?-breath:0)
    draw(c,head,.035*sway+step*.043+.04*chat+.053*bite,2*sway,-breath*3+chat*1.3+3*bite)
    trim.forEach((p,i)=>draw(c,p,(i?1:-1)*.08*breath+.052*sway,2*sway,-breath*3))
    hands.forEach((p,i)=>draw(c,p,.02*breath+step*.07+chat*.032+stir*(i?.04:.10)+bite*.12,-sway+stir*2,-breath*2+stir*(i?2:5)-bite*20))
  }
}
const cache=new Map<string,ReturnType<typeof tiger>>()
export function drawCast(c:C,key:string,im:HTMLImageElement,x:number,y:number,h:number,t:number,pose:Pose){
  let paint=cache.get(key)
  if(!paint){
    paint=key==='huye'?tiger(im):resident(key as keyof typeof patterns,im)
    cache.set(key,paint)
  }
  c.save();c.translate(x,y);c.scale((pose.look===-1?1:-1)*h/300,h/300)
  paint(c,t,pose.action,pose.phase)
  c.restore()
}
