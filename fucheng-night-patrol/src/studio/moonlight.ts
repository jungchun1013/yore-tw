// The paper stage, enemy cutouts and the performer are separate prints.
// Colour the scenery once, before drawing pickups, warnings or the HUD.
import {hash,type C} from '../render/kit'
import {W,H} from './rules'
import {puppet,type Pose} from '../theatre/puppet'

function sheet(w:number,h=w){
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  return cv.getContext('2d')!
}

function pool(tint:string,peak:number,shoulder:number){
  const g=sheet(128),fade=g.createRadialGradient(64,64,0,64,64,64)
  for(const [at,a] of [[0,peak],[.33,peak*.8],[.55,shoulder],[.78,shoulder*.22],[1,0]]){
    fade.addColorStop(at,'rgba('+tint+','+a+')')
  }
  g.fillStyle=fade;g.fillRect(0,0,128,128)
  return g.canvas
}
const lamp=pool('255,203,115',.38,.14)
const violet=pool('29,11,46',.62*.7,.31*.7)
const cream=pool('249,238,202',.265,.125)

// Restrict light to the glass, retaining the printed mullions and grain.
function windows(p:Uint8ClampedArray,width:number,x:number,y:number,w:number,h:number,darkGlass=false){
  const scale=width/W
  for(let v=y*scale;v<(y+h)*scale;v++)for(let u=x*scale;u<(x+w)*scale;u++){
    const i=(v*width+u)*4
    const light=darkGlass?(54-p[i+1])/18:(p[i+1]-89)/23
    const a=Math.min(1,Math.max(0,light))*.9
    p[i]=p[i]*(1-a)+a*248
    p[i+1]=p[i+1]*(1-a)+a*198
    p[i+2]=p[i+2]*(1-a)+a*122
  }
}

export function nightBoard(cv:HTMLCanvasElement,stage:number){
  const {width:w,height:h}=cv,c=cv.getContext('2d')!
  const plate=c.getImageData(0,0,w,h),p=plate.data
  // Same indigo wash as the lighting study. Gains account for different
  // ground colours and keep mean scene Y' close to half the daylight print.
  const gain=[1.209,1.165,1.239][stage],scale=w/W
  for(let y=0;y<h;y++){
    const row=1-.36*(y/h-.57)**2
    for(let x=0,i=4*y*w;x<w;x++,i+=4){
      const r=p[i],v=p[i+1],b=p[i+2]
      // The round sun in the Anping print becomes a paper moon. Colour
      // only the sunlit area, retaining the hills that cross its base.
      if(stage===2&&y<80*scale&&r-v>42&&
        (x-330*scale)**2+(y-65*scale)**2 < (34*scale)**2){
        const grain=(v-154)*.78
        p[i]=250+grain;p[i+1]=219+grain;p[i+2]=159+grain
        continue
      }
      const edge=gain*(row-.46*(x/w-.5)**2)
      const sky=stage===2&&y<85*h/H&&r>203&&v>175&&b>133
        ?Math.max(0,1-y/(76*h/H)):0
      const red=6+.405*r-.15*v+.075*Math.max(0,r-v-30)-sky*52
      const green=10+.374*v+.028*b+.09*Math.max(0,v-b)-sky*59
      const blue=24+.12*v+.36*b+.045*r-sky*65
      const luma=.2126*red+.7152*green+.0722*blue
      p[i]=edge*(luma+1.08*(red-luma))
      p[i+1]=edge*(luma+1.08*(green-luma))
      p[i+2]=edge*(luma+1.08*(blue-luma))
    }
  }
  if(stage===0){
    for(const x of [301,779])windows(p,w,x-17,23,34,30)
  }else if(stage===2){
    windows(p,w,870,18,37,6,true)
    for(const x of [749,787,825,864])windows(p,w,x,93,13,16,true)
  }
  c.putImageData(plate,0,0)
  c.save()
  if(stage===0)for(const x of [301,779])c.drawImage(lamp,x-50,-13,100,100)
  if(stage===1)courtLights(c,w)
  if(stage===2){
    c.drawImage(lamp,858,-2,60,45)
    for(let i=0;i<70;i++){
      const x=80+hash(i,72)*900,y=hash(i,13)*49
      if((x>642&&x<745)||(x>857&&x<918)||Math.hypot(x-330,y-65)<39)continue
      c.fillStyle=i%3?'#ffe8b967':'#f9efe292'
      c.fillRect(x,y,1.2,1.2)
    }
  }
  c.restore()
}

// Stamp a neutral three-percent shade only onto the pigment, leaving all
// transparent edges intact. Called once per limb, never in the frame loop.
export function nightInk(canvas:HTMLCanvasElement){
  const g=canvas.getContext('2d')!
  g.save();g.resetTransform()
  g.globalCompositeOperation='source-atop'
  g.fillStyle='rgba(0,0,0,.03)'
  g.fillRect(0,0,canvas.width,canvas.height)
  g.restore()
}

export function enemyPool(c:C,x:number,y:number,size:number){
  const r=size*.72
  c.drawImage(violet,x-r,y-r-5,2*r,2*r)
}

// Broken lines of chalk, fixed in the stamp so they never flicker in motion.
const chalk=sheet(144,42)
for(let j=0;j<3;j++){
  const left=[18,7,26][j],end=[117,137,123][j]
  chalk.fillStyle=['#080a1e','#0f162c','#182641'][j]
  for(let i=left;i<end;i++){
    const pressure=Math.sin(Math.PI*(i-left)/(end-left))
    const y=13+j*8-i*.024+1.7*Math.sin(i*.052+j)
    chalk.globalAlpha=(.21+.57*hash(i,j))*(.62+.38*pressure)
    chalk.fillRect(i,y+hash(i+5,j)*3,1.6,1+3*pressure+hash(i,j)*3)
    chalk.fillRect(i,y-2+hash(i+7,j)*10,1.3,1.3)
  }
}
export function footing(c:C,x:number,y:number,width:number,alpha=1){
  c.save();c.globalAlpha*=alpha
  c.drawImage(chalk.canvas,x-width/2,y-width*7/48,width,width*14/48)
  c.restore()
}

const actor=sheet(384)
export function moonHero(c:C,id:string,image:HTMLImageElement,x:number,y:number,h:number,t:number,pose:Pose){
  // Flatten the moving paper limbs for one rim light along the outer contour.
  actor.resetTransform();actor.clearRect(0,0,384,384)
  actor.setTransform(3,0,0,3,192,303)
  actor.imageSmoothingQuality='high'
  puppet(actor,id,image,0,0,81,t,pose)
  const scale=h/81
  c.save()
  c.globalAlpha=.7
  c.drawImage(cream,x-55*scale,y-101*scale,110*scale,122*scale)
  c.globalAlpha=1
  c.shadowColor='rgba(255,237,181,.62)' // #FFEDB5
  c.shadowBlur=7*scale*c.getTransform().a
  c.drawImage(actor.canvas,x-64*scale,y-101*scale,128*scale,128*scale)
  c.restore()
}

function courtLights(g:C,w:number){
 const tau=2*Math.PI,{min,max,abs,sin,cos}=Math,starPool=lamp
 const amp=(v:number,a:number,b:number)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
 g.save();g.setTransform(w/1280,0,0,w/1280,0,0)
 for(const x of [576,588,600,672,684,696]){
   g.drawImage(starPool,x-18,66,44,48)
   const glass=g.createLinearGradient(x,82,x,98)
   glass.addColorStop(0,'rgba(248,177,89,.67)')
   glass.addColorStop(1,'rgba(255,224,156,.77)')
   g.fillStyle=glass;g.fillRect(x,82,8.3,15.4)
 }
 // Each neighbouring pair shares the uplight in the gap. The two
 // end lights complete the row. Leave the nine carved faces in shadow.
 const spacing=45,waterline=206
 const uplight=sheet(128,112).canvas,gl=uplight.getContext('2d')!
 const beam=gl.createImageData(128,112)
 for(let v=0;v<112;v++)for(let u=0;u<128;u++){
   const x=(u+.5)/2-32,above=51-(v+.5)/2
   const height=max(0,above),width=3.1+.42*height
   // Narrow at the lamp, spreading gently up the sides of the stelae.
   const fall=1-amp(height,0,49)
   const fan=.61*fall*(1-amp(abs(x)/width,.12,1))*amp(above,-.7,1)
   const spill=.19*fall*max(0,1-Math.hypot(x/(7+height*.56),min(0,above)/4.1))**2
   const core=.66*max(0,1-Math.hypot(x/3.2,above/2.2))**1.4
   const k=4*(u+128*v)
   beam.data[k]=255;beam.data[k+1]=175+42*core;beam.data[k+2]=86+59*core
   beam.data[k+3]=255*min(.94,fan+spill+core)
 }
 gl.putImageData(beam,0,0)
 g.save()
 g.globalCompositeOperation='screen'
 for(let j=-4.5;j<=4.5;j++){
   const x=640+spacing*j
   g.globalAlpha=1-.034*abs(j)
   g.drawImage(uplight,x-32,waterline-51,64,56)
   // Short paper slivers reflect each lateral light in the pond below it.
   const depth=23-abs(j)*2.45
   for(let k=0;k<6;k++){
     const t=k/6,a=13.43*j+4.7*k
     const y=waterline+5+depth*t+.53*sin(a),dx=(1.3+4.2*t)*sin(a*.77)
     const len=(8-3*t)*(1+.39*cos(a))
     g.fillStyle='rgba(255,201,111,'+((.5-.46*t)*(.81+.19*cos(7*a)))+')'
     g.beginPath()
     g.moveTo(x+dx-len*.56,y+.25)
     g.lineTo(x+dx+len*.43,y-.12)
     g.lineTo(x+dx+len*.55,y+.76)
     g.lineTo(x+dx-len*.31,y+1.12)
     g.closePath();g.fill()
   }
 }
 g.restore()
 for(let j=0;j<62;j++){
   const x=144+(j*257.41)%986,y=2+(j*71.87)%74
   if(y>17+Math.min(x-146,1116-x)*.123||x>539&&x<740&&y>33)continue
   g.fillStyle='rgba(243,229,191,'+(.18+.38*(.5+.5*cos(j*37)))+')'
   g.beginPath();g.arc(x,y,.39+.6*(.5+.5*sin(j*40)),0,tau);g.fill()
 }
 g.restore()
}
