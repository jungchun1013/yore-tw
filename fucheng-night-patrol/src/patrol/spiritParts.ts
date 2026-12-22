import {spiritSheet} from './spiritPaper'
// Pattern coordinates follow the 4 × 3 master sheet (362 units per cell).
// Compile once. Only the trimmed moving pieces are blitted during combat.
type Point=[number,number]
type Box=[number,number,number,number]
type Pose='tassel'|'foot'|'handle'|'rice'|'tie'|'stamp'|'shell'|'claw'|'leg'|'crest'|'tail'
type Layer={pose:Pose,sign:number,pivot:Point,x:number,y:number,face:HTMLCanvasElement,front:boolean}
const unit=362
function canvas(w=unit,h=unit){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el
}
export function spiritParts(image:HTMLImageElement,id:number){
  const atlas=spiritSheet(image)
  const x=id%4*unit,y=Math.floor(id/4)*unit
  const body=canvas(),base=body.getContext('2d')!
  const tile=atlas.width/4
  base.drawImage(atlas,id%4*tile,Math.floor(id/4)*tile,tile,tile,0,0,unit,unit)
  base.translate(-x,-y)
  const joints:Layer[]=[]
  // A backing is a patch of the same paper from a clean part of the print.
  // A root extends the movable layer under its neighbour around the pin.
  function layer(pose:Pose,sign:number,[px,py]:Point,[l,t,w,h]:Box,outline:string,
    root?:[number,number,number,number],back?:[string,Box]){
    const face=canvas(w,h),ctx=face.getContext('2d')!,shape=new Path2D(outline)
    ctx.translate(-l,-t)
    ctx.save();ctx.clip(shape);ctx.drawImage(body,x,y);ctx.restore()
    base.save();base.globalCompositeOperation='destination-out';base.fill(shape);base.restore()
    if(pose==='handle'&&(id===1||id===3)){
      // Carry all four loops underneath the rim, including at maximum roll.
      for(const a of id===1?[480,514,563,596]:[1197,1229,1283,1315])
        ctx.drawImage(atlas,a+1,py-12,16,10,a+1,py-3,16,14)
    }
    if(root){
      const [rx,ry,u,v]=root
      ctx.save();ctx.globalCompositeOperation='destination-over'
      ctx.beginPath();ctx.ellipse(px,py,rx,ry,0,0,Math.PI*2);ctx.clip()
      ctx.drawImage(atlas,u,v,rx*2,ry*2,px-rx,py-ry,rx*2,ry*2);ctx.restore()
    }
    if(back){
      base.save();base.globalCompositeOperation='destination-over'
      base.clip(new Path2D(back[0]))
      base.drawImage(atlas,...back[1],l,t,w,h);base.restore()
    }
    joints.push({pose,sign,pivot:[px-x,py-y],x:l-px,y:t-py,face,front:!!back})
  }
  function feet(left:number,right:number,top:number){
    for(const sign of [-1,1]){
      const a=sign===-1?left:right
      layer('foot',sign,[a,top+1],[a-49,top-18,98,73],
        `M${a-22} ${top}h44v4h${sign>0?24:0}v49h-68v-49h${sign<0?24:0}Z`,[14,11,a-14,top+6])
    }
  }
  switch(id){
    case 0:
      layer('tassel',1,[192,279],[135,266,110,96],'M141 278H240V362H141Z',[7,11,185,284])
      break
    case 1:
      feet(500,579,298)
      layer('handle',1,[543,126],[462,40,170,98],'M465 125V36H628V126Z',undefined)
      break
    case 2:
      layer('handle',1,[905,111],[871,10,119,123],'M887 111V8H990V99L920 112Z',[12,13,894,67])
      break
    case 3:
      feet(1224,1305,298)
      layer('handle',1,[1264,118],[1180,30,165,102],'M1181 118V32H1341V118Z',undefined)
      break
    case 4:
      feet(147,218,649)
      layer('rice',1,[182,517],[57,400,249,144],
        'M71 507V404H294V507Q186 530 71 507Z',[91,13,97,482])
      break
    case 5:
      layer('tie',1,[534,594],[475,590,94,76],
        'M511 596L530 602L542 598L560 654L538 658L521 619L499 652L475 638Z',undefined,
        ['M475 590H568V665H475Z',[567,555,32,22]])
      break
    case 6:
      feet(855,943,641)
      layer('handle',1,[904,467],[822,400,160,82],'M826 467V403H977V467Z',[9,11,896,461])
      break
    case 7:
      layer('stamp',1,[1262,531],[1192,400,142,150],'M1192 531V401H1332V531Z',[30,13,1232,502])
      break
    case 8:
      for(const side of [-1,1]){
        const left=side===-1
        layer('shell',side,[left?119:249,995],[left?18:221,868,130,156],
          left?'M16 871L53 881Q85 947 128 1009L78 1014L15 963Z':'M313 876L349 862V976L267 1015L237 1005Q277 953 313 876Z',
          [10,12,174,967])
        base.save();base.globalCompositeOperation='destination-over'
        base.clip(new Path2D(left?'M55 888L116 927L123 1002L51 912Z':'M310 888L247 927L244 1002L315 912Z'))
        base.drawImage(atlas,152,841,50,43,left?49:241,881,78,129);base.restore()
      }
      break
    case 9:
      layer('claw',-1,[456,895],[395,814,101,102],'M397 824H484L477 865Q462 873 446 898L405 885Z',[18,16,437,850])
      layer('claw',1,[610,885],[561,742,145,168],'M555 737H704V881L617 899Q606 878 579 861L555 844Z',[17,17,611,835])
      for(const side of [-1,1]){
        const left=side===-1
        layer('leg',side,[left?445:613,953],[left?365:570,890,125,161],
          left?'M368 887L441 901Q413 960 469 1001L437 1051H368Z':'M618 900L692 887V1048H621L586 995Q642 950 618 900Z',
          [18,30,487,937])
      }
      base.save();base.globalCompositeOperation='destination-over'
      base.beginPath();base.ellipse(529,934,97,78,0,0,Math.PI*2);base.clip()
      base.drawImage(atlas,480,936,90,38,429,852,200,166);base.restore()
      base.save();base.globalCompositeOperation='destination-in'
      base.beginPath();base.ellipse(529,934,97,78,0,0,Math.PI*2);base.fill();base.restore()
      break
    case 10:
      layer('crest',1,[896,846],[829,811,137,75],
        'M846 861C835 844 851 819 872 821C907 819 934 867 948 823C966 847 945 877 906 855C883 838 860 848 872 870Q854 875 846 861Z',undefined,
        ['M841 870L870 821L932 821L958 855V884H841Z',[867,942,70,42]])
      // Complete the drop behind the white curl all the way to the tip.
      base.save();base.globalCompositeOperation='source-atop'
      base.clip(new Path2D('M830 883L837 840Q874 810 925 822L962 838L966 883Z'))
      base.drawImage(atlas,855,881,94,32,830,805,140,80)
      base.restore()
      break
    case 11:
      layer('tail',1,[1368,898],[1303,818,144,156],'M1307 816H1447V900L1392 900H1340L1310 859Z',[18,19,1230,934])
      break
  }
  return {body,joints}
}
export function animateParts(c:CanvasRenderingContext2D,parts:ReturnType<typeof spiritParts>,
  t:number,cycle:number,hit:number,charge:boolean,vanish:number){
  const pulse=Math.sin(t*4),swing=Math.sin(t*6)
  c.save();c.scale(130/unit,130/unit)
  function draw(layer:Layer){
    const {sign:s,pose,pivot:[px,py]}=layer
    let angle=0,lift=0,stretch=1
    switch(pose){
      case 'foot':angle=s*cycle*.32;lift=Math.max(0,s*cycle)*10;break
      case 'tassel':angle=.35*swing-.25*hit;break
      case 'handle':angle=.045*pulse+.075*cycle;stretch=1-.11*hit;break
      case 'rice':lift=1.5*pulse+Math.abs(cycle)*2.4;break
      case 'tie':angle=.09*swing+.18*cycle+(charge?.1:0);break
      case 'stamp':angle=.05*cycle;stretch=1+.06*pulse-.24*hit;break
      case 'shell':angle=s*(.045*pulse+.095*cycle+.1*hit);break
      case 'claw':angle=s*(.13*pulse+.23*cycle+(charge?-.32:0)+.21*hit);break
      case 'leg':angle=s*.18*cycle;lift=Math.max(0,s*cycle)*7;break
      case 'crest':angle=.1*swing+.08*cycle;lift=3*pulse;break
      case 'tail':angle=.18*pulse+.22*cycle-.25*hit;break
    }
    c.save();c.translate(px,py-lift);c.rotate(angle+s*vanish*.65);c.scale(1,stretch)
    c.drawImage(layer.face,layer.x,layer.y);c.restore()
  }
  for(const j of parts.joints)if(!j.front)draw(j)
  c.drawImage(parts.body,0,0)
  for(const j of parts.joints)if(j.front)draw(j)
  c.restore()
}
