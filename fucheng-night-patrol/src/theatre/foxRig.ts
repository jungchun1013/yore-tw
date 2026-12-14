// Artboard coordinates are the approved print's pixels. Each paper piece owns
// its complete contour, underlying stock and pivot, including the hidden root.
import {impact,wince,heldDish,serve,painPieces,casting,gamePrintHeight} from './dollMotion'
import type {Pose} from './puppet'
type C=CanvasRenderingContext2D
type Layer={name:string,label:string,c:C,x:number,y:number,left:number,top:number,head:boolean,depth:number}
export const W=1136,H=gamePrintHeight
// Joint positions in the master print. The inner sleeve and hand inherit
// the shoulder rotation before bending about the elbow.
const arms=[
  {sx:354,sy:903,ex:245,ey:1000,hx:156,hy:1086,side:-1},
  {sx:631,sy:903,ex:740,ey:1000,hx:811,hy:1086,side:1}
]
function reach(arm:typeof arms[number],x:number,y:number){
  const {sx,sy,ex,ey,hx,hy,side}=arm
  const upper=Math.hypot(ex-sx,ey-sy),lower=Math.hypot(hx-ex,hy-ey)
  const bend=Math.acos(Math.max(-1,Math.min(1,
    ((x-sx)**2+(y-sy)**2-upper**2-lower**2)/(2*upper*lower))))*side
  const angle=Math.atan2(y-sy,x-sx)-Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend))
  const shoulder=angle-Math.atan2(ey-sy,ex-sx)
  return {shoulder,elbow:angle+bend-Math.atan2(hy-ey,hx-ex)-shoulder}
}
// Virtual distance from the neck axis, in print pixels. The head turns by
// parallax so the paper textures and the face silhouette stay undistorted.
const headDepth:Record<string,number>={
  ear:-72,innerEar:-72,backHair:-55,tuft:40,crown:100,outer:55,lock:65,side:146,
  face:125,cheeks:186,brow:265,white:282,iris:282,pupil:282,lash:282,lid:282,closed:282,
  altPain:282,altPainMouth:350,mouth:350,altMouth:350,altTongue:350,fringe:236,bang:302,
  cord:158,tassel:158,bead:158,flower:158,pollen:158
}
function sheet(w=W,h=H){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el.getContext('2d',{willReadFrequently:true})!
}
type Rect=[number,number,number,number]
type Stock=Rect|string
const eyes=[
  'M301 596Q403 591 435 647Q405 701 339 671Q302 650 301 596Z',
  'M557 646Q585 586 693 597Q696 673 613 682Q577 681 557 646Z'
]
// Move the iris inside the fixed eye opening, keeping the lid edge intact.
function drawIris(c:C,i:number,shift:number){
  c.clip(new Path2D(eyes[i]))
  const shade=c.createLinearGradient(0,590,0,680)
  shade.addColorStop(0,'#b85b16');shade.addColorStop(.33,'#ec8c22');shade.addColorStop(1,'#fca83c')
  c.fillStyle=shade
  c.beginPath();c.arc((i?613:378)+shift,631,47,0,Math.PI*2);c.fill()
}
export function foxLayers(im:HTMLImageElement,skin:HTMLImageElement,tailImage:HTMLImageElement){
  const parts:Layer[]=[]
  let head=false
  const navy:Rect=[352,1006,24,40],ivory:Rect=[435,326,64,69],red:Rect=[279,126,42,62]
  const coral:Rect=[408,911,36,29],cream:Rect=[477,1112,30,65]
  const work=sheet(1,1)
  function add(name:string,label:string,x:number,y:number,rect:Rect,draw:(c:C)=>void){
    const [left,top,w,h]=rect,c=sheet(w,h)
    c.save();c.translate(-left,-top);draw(c);c.restore()
    const depth=head?headDepth[name.replace(/[01]$/,'')]:0
    if(depth===undefined)throw new Error('Missing fox head depth for '+name)
    parts.push({name,label,c,x,y,left,top,head,depth})
  }
  function paper(c:C,path:string,stock:Stock){
    if(typeof stock==='string')c.fillStyle=stock
    else{
      const [x,y,w,h]=stock,tile=sheet(w,h)
      tile.drawImage(im,x,y,w,h,0,0,w,h)
      c.fillStyle=work.createPattern(tile.canvas,'repeat')!
    }
    c.fill(new Path2D(path))
  }
  function print(c:C,path:string){
    c.save();c.clip(new Path2D(path));c.drawImage(im,0,0);c.restore()
  }
  function piece(name:string,label:string,x:number,y:number,box:Rect,shape:string,material:Stock,visible?:string){
    add(name,label,x,y,box,c=>{
      paper(c,shape,material)
      if(visible)print(c,visible)
    })
  }
  function circle(x:number,y:number,r:number){
    return 'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+(2*r)+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0Z'
  }
  add('tail','完整尾巴',615,1138,[475,643,640,644],c=>c.drawImage(tailImage,475,643,640,644))
  for(const i of [0,1]){
    const x=i?574:417,side=i?'右':'左'
    piece('leg'+i,side+'腿',x,1208,[x-60,1134,120,191],'M'+(x-54)+' 1196q0 -57 54 -57t54 57v111h-108Z','#f3bb92')
    add('foot'+i,side+'鞋',x,1275,[x-79,1272,157,90],c=>print(c,i?'M505 1335Q506 1254 576 1286Q638 1244 647 1336V1360H505Z':'M346 1336Q355 1251 415 1284Q483 1250 489 1330V1361H346Z'))
  }
  piece('hem','後襬',490,1011,[219,979,524,278],'M306 980H671L740 1177Q503 1332 221 1174Z',navy,
    'M243 1189L316 1155L446 1205L577 1192L653 1156L729 1187L677 1230L626 1246L486 1253L349 1247L294 1235Z')
  piece('robe','衣身',492,1214,[260,730,478,493],'M272 1166L332 868L432 750H546L662 868L714 1178L611 1208L319 1185Z',navy,
    'M308 888L439 790Q492 796 554 790L674 898L584 890L490 929L400 883Z')
  piece('collar','交領',495,831,[394,780,202,146],'M434 785H554L576 807L478 918L410 821Z',cream,
    'M406 816L438 791Q489 796 551 790L586 815L503 904L451 895Z')
  piece('lining','內裙',491,966,[340,951,312,309],'M479 960L513 960L632 1242Q498 1267 349 1246Z',cream,
    'M435 1105L506 995L559 1106L631 1243Q495 1264 348 1246Z')
  for(const i of [0,1]){
    const x=i?631:354,side=i?'右':'左'
    piece('panel'+i,side+'衣襟',x,885,[284,885,383,323],i?'M502 938L568 903L662 1179L566 1203Z':'M476 945L415 1204L311 1182L403 946Z',navy,
      i?'M562 1103L623 1080L658 1176L568 1200Z':'M365 1047L393 1088L442 1101L415 1202L316 1181Z')
    const {sx,sy,ex,ey}=arms[i]
    add('hand'+i,side+'手掌',ex,ey,i?[740,990,116,140]:[110,990,120,148],c=>{
      paper(c,i?'M757 1030Q775 980 819 1068L780 1104Z':'M146 1066Q172 994 200 1039L191 1102Z','#f6c39d')
      print(c,i?'M772 1102L815 1062Q863 1077 836 1092L821 1089Q841 1109 808 1105Q821 1128 781 1106Z':'M196 1102L147 1063Q94 1094 134 1095Q112 1115 150 1110Q139 1132 189 1108Z')
    })
    piece('cuff'+i,side+'內袖',ex,ey,i?[620,927,223,278]:[119,927,252,280],
      i?'M645 1090L687 968Q712 923 764 969L835 1045L737 1194Z':'M128 1048L201 969Q253 923 298 980L319 1116L216 1200Z',cream)
    const shape=i?'M572 945Q610 847 675 900Q755 935 837 1006L657 1170Z':'M125 1004Q198 939 300 894Q351 849 415 942L314 1172Z'
    piece('sleeve'+i,side+'外袖',sx,sy,i?[550,840,300,342]:[115,840,322,342],shape,navy)
    const cx=i?699:286
    add('crest'+i,side+'袖章',sx,sy,[cx-66,944,131,133],c=>print(c,circle(cx,1010,64)))
    piece('ribbon'+i,side+'結帶',491,942,[380,933,262,188],i?'M517 942L629 1073L556 1107L492 963Z':'M466 954L393 1087L462 1108L502 952Z',coral,
      i?'M525 975L575 995L626 1072L557 1104Z':'M449 989L477 981L461 1103L397 1085Z')
    const loop=i?'M489 930Q544 892 594 889Q629 935 597 1001L492 960Z':'M495 922Q454 894 396 888Q362 925 389 1006Q448 1000 495 951Z'
    piece('loop'+i,side+'結瓣',490,942,[366,880,257,134],loop,coral,loop)
  }
  add('knot','腰結中心',492,945,[460,902,64,80],c=>print(c,'M467 914Q482 906 516 913L518 971Q500 980 466 973Z'))
  head=true
  for(const i of [0,1]){
    const x=i?765:300,side=i?'右':'左',rect:Rect=i?[605,0,298,456]:[139,0,288,456]
    const rim=i?'M618 313Q710 48 773 18C803 10 944 298 878 442L650 419Z':'M172 438C96 285 257 16 306 13Q360 38 421 258L404 433Z'
    piece('ear'+i,side+'耳輪',x,335,rect,rim,ivory)
    piece('innerEar'+i,side+'耳內',x,335,rect,i?'M651 290Q720 118 775 49Q854 178 844 393L657 369Z':'M207 419Q195 228 310 43Q386 161 387 301Z',red,
      i?'M673 244Q714 130 775 50Q825 123 842 274L757 212L747 188Z':'M209 387Q202 228 310 44Q349 107 384 218L311 182L253 262Z')
  }
  piece('backHair','後髮',495,732,[135,175,753,668],
    'M174 453Q252 232 461 204Q530 171 596 217Q834 234 867 543Q834 760 643 826L658 793Q527 851 338 816L331 824Q151 743 174 453Z',ivory,
    'M235 708L334 745Q488 832 710 735L728 753L645 826L657 798L604 827L546 788L440 788L381 827L333 804L330 824Z')
  // The complete skin plate is always behind the eye prints and hair.
  // It stays intact, even if both expressions and the fringe are off.
  add('face','完整臉底',493,789,[206,270,592,553],c=>{
    // Seal slight translucency in the paper interior without changing its edge.
    c.drawImage(skin,209,278,584,540)
    c.globalCompositeOperation='destination-over'
    c.beginPath();c.ellipse(499,601,252,176,0,0,2*Math.PI);c.fillStyle='#f9d0b5';c.fill()
  })
  add('altMouth','開口內側',499,714,[460,692,80,57],c=>paper(c,'M465 703Q500 720 535 703Q503 777 465 703Z','#843631'))
  add('altTongue','舌尖',499,714,[460,692,80,57],c=>paper(c,'M481 726Q500 720 520 726Q501 744 481 726Z','#e67e66'))
  add('mouth','微笑',499,714,[270,470,450,290],c=>print(c,'M461 707Q463 697 473 704Q501 731 534 700Q542 706 532 713Q499 740 461 707Z'))
  add('cheeks','頰紋',497,715,[270,470,450,290],c=>print(c,'M294 710Q329 735 352 700Q331 747 294 710ZM642 699Q674 731 696 710Q680 745 642 699Z'))
  add('brow0','左眉',364,514,[270,470,450,290],c=>print(c,'M326 511Q360 488 406 538Q358 511 326 511Z'))
  add('brow1','右眉',601,514,[270,470,450,290],c=>print(c,'M548 541Q596 487 650 511Q597 516 548 541Z'))
  for(const i of [0,1]){
    const x=i?612:382,side=i?'右':'左'
    const white=eyes[i]
    const rect:Rect=[x-126,544,250,148]
    piece('white'+i,side+'眼白',x,632,rect,white,'#fff1db')
    add('iris'+i,side+'虹膜',x,632,rect,c=>drawIris(c,i,0))
    add('pupil'+i,side+'瞳孔',x,632,rect,c=>print(c,i?'M613 609Q595 630 611 666Q625 639 613 609Z':'M383 610Q369 633 382 666Q396 637 383 610Z'))
    add('lash'+i,side+'眼線',x,632,rect,c=>paper(c,i?'M554 648Q587 576 722 577L680 649Q698 626 692 599Q598 591 554 648Z':'M265 576C300 594 390 555 436 647Q379 592 302 601Q301 626 314 650Z',[325,588,21,8]))
    add('lid'+i,side+'眼褶',x,632,rect,c=>print(c,i?'M558 610Q582 561 635 564Q593 570 558 610Z':'M342 564Q402 559 427 610Q388 570 342 564Z'))
    const mid=i?636:358
    add('closed'+i,side+'笑眼',x,632,rect,c=>paper(c,'M'+(mid-72)+' 636q66 -78 144 0q-2 6 -12 2q-60 -46 -122 0Z','#6d3927'))
  }
  for(const {name,label,x,y,d} of painPieces(497,629,499,707)){
    add(name,label,x,y,[x-60,y-40,120,80],c=>{
      c.translate(x,y);paper(c,d,[325,588,21,8])
    })
  }
  // Overlapping tufts cover both ear roots, even during a flick.
  piece('crown','頭頂',515,289,[300,139,415,201],'M320 302Q368 252 419 141Q456 169 458 213Q540 173 598 217L625 164Q656 182 666 293Z',ivory,
    'M410 241L447 218Q529 178 596 216L628 244L600 275Z')
  for(const i of [0,1]){
    const side=i?'右':'左',x=i?679:314
    const fur=i?'M618 326Q696 211 749 196Q763 226 744 267Q769 248 792 279L699 352Z':'M302 301Q251 280 279 265Q301 252 316 265Q303 237 312 194Q375 206 414 284Z'
    piece('tuft'+i,side+'耳絨',x,291,[250,186,555,188],fur,ivory)
    const lower=i?'M667 381Q815 387 842 607Q862 658 895 648Q881 690 801 690Q816 744 789 757Q746 767 705 732L660 766Q700 733 706 701Q684 709 665 698Q725 628 716 565Z':'M368 357Q213 378 203 543Q185 663 126 650Q147 705 210 696Q209 727 184 730Q216 748 242 699Q250 753 297 770L263 701Q291 712 326 699Q275 693 267 572Z'
    piece('side'+i,side+'鬢髮',x,402,i?[642,352,270,436]:[116,327,272,465],lower,ivory,i?'M728 602L745 632L747 730L664 764L707 698L668 698Z':'M213 580L257 581L268 667L314 700L265 698L291 764L240 701L183 736L204 692L127 652Q177 661 198 589Z')
    const tip=i?'M746 417Q881 616 933 558Q908 645 805 598L745 556Z':'M333 349C202 548 172 581 102 547Q159 673 298 567Z'
    piece('lock'+i,side+'飄髮',x,445,i?[730,412,214,245]:[90,340,254,318],tip,ivory,i?undefined:'M104 547Q186 608 278 438L246 569Q152 649 104 547Z')
    const outer=i?'M505 281Q672 158 842 408Q893 470 943 421Q931 490 851 490L910 523Q858 568 750 480Z':'M488 284Q334 154 199 412Q148 461 127 415Q128 475 185 496L144 502Q202 568 327 411Z'
    piece('outer'+i,side+'外髮',x,312,i?[490,210,470,368]:[110,204,396,370],outer,ivory,i?undefined:'M128 415Q159 464 215 406Q312 266 416 268L320 348L276 446L171 495Z')
    const fringe=i?'M490 275Q611 213 767 507L687 452L720 578Q671 527 642 449Q545 435 490 275Z':'M501 276Q348 190 163 568Q259 561 329 363Q297 435 265 569Q316 456 380 402Q408 452 501 276Z'
    piece('fringe'+i,side+'前髮',496,285,i?[473,222,307,370]:[147,210,365,376],fringe,ivory,i?'M568 300Q638 303 692 415L686 459Q611 454 574 411Z':'M181 552Q271 388 397 298L378 393L318 466L325 366Q255 549 181 552Z')
  }
  const bang='M380 394Q430 247 528 277Q625 348 535 615L479 494Q487 582 534 655Q492 643 477 607L492 648Q378 587 380 394Z'
  piece('bang','中央瀏海',490,290,[365,245,244,423],bang,ivory,bang)
  piece('cord','吊繩',803,463,[782,425,52,148],'M791 439H813L815 551H790Z',red)
  const tassel='M791 557L818 557L853 707Q802 724 752 705Z'
  piece('tassel','穗尾',805,555,[738,547,127,192],tassel,red,tassel)
  add('bead','穗珠',805,555,[764,517,81,83],c=>print(c,circle(805,556,32)))
  const flower='M753 344C727 272 870 261 822 351C881 304 927 432 846 415C911 470 770 544 784 439C772 520 649 469 720 406C641 410 706 292 753 344Z'
  piece('flower','紅花',786,394,[666,267,251,242],flower,red)
  add('pollen','花心',786,394,[757,368,55,54],c=>print(c,circle(786,394,24)))
  parts.splice(1,0,...parts.splice(parts.findIndex(l=>l.name==='backHair'),1))
  return parts
}
let cached:Layer[]|undefined
export function foxDoll(c:C,im:HTMLImageElement,skin:HTMLImageElement,tail:HTMLImageElement,x:number,y:number,h:number,t:number,p:Pose,sitting=false,only='',yawDegrees=5){
  const layers=cached??=foxLayers(im,skin,tail)
  const a=p.action,u=Math.max(0,Math.min(1,p.phase)),pulse=Math.sin(Math.PI*u)
  const hurt=impact(p),pain=wince(p)
  if(pain)t=0
  const step=pain?0:Math.sin(2*Math.PI*(p.stride??(a==='walk'?p.phase:0)))
  const breath=Math.sin(t*2.65),wave=a==='greet'?pulse:0
  const jump=a==='jump'||a==='level'?Math.max(0,1-((u-.51)/.4)**2):0
  const lift=a==='lift'?1:0
  const {gather,release,trail,focus}=casting(p)
  const bite=a==='eat'?.52-.45*Math.cos(2*Math.PI*u):0
  // The unmirrored print faces left. Keep the bowl centred under the mouth.
  const yaw=-Math.sin(yawDegrees*Math.PI/180)
  const gaze=98*yaw
  const dish=heldDish(p,'fox',H,499+yaw*headDepth.mouth,716)
  const tilt=.019*Math.sin(t*2)+.032*step+.073*wave+.022*bite-.05*hurt+.068*release
  // Let the free tips follow the head with a small lag. All three roots stay pinned.
  const follow=.022*step+.017*(trail-gather)-.24*tilt
  const bangSwing=.041*Math.sin(2.65*t-1.12)+follow
  const shut=p.eyes==='closed'||((!p.eyes||p.eyes==='auto')&&((t%4.2>4.05&&!focus)||jump>.45||bite>.3))
  const lean=.013*Math.sin(t*1.83)+.029*step+.063*hurt+.062*gather-.129*release+.042*lift*Math.sin(t*6)
  const hop=jump*(a==='level'?165:212)+lift*(67+9*breath)+Math.abs(step)*24
  const pivot=(px:number,py:number,angle:number,dx=0,dy=0)=>{
    c.translate(px+dx,py+dy);c.rotate(angle);c.translate(-px,-py)
  }
  c.save()
  c.translate(x,y);c.scale((p.look===1?-1:1)*h/H,h/H)
  c.translate(-525+(only?0:45*hurt),-1359-(only?0:hop+73*hurt))
  // Keep the extended skirt above the knees. Redraw the hands in front.
  const seated=sitting&&!only
  const rise=-breath*11+hurt*18+bite*10+(sitting?16:0)+29*gather
  const angles=arms.map(arm=>{
    const {side}=arm
    if(seated){
      if(!dish)return reach(arm,493+side*49,1112)
      // Express the stationary bowl edge in the breathing torso's frame.
      const dx=dish.center+side*(dish.w/2-36)-492,dy=dish.grip-1218-rise
      return reach(arm,492+dx*Math.cos(lean)+dy*Math.sin(lean),1218+dy*Math.cos(lean)-dx*Math.sin(lean))
    }
    const salute=side===-1?wave:0
    return {
      shoulder:salute*1.09+step*.084-side*(breath*.022+.29*jump+.14*lift-.12*hurt)
        +(side<0?.98*release-.36*gather:.26*release-.23*gather),
      elbow:salute*(.54+.26*Math.sin(6*Math.PI*u))+step*.052-side*(.09*jump-.13*hurt)
        +(side<0?.28*release-.95*gather:.84*release+.23*gather)
    }
  })
  function poseArm(i:number,forearm:boolean){
    const {sx,sy,ex,ey}=arms[i]
    pivot(sx,sy,angles[i].shoulder)
    if(forearm)pivot(ex,ey,angles[i].elbow)
  }
  function torso(){pivot(492,1218,lean,-29*release,rise)}
  const order=seated?layers.filter(l=>!l.name.startsWith('hand')):layers
  for(const {name,c:part,left,top,x:px,y:py,head,depth} of order){
    const openMouth=bite>.24||a==='talk'&&Math.sin(t*11)>.15||jump>.32
    const hide=name.startsWith('altPain')?!pain:pain&&/^(mouth|alt|white|iris|pupil|lash|lid|closed)/.test(name)?true:
      /^alt(Mouth|Tongue)/.test(name)?!openMouth:name==='mouth'?openMouth:
      shut?/^(white|iris|pupil|lash|lid)/.test(name):name.startsWith('closed')
    if(only?name!==only:hide)continue
    c.save()
    if(!only){
      const side=name.endsWith('1')?1:-1
      if(seated&&/^leg/.test(name)){
        c.translate(-side*11,7)
        c.shadowColor='#60302070';c.shadowBlur=h*.008
      }else if(/^(leg|foot)/.test(name)){
        pivot(px,1208,step*.13+side*(jump*.17+.09*lift),step*side*46-(sitting?side*10:0)+side*release*30,-48*Math.max(0,step*side)-jump*12)
      }else{
        torso()
        if(seated&&/^(hem|lining|panel)/.test(name))c.translate(0,15)
        if(head){
          pivot(493,789,tilt,0,4+4*bite+(a==='talk'?6*Math.sin(10*t):0))
          c.translate(depth*yaw,0)
        }
        if(name==='tail')pivot(px,py,.114*Math.sin(2.52*t-1.1)+.042*step-.083*jump-.085*wave+(sitting?.12:0)+.15*gather-.27*trail)
        if(/^(hand|sleeve|cuff|crest)/.test(name)){
          poseArm(side===1?1:0,/^(hand|cuff)/.test(name))
          if(name==='hand0')c.translate(-22*(wave+release),18*(wave+release))
        }
        if(/^(ear|innerEar)/.test(name)){
          const flick=Math.pow(Math.max(0,Math.cos(3.45*t+side*.65)),14)
          pivot(px,py,side*(.088*flick+.038*step+.048*wave+.09*hurt+.03*breath))
        }
        if(/^(tassel|bead|cord)/.test(name))pivot(805,474,.083*Math.sin(3.8*t)-tilt-.16*step-.15*jump-.21*trail)
        if(/^pupil/.test(name))c.translate(gaze+3*Math.sin(t*1.6)+step*2,0)
        if(/^brow/.test(name))pivot(px,py,-side*(hurt*.2+.32*focus),-side*6*focus,-5*wave+9*hurt-3*jump+19*focus)
        if(/^fringe/.test(name))pivot(px,py,.028*Math.sin(2.65*t-.78+side*.32)+.72*follow)
        if(/^ribbon/.test(name))pivot(px,py,.037*step+side*.042*jump)
        if(name==='bang')pivot(px,py,bangSwing)
        if(name.startsWith('lock'))pivot(px,py,.037*Math.sin(3*t+side)-.32*tilt+.03*step)
        if(/^(ribbon|loop|knot)/.test(name))pivot(px,py,.016*step+.012*breath)
      }
    }
    if(h>320&&/^(outer|side|lock|fringe|bang|flower|ribbon|knot|crest|bead|tassel|loop|tuft)/.test(name)){
      c.shadowBlur=h*.004;c.shadowColor='#48192355';c.shadowOffsetY=h*.003
    }
    if(!only&&gaze&&name.startsWith('iris'))drawIris(c,name==='iris1'?1:0,gaze)
    else c.drawImage(part.canvas,left,top)
    c.restore()
  }
  if(dish)serve(c,dish,p.look===1)
  if(seated){
    for(const hand of layers.filter(l=>l.name.startsWith('hand'))){
      c.save()
      torso()
      const i=hand.name.endsWith('1')?1:0
      poseArm(i,true)
      // The wrist remains tucked inside the sleeve behind the dish.
      c.clip(new Path2D(i?'M768 1109L819 1055H858V1132H768Z':'M109 1056H142L200 1108V1132H109Z'))
      c.drawImage(hand.c.canvas,hand.left,hand.top)
      c.restore()
    }
  }
  c.restore()
}
