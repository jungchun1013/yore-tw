import fort from './fortart.webp'
import lookout from './towerart.webp'
import maiden from './linart.webp'
import {paperFill,hash,type C} from '../render/kit'
import {paperLayer} from '../theatre/fences'
import {channel,sandY,W,H,top} from './rules'

export const shoreArt:Record<string,string>={fort,lookout,maiden}
export function coast(c:C,images:Map<string,HTMLImageElement>,park:boolean){
  const cut=paperLayer(c)
  const sheet=(d:string,k:string)=>cut(new Path2D(d),k)
  const oval=(x:number,y:number,w:number,h:number,k:string)=>{
    const a=new Path2D();a.ellipse(x,y,w,h,0,0,Math.PI*2);cut(a,k)
  }
  function tree(x:number,y:number,h:number){
    const im=images.get('banyan')!,w=h*im.width/im.height
    c.drawImage(im,x-w/2,y-h,w,h)
  }
  function scrub(x:number,y:number,s:number){
    c.save();c.translate(x,y);c.scale(s,s)
    sheet('M-44 0Q-45 -18 -30 -16Q-22 -35 -4 -22Q6 -42 24 -22Q40 -24 43 0Z','#536448')
    sheet('M-39 -4Q-39 -17 -21 -12Q-10 -24 4 -12Q12 -31 26 -17Q39 -18 40 -5Z',park?'#86995e':'#949a59')
    sheet('M-24 0Q-22 -16 -10 -8Q0 -17 14 -2Z','#b6b268')
    c.restore()
  }
  paperFill(c,0,0,W,H,park?'#a1bdb4':'#e7c599')
  paperFill(c,0,0,W,126,park?'#e7ae88':'#f2d8af')
  oval(park?365:330,65,34,34,park?'#ffdb94':'#e09a53')
  sheet('M0 65L125 39L298 83L437 63L589 85L722 53L966 73L1080 47V110H0Z',park?'#a49288':'#b9ae8a')
  sheet('M0 80L216 57L355 86L551 69L718 86L882 52L1080 82V116H0Z',park?'#7c8990':'#8e9b7b')
  paperFill(c,0,84,W,48,park?'#648b91':'#779b97')
  function ripple(x:number,y:number,w:number){
    c.fillStyle='#fff3cf92'
    c.beginPath();c.moveTo(x-w,y);c.lineTo(x+w,y-1);c.lineTo(x+w*.56,y+1.6);c.lineTo(x-w*.7,y+1.6);c.fill()
  }
  for(let i=0;i<80;i++)ripple(hash(i,2)*W,86+hash(i,3)*42,4+hash(i,5)*16)
  function sail(x:number,y:number,s:number){
    c.save();c.translate(x,y);c.scale(s,s)
    sheet('M-34 -8H35L23 1H-23Z','#8e4532')
    sheet('M0 -11V-61L32 -13ZM-5 -53L-6 -13L-29 -16Z','#ffedcd')
    sheet('M0 -62L15 -59L0 -55Z','#c4462e')
    c.restore()
  }
  sail(242,107,.79);sail(474,97,.42)
  for(let i=0;i<3;i++){
    c.save();c.translate(381+i*23,42-i*8+(i%2)*14)
    sheet('M-9 -4Q-4 -5 0 0Q4 -5 9 -4Q4 -3 0 3Q-4 -3 -9 -4','#665344');c.restore()
  }
  if(park){
    sheet('M440 124Q627 106 753 102Q931 94 1084 72V141H430Z','#718258')
    sheet('M474 124Q705 100 902 114L1080 89V141H478Z','#a4aa62')
    tree(1020,124,104);tree(933,124,75)
    oval(761,128,135,17,'#c8875c')
    oval(761,124,115,14,'#667746')
    for(let i=0;i<7;i++)scrub(656+i*34,123,.53)
    c.drawImage(images.get('maiden')!,718,21,78,112)
    for(const [x,y,k] of [[651,50,1],[884,63,.77]]){
      c.save();c.translate(x,y);c.scale(k,k);c.rotate(.36)
      c.strokeStyle='#805541';c.lineWidth=1.1;c.stroke(new Path2D('M0 19Q-14 36 6 42T17 66'))
      sheet('M0 -14L15 -3L0 21L-15 -3Z','#b44a37')
      sheet('M0 -14L15 -3H0L0 21L-15 -3H0Z','#f9d59a');c.restore()
    }
    sheet('M0 117Q97 105 182 121T430 119Q584 107 699 131T1080 114V164Q904 141 771 155T505 147T239 153T0 150Z','#7e9f9e')
    sheet('M485 122Q685 116 725 127Q811 142 898 110L1080 91V172Q986 178 956 156Q926 140 802 148T485 122Z','#899755')
    sheet('M590 126Q738 132 759 137T924 124Q937 147 808 144T590 126Z','#b0b571')
    for(let i=0;i<96;i++)ripple(hash(i,6)*W,151+hash(i,7)*330,4+hash(i,9)*14)
  }else{
    // The wet cut uses the collision curve, including the last row before refuge.
    for(const sign of [-1,1]){
      const a=new Path2D()
      for(let y=118;y<=sandY;y++)a.lineTo(540+sign*(channel(y)-63),y)
      for(let y=sandY;y>=118;y--)a.lineTo(540+sign*(channel(y)+63),y)
      a.closePath()
      c.save();c.beginPath();c.rect(0,131,W,sandY-131);c.clip()
      c.lineWidth=18;c.strokeStyle='#d4ab7c';c.stroke(a)
      c.lineWidth=9;c.strokeStyle='#f6e3bd';c.stroke(a)
      cut(a,'#83a8a1');c.restore()
      c.save();c.clip(a);c.beginPath();c.rect(0,131,W,sandY-131);c.clip();c.lineWidth=19;c.strokeStyle='#648d89';c.stroke(a);c.restore()
      for(let i=0;i<31;i++){
        const y=145+i*11.5
        ripple(540+sign*(channel(y)-39+hash(i,sign+4)*78),y,4+hash(i,8)*13)
      }
    }
    tree(691,124,106);tree(1016,125,118);tree(1074,130,94)
    const house=images.get('fort')!
    // Use only the hall and rampart of the compound. The watchtower has its own proportions.
    c.drawImage(house,0,house.height*.46,house.width*.644,house.height*.54,663,65.72,220,71.28)
    c.drawImage(images.get('lookout')!,844,5,89,124)
    c.drawImage(house,house.width*.637,house.height*.81,house.width*.363,house.height*.19,880,112,124,25)
    scrub(984,136,.8);scrub(643,131,.88)
  }
  sheet('M0 '+sandY+'H1080V610H0Z','#f4dfb6')
  sheet('M0 '+sandY+'H1080V504Q1023 516 935 509T751 511T505 508T280 511T0 506Z','#fff0cf')
  for(let i=0;i<112;i++){
    const x=hash(i,11)*1080,y=146+hash(i,12)*464
    if(y<520&&(park||Math.abs(Math.abs(x-540)-channel(y))<82))continue
    c.fillStyle='#a7734654';c.fillRect(x,y,1+hash(i,18)*6,1.5)
  }
  for(const side of [0,1]){
    c.save();c.translate(side*1080,0);c.scale(side?-1:1,1)
    if(!side)tree(24,131,park?82:111)
    if(park)c.scale(.7,1)
    sheet('M-4 90Q70 120 158 111L204 131Q84 136 56 171L-4 194Z','#959c61')
    for(let i=0;i<5;i++)scrub(i*36,151-i*6,1.32-i*.21)
    if(park)c.translate(0,18)
    sheet('M-2 532Q44 572 92 564T212 611H0Z','#cda875')
    for(let i=0;i<5;i++)scrub(i*37,578+i*10,1.4-.16*i)
    for(let i=0;i<4;i++){
      c.save();c.translate(47+i*34,554+i*9);c.scale(1-i*.13,1-i*.13)
      sheet('M-13 3L-7 -9L6 -11L16 2L8 6Z','#93735b')
      sheet('M-13 3L-7 -9L6 -11L1 0Z','#d5bd92');c.restore()
    }
    c.restore()
  }
}

let crest:HTMLCanvasElement|undefined
export function surf(c:C,x:number,w:number,dir:number,warn:boolean){
  c.save();c.translate(x,top);c.scale(dir,1)
  if(warn){
    c.fillStyle='#b53028'
    for(let j=16;j<sandY-top;j+=40){
      c.fill(new Path2D('M-9 '+(j-10)+'l8 0 10 10 -10 10h-8l10 -10Z'))
    }
  }else{
    if(!crest){
      crest=document.createElement('canvas')
      crest.width=100;crest.height=(sandY-top)*2
      const g=crest.getContext('2d')!;g.scale(2,2)
      const cut=paperLayer(g)
      for(let i=0;i<10;i++){
        g.save();g.translate(0,i*41-5)
        cut(new Path2D('M0 -8L29 -11Q49 -7 50 16L49 47L0 54Z'),'#436978')
        cut(new Path2D('M0 -1Q37 -12 46 11L49 34Q25 23 0 45Q27 15 0 -1Z'),'#729897')
        cut(new Path2D('M12 35Q44 17 25 4Q49 7 48 26L47 39Q31 23 12 35Z'),'#aed0bd')
        cut(new Path2D('M33 -4Q51 -4 49 17Q55 31 42 39L32 49Q36 39 28 32Q37 34 39 25Q30 27 37 18Q43 6 33 -4Z'),'#fff1d3')
        g.restore()
      }
    }
    c.drawImage(crest,-w,0,w*2,sandY-top)
  }
  c.restore()
}
