import type {Pose} from './puppet'
import {wince,heldDish,serve,painPieces,casting,gamePrintHeight} from './dollMotion'
type C=CanvasRenderingContext2D
type Layer={name:string,label:string,c:C,x:number,y:number,left:number,top:number,group:string,depth:number}
export const W=1098,H=1433
// The master faces left. The five pieces of the rear bow travel together
// behind the head. The sash stays in the body coordinate system.
const rearBow=-249
const depths:Record<string,number>={
  ribbon:rearBow,bow:rearBow,bowKnot:rearBow,backHair:-89,back:-63,ear:50,face:139,mouth:335,
  brow:252,openWhite:272,openLash:272,openIris:272,openGlint:272,closed:272,
  altPain:272,altPainMouth:335,altSip:335,side:138,lock:-51,crown:97,bang:265,tassel:-65,flower:-65
}
export function xiaomanLayers(plate:HTMLImageElement,facePaper:HTMLImageElement){
  const parts:Layer[]=[]
  function path(c:C,d:string){c.clip(new Path2D(d))}

  const samples={
    vermilion:[318,86,75,58],ivory:[305,859,71,58],navy:[483,351,68,88],
    darker:[655,689,51,36],coral:[498,698,51,24],skin:[477,596,99,68],
    iris:[386,643,36,15],white:[697,603,12,18],red:[520,1094,37,78]
  }
  function ellipse(x:number,y:number,rx:number,ry:number){
    return 'M'+(x-rx)+' '+y+'a'+rx+' '+ry+' 0 1 0 '+(2*rx)+' 0a'+rx+' '+ry+' 0 1 0 '+(-2*rx)+' 0Z'
  }
  // Each full pattern is cut first, then registered under its visible original
  // fragment. Keep a local bounding box rather than a full 6 MB per layer.
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const outline=document.createElementNS('http://www.w3.org/2000/svg','path')
  svg.style.cssText='position:absolute;width:0;height:0'
  svg.append(outline);document.body.append(svg)
  function add(name:string,label:string,x:number,y:number,d:string,stock?:keyof typeof samples|'face'|null,visible?:string|false|null,group='head'){
    outline.setAttribute('d',d)
    const box=outline.getBBox(),left=Math.floor(box.x)-1,top=Math.floor(box.y)-1
    const cv=document.createElement('canvas')
    cv.width=Math.ceil(box.width)+3;cv.height=Math.ceil(box.height)+3
    const c=cv.getContext('2d',{willReadFrequently:true})!
    c.translate(-left,-top)
    c.save();path(c,d)
    if(name.startsWith('altPain')||name==='altSip'){
      c.fillStyle='#642e23';c.fillRect(left,top,cv.width,cv.height)
    }else if(stock==='face'){
      c.fillStyle='#f9d0b5'
      c.fillRect(left,top,cv.width,cv.height)
      c.drawImage(facePaper,148,230,1030,817,230,277,600,520)
    }else if(stock){
      const [u,v,w,h]=samples[stock],tile=document.createElement('canvas')
      tile.width=w*2;tile.height=h*2
      const ink=tile.getContext('2d')!
      for(const sx of [-1,1])for(const sy of [-1,1]){
        ink.setTransform(sx,0,0,sy,w,h);ink.drawImage(plate,u,v,w,h,0,0,w,h)
      }
      c.fillStyle=c.createPattern(tile,'repeat')!
      c.fillRect(left,top,cv.width,cv.height)
    }
    if(visible!==false){
      if(visible)path(c,visible)
      c.drawImage(plate,0,0)
    }
    c.restore()
    const depth=group==='head'?depths[name.replace(/[0-9]$/,'')]:0
    if(depth===undefined)throw new Error('Missing Xiaoman depth for '+name)
    const p={name,label,c,x,y,left,top,group,depth}
    parts.push(p)

    return p
  }

  add('ribbon0','髮帶左尾',507,184,'M538 147Q262 227 125 346L144 391Q137 427 242 497L585 211Z','vermilion','M90 339L229 264L255 316L185 457L113 404Z')
  add('ribbon1','髮帶右尾',567,194,'M513 207L851 502L970 416Q882 298 571 165Z','vermilion','M859 320L988 355V430H920L890 374Z')
  add('bow0','頭後左結',536,172,'M552 169Q358 -36 287 67Q186 218 282 321L522 286Z','vermilion','M161 3H553L515 190Q354 219 279 318H169Z')
  add('bow1','頭後右結',571,177,'M565 195Q821 -95 880 170Q894 231 845 343L560 258Z','vermilion','M562 0H946V281H769Q708 220 558 184Z')
  add('bowKnot','頭後結心',561,175,'M516 153Q524 137 602 150L609 225Q553 249 511 218Z','vermilion','M501 123H628V197H500Z')
  add('backHair','後髮底',525,326,'M211 548C208 342 377 214 520 212C707 212 841 322 867 529C894 704 751 793 614 793H398Q187 770 211 548Z','navy',false)
  // Extend every lock under the crown, including the parts hidden by the
  // flowers. Nothing depends on the swinging tassels for its silhouette.
  add('lock0','左外髮束',279,443,'M255 388C230 512 58 592 157 700Q149 647 202 596Q190 655 212 689Q257 591 350 428Z','navy',false)
  add('lock2','右細飄髮',783,433,'M753 385C824 462 994 619 912 722C942 633 843 576 785 552L713 427Z','navy',false)
  add('lock1','右外髮束',773,435,'M722 373C868 439 961 652 858 740Q875 674 834 615L768 721Q790 599 655 451Z','navy',false)
  add('back0','左後髮',290,428,'M302 353C255 474 88 657 224 753Q198 683 254 615Q241 684 308 750L400 443Z','navy','M207 583L253 540L242 631Q211 687 223 724Q179 675 207 583Z')
  add('back1','右後髮',747,445,'M731 367C849 454 947 687 803 777Q832 701 777 631Q790 698 723 740L644 452Z','navy','M774 659H836Q853 715 815 751L761 738Z')
  add('back2','左側內髮',314,438,'M336 368C265 440 138 729 322 789Q295 751 304 701Q332 795 412 797Q356 718 421 444Z','navy','M260 593L276 612L283 680L331 704L400 810H258Z')
  add('back3','右側內髮',718,438,'M695 368C773 439 916 727 723 795Q751 755 745 704Q712 797 632 797Q677 716 600 449Z','navy','M739 664H811V788H648L703 744Z')
  for(let i=0;i<2;i++){
    const x=i?612:436,s=i?'右':'左'
    const leg=(d:string,visible:false)=>add('leg'+i,s+'腿',x,1198,d,'skin',visible,'legs')
    leg('M'+(x-50)+' 1276v-98a50 50 0 1 1 100 0v98Z',false)
    add('shoe'+i,s+'鞋',x,1198,i?'M550 1301Q552 1273 566 1260Q602 1260 637 1247L664 1235Q726 1341 604 1332Q548 1330 550 1301Z':'M377 1234L402 1256Q473 1244 494 1280L494 1319Q473 1346 368 1332L347 1294Z',null,null,'legs')
  }
  add('bodice','上衣及衣領',525,895,'M368 860L484 752H566L682 860L631 966H404Z','ivory','M410 806L470 764Q524 770 579 764L637 802L651 850H542L509 873H464L417 850Z','body')
  add('skirt','裙襬',525,936,'M404 901L646 901L789 1146C684 1246 366 1246 260 1146Z','red','M414 943L376 1035L491 1084L513 955H536L561 1089L677 1038L646 943L741 1102L777 1125L789 1146Q710 1211 560 1220H488Q342 1210 260 1146L312 1097Z','body')
  add('obi','腰帶',522,909,'M402 896Q525 878 647 896L665 949H386Z','red',false,'body')
  for(let i=0;i<2;i++){
    const x=i?669:381,s=i?'右':'左'
    add('hand'+i,s+'手',x,843,ellipse(i?860:191,904,52,47),'skin',false,'body')
    add('sleeve'+i,s+'衣袖',x,843,i?'M857 849Q813 925 898 1065Q885 1148 789 1101Q659 1011 634 860Q637 792 683 806Z':'M193 849Q238 927 146 1065Q154 1148 254 1101Q379 1021 416 860Q413 792 367 806Z','ivory','M120 852L390 805H665L919 854V1065L869 1130L786 1096L630 935H423L290 1070L195 1126L102 1071Z','body')
  }
  add('sash0','腰結左帶',520,898,'M472 884L381 1035Q431 1063 481 1073L537 925Z','red','M380 948L421 963L496 941V1075H381Z','body')
  add('sash1','腰結右帶',530,898,'M579 884L667 1035Q616 1063 571 1073L518 925Z','red','M556 943L628 969L674 957V1075H554Z','body')
  add('sashBow','胸前蝴蝶結',525,902,'M420 853L500 871H551L630 853Q655 890 631 964L551 934H500L420 964Q398 901 420 853Z',null,null,'body')
  add('ear0','左耳',316,628,ellipse(317,635,36,54),'skin',false)
  add('ear1','右耳',723,628,ellipse(723,635,36,54),'skin',false)
  add('face','完整臉底',525,665,'M304 576C301 201 737 199 747 564Q741 710 673 736Q522 796 369 737Q305 708 304 576Z','face',false)
  add('mouth','笑嘴',525,680,'M482 678Q526 671 568 678C579 761 469 765 482 678Z')
  add('brow0','左眉',383,489,'M334 508Q380 465 437 501Q381 480 334 508Z','navy',false)
  add('brow1','右眉',669,489,'M587 514Q645 464 704 506Q647 479 587 514Z','navy',false)
  for(let i=0;i<2;i++){
    const x=i?642:404,s=i?'右':'左'
    add('openWhite'+i,s+'眼白',x,618,i?'M588 608C636 541 760 572 702 640Q652 692 598 642Z':'M458 608C410 541 287 572 344 640Q394 692 449 642Z','white',false)
    add('openIris'+i,s+'虹膜',x,618,ellipse(x,621,47,44),'iris',false)
    add('openGlint'+i,s+'眼睛高光',x,618,ellipse(i?640:407,618,13,16))
    add('openLash'+i,s+'上睫毛',x,618,i?'M581 614C608 552 682 556 718 584L739 581L716 608Q668 557 581 614Z':'M309 578L329 583C361 549 445 559 465 614Q384 554 331 606Q311 594 309 578Z')
    const a=x-56,b=x+56
    add('closed'+i,s+'閉眼',x,616,'M'+a+' 621Q'+x+' 564 '+b+' 621Q'+x+' 584 '+a+' 621','navy',false)
  }
  for(const {name,label,x,y,d} of painPieces(524,618,525,704)){
    // These expressions have their own pixels, separate from the open eyes.
    const coords=d.replace(/(-?\d+) (-?\d+)/g,(_,a:string,b:string)=>(Number(a)+x)+' '+(Number(b)+y))
    add(name,label,x,y,coords,null,false)
  }
  add('altSip','小口用餐',525,702,'M492 697Q524 711 558 697Q530 729 492 697Z',null,false)
  add('side0','左鬢髮',294,394,'M418 287Q267 503 315 619Q213 563 268 366Z','navy','M212 269H421L331 487L314 618H234Z')
  add('side1','右鬢髮',717,394,'M608 318Q697 544 758 588Q811 384 608 318Z','navy',false)
  add('crown','髮頂',527,210,'M182 563C187 346 365 198 526 197C734 196 833 400 816 557L693 436L475 328Q299 450 182 563Z','navy','M163 568L165 180H745L736 294L665 331L573 266L424 318L263 519Z')
  add('bang0','左瀏海',468,282,'M515 245C385 227 230 438 324 569Q322 475 451 332Z','navy','M219 411L405 259L531 230L414 375L323 566Z')
  add('bang1','右瀏海',609,308,'M522 236Q655 240 708 551Q559 486 522 236Z','navy',false)
  add('bang2','中瀏海左束',505,315,'M523 239C382 274 371 533 479 569Q443 485 543 303Z')
  add('bang3','中瀏海中束',530,285,'M532 231Q357 502 546 577Q502 423 581 254Z')
  add('bang4','中瀏海右束',545,260,'M542 228Q452 549 596 575Q554 405 593 230Z')
  add('tassel0','長流蘇',814,469,'M803 433L826 432V498Q857 515 830 548L859 640L805 647L778 634L805 550Q771 517 805 498Z','vermilion','M758 468H859V652H759Z')
  add('tassel1','短流蘇',877,519,'M863 472H885L897 520L904 534L900 558L932 640L882 653L857 645L873 561Q847 543 863 520Z','vermilion','M850 528H960V653H850Z')
  // Two five-petal prints. The smaller flower has its own covered back petals.
  for(let i=1;i>=0;i--){
    const x=i?878:781,y=i?466:386,r=i?24:39
    const d=ellipse(x,y,r*1.52,r*1.52)+Array.from({length:5},(_,k)=>{
      const a=(k*2*Math.PI/5)-Math.PI/2-.1
      return ellipse(x+Math.cos(a)*r*1.49,y+Math.sin(a)*r*1.49,r*1.02,r*1.02)
    }).join('')
    add('flower'+i,i?'小花':'大花',x,y,d,'ivory',ellipse(x,y,r*.83,r*.83))
  }

  svg.remove()
  return parts
}
let cached:Layer[]|undefined
export function xiaomanDoll(view:C,plate:HTMLImageElement,skin:HTMLImageElement,x:number,y:number,h:number,t:number,p:Pose,sitting=false,only='',yawDegrees=5){
  const parts=cached??=xiaomanLayers(plate,skin)
  const a=p.action,u=Math.max(0,Math.min(1,p.phase)),pulse=Math.sin(Math.PI*u)
  const pain=wince(p)
  // Street walks accumulate cycles beyond 1. Only one-shot actions use the clamped phase.
  const walk=Math.sin(Math.PI*2*(p.stride??(a==='walk'?p.phase:0)))
  const wave=a==='greet'?pulse:0
  const {gather,release,trail,focus}=casting(p)
  const jump=a==='jump'||a==='level'?Math.max(0,1-((u-.51)/.4)**2):0
  const lift=a==='lift'?1:0
  const bite=a==='eat'?.52-.45*Math.cos(2*Math.PI*u):0
  const breathe=Math.sin(t*2.7),tilt=.018*Math.sin(t*2)+.032*walk+.042*wave-.022*bite+.064*release
  const blink=p.eyes==='closed'||((!p.eyes||p.eyes==='auto')&&((t%4.2>4.06&&!focus)||jump>.31||bite>.3))
  const sip=a==='eat'||(a==='talk'&&Math.sin(11*t)<0)
  const yaw=-Math.sin(yawDegrees*Math.PI/180)
  const seated=sitting&&!only
  const printHeight=only||p.preview?H:gamePrintHeight
  const dish=heldDish(p,'miko',printHeight,525+yaw*depths.mouth,713)
  const hop=jump*(a==='level'?163:205)+lift*(67+9*breathe)
  const mirror=p.look===1
  view.save()
  view.translate(x,y)
  view.scale((mirror?-1:1)*h/printHeight,h/printHeight)
  view.translate(-525,-1335-(only?0:hop))
  for(const {name,c,x:px,y:py,group,left,top,depth} of parts){
    const hidden=name.startsWith('altPain')?!pain:name==='altSip'?pain||!sip:
      name==='mouth'?pain||sip:name.startsWith('open')?pain||blink:name.startsWith('closed')?pain||!blink:false
    if(only?name!==only:hidden)continue
    if((seated||dish)&&name.startsWith('hand'))continue
    view.save()
    if(!only){
      const side=name.endsWith('1')?1:-1
      if(group!=='legs'){
        view.translate(525-29*release,1196-9*breathe-14*Math.abs(walk)+bite*13+(seated?19:0)+29*gather)
        view.rotate(.018*walk+.054*gather-.125*release+.04*lift*Math.sin(6*t))
        view.translate(-525,-1196)
      }
      if(group==='head'){
        view.translate(525,770);view.rotate(tilt);view.translate(-525+depth*yaw,-763+4*bite)
        if(/^open(Iris|Glint)/.test(name))view.translate(86*yaw,0)
      }
      view.translate(px,py)
      if(group==='legs'){
        view.translate(side*walk*31-(seated?side*20:0)+side*release*32,-40*Math.max(side*walk,0)-8)
        view.rotate(.18*walk+side*(jump*.16+.09*lift))
      }else if(/^(sleeve|hand)/.test(name)){
        if(seated||dish){
          view.translate(dish?dish.center-525:side*3,dish?dish.grip-1015:12)
          view.rotate(side*(dish?.67:1.37))
        }else{
          const salute=side===-1?wave*(1.02+.14*Math.sin(6*Math.PI*u)):0
          const sweep=side===-1?.62*release-.67*gather:.24*release-.26*gather
          view.rotate(side*(.016*breathe-.28*jump-.13*lift-salute)+.1*walk+sweep)
        }
      }else if(name==='skirt'&&seated)view.translate(0,12)
      else if(name.startsWith('tassel'))view.rotate(.062*Math.sin(3*t+side*.32)-tilt-.09*walk-.17*trail)
      else if(name.startsWith('lock')||/^back\d$/.test(name)){
        const amount=name==='lock2'?1:name.startsWith('lock')?.57:.26
        view.rotate(amount*(.045*Math.sin(t*3.1+px*.003)-tilt*.66-.105*trail))
      }
      else if(name.startsWith('bang'))view.rotate(.009*Math.sin(2.45*t)-tilt*.28)
      else if(name.startsWith('brow')){
        view.translate(-side*5*focus,39*focus)
        view.rotate(-side*(pain?.23:.44*focus))
      }
      else if(name.startsWith('sash'))view.rotate(.027*walk+side*.048*jump-(name==='sashBow'?0:.16*trail))
      view.translate(-px,-py)
    }
    if(!only&&h>320&&!/^(open|closed|alt)/.test(name)){
      view.shadowColor='#481d1640';view.shadowBlur=h*.004;view.shadowOffsetY=h*.003
    }
    view.drawImage(c.canvas,left,top)
    view.restore()
  }
  if(dish)serve(view,dish,mirror)
  if(seated||dish){
    for(const hand of parts.filter(l=>l.name.startsWith('hand'))){
      const side=hand.name.endsWith('1')?1:-1
      const cv=hand.c.canvas
      const cx=dish?dish.center+side*(dish.w/2-28):525+side*55
      view.drawImage(cv,cx-cv.width/2,(dish?dish.grip:1050)-cv.height/2)
    }
  }
  view.restore()
}
