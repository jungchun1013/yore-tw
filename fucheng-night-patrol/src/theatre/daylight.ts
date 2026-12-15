import {streetLight} from './lightCycle'
import {headroom,hayashiPrint} from './scenery'
import {streets,type District} from './maps'
import {shortMotion} from './puppet'

const choices={auto:'循環',day:'白天',dusk:'黃昏',night:'夜晚'}
const key='fucheng.street.light'
type Mode=keyof typeof choices
let mode:Mode='auto'
try{
  const value=new URLSearchParams(location.search).get('light')||localStorage.getItem(key)
  if(value&&Object.prototype.hasOwnProperty.call(choices,value))mode=value as Mode
}catch{/* local only */}
export const lightName=()=>choices[mode]
export function nextLight(){
  const list=Object.keys(choices) as Mode[]
  mode=list[(list.indexOf(mode)+1)%list.length]
  try{localStorage.setItem(key,mode)}catch{/* local only */}
  paint()
}

const smooth=(v:number)=>v<=0?0:v>=1?1:v*v*(3-2*v)
let seconds=0
let root:HTMLElement
let lamps:HTMLCanvasElement[]=[]
function paint(){
  if(!root)return
  const {dark,day}=mode==='auto'?streetLight(seconds):{dark:Number(mode==='night'),day:Number(mode==='day')}
  root.dataset.light=dark===1?'night':day===1?'day':'dusk'
  root.classList.toggle('darkSky',dark>.5)
  root.style.setProperty('--nightfall',dark.toFixed(3))
  root.style.setProperty('--daytime',day.toFixed(3))
  // Bring out the cool sky as the first windows light, before full night.
  const blue=smooth((dark-.06)/.42)*smooth((1-dark)/.32)
  root.style.setProperty('--blue-hour',blue.toFixed(3))
  lamps.forEach((lamp,i)=>lamp.style.opacity=String(smooth((dark-.10-i*.065)*4)))
}
export function clock(app:HTMLElement){
  root=app
  paint()
  let last=performance.now()
  setInterval(()=>{
    const now=performance.now()
    if(!document.hidden&&!shortMotion.matches&&mode==='auto'&&!document.querySelector('#night[open]')){
      seconds+=Math.min(.4,(now-last)/1000)
      paint()
    }
    last=now
  },180)
}

// Pick up the original panes from the same painted sheet as the façades.
// Bounds are in street coordinates, relative to each building's centre foot.
const panes:Record<string,number[]>={
  museum:[230,169,50],hall:[193,74,44],stoneLantern:[18,52,33],
  'rice-shop':[69,213,156],'herbal-shop':[78,190,38],'brick-townhouse':[71,195,143],
  'narrow-oden':[29,164,136],shophouse:[64,213,174],woodhouse:[77,197,147],
  'market-shop':[69,63,43],'pastry-shop':[68,187,148]
}
export function lightStreet(source:HTMLCanvasElement,scene:District){
  lamps.forEach(el=>el.remove())
  lamps=[]
  for(const [id,x,h,y=0] of streets[scene]){
    const store=id==='hayashi'
    if(!store&&!panes[id])continue
    const [r,top,bottom]=store?[h/2,h,0]:panes[id]
    const lamp=document.createElement('canvas')
    lamp.className='lamplight'
    lamp.width=r*2;lamp.height=top-bottom
    lamp.style.cssText='left:'+(x-r)+'px;top:'+(y-top)+'px'
    const c=lamp.getContext('2d')!
    if(store){
      lamp.style.filter='none'
      c.drawImage(hayashiPrint(),0,0,lamp.width,lamp.height)
    }else c.drawImage(source,(x-r)*2,(headroom+y-top)*2,4*r,2*lamp.height,0,0,2*r,lamp.height)
    const paper=c.getImageData(0,0,2*r,lamp.height)
    const d=paper.data
    for(let i=0;i<d.length;i+=4){
      const [red,g,b]=[d[i],d[i+1],d[i+2]]
      const dx=Math.abs((i/4)%lamp.width-r),dy=top-Math.floor(i/4/lamp.width)
      if(store){
        // Keep the same thin-paper shadows as the museum. Let the teal
        // panes transmit light, leaving the rails and mullions opaque.
        const u=dx/h,v=dy/h
        const lit=v<.18 ? u<.14 : v>.75 ? false : v>.56 ? u<.12 :
          v>.4 ? u>.21 : u<.12
        const glass=lit?smooth((Math.min(g,b)-red-3)/22)*(.48+g/195):0
        const entry=v>.19&&v<.235&&u<.15?smooth((g-124)/110):0
        d[i]=red*.51+glass*241+entry*124
        d[i+1]=g*.46+6+glass*165+entry*105
        d[i+2]=b*.46+36+glass*62+entry*45
        continue
      }
      const pane=id==='shophouse'?dx>14:
        id==='rice-shop'?dx>15:
        id==='market-shop'?dx>28:
        id==='herbal-shop'?dy>115||dx>40:
        id==='museum'?dx<24&&dy<126||dx>80&&dy<82||Math.abs(dx-124)<8&&dy>113&&dy<128:
        id==='hall'?dx>55||dy>57:true
      const glass=pane&&id!=='pastry-shop'&&id!=='brick-townhouse'&&red>212&&g>162&&g-b>27&&red-g<54
      const unlit=(id==='brick-townhouse'||id==='pastry-shop')&&b<139&&b>red&&b>=g
      if(!glass&&!unlit){d[i+3]=0;continue}
      d[i]=255;d[i+1]=unlit?181+g*.34:g+14;d[i+2]=unlit?112:b*.91
      d[i+3]*=unlit?.76:.92
    }
    c.putImageData(paper,0,0)
    document.getElementById('shopsNight')!.after(lamp)
    lamps.push(lamp)
  }
  paint()
}
