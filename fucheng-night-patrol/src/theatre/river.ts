import {shortMotion} from './puppet'
type C=CanvasRenderingContext2D
const tau=Math.PI*2
const patches=[
 [172,892,1.05,0],[234,886,.59,1],[184,867,.68,1],[267,907,.63,1],[99,928,.68,1],[337,826,.55,1],
 [535,937,.7,1],[573,927,.55,1],[672,862,.65,1],[742,850,.83,0],[771,865,.62,1],[854,932,.8,1],[807,918,.69,1],
 [1095,936,.65,1],[1126,927,.71,1],[1201,880,1.12,0],[1237,893,.69,1],[1158,862,.61,1],
 [1368,922,.57,1],[1324,935,.65,1],[1546,861,.67,1],[1609,922,.9,0],[1646,902,.68,1],[1577,907,.64,1],
 [1748,844,.8,0],[1712,865,.55,1],[1780,857,.65,1],[1811,910,.78,1],[1864,925,.72,1],
 [2083,938,.64,1],[2171,865,.81,0],[2147,844,.55,1],[2132,877,.65,1],[2174,936,.63,1]
]
const sakuraPink=['#ffd1cc','#ffb7ba','#ffdbd3','#ffc4c0','#ffb5b1']
function petal(c:C,shade:string){
 // Rounded shoulders and a V cut at the tip, with water between adjacent petals.
 c.beginPath();c.moveTo(0,0)
 c.bezierCurveTo(-4.4,-4,-10.9,-15.2,-2.5,-16.5)
 c.lineTo(0,-13.4);c.lineTo(2.5,-16.5)
 c.bezierCurveTo(10.7,-15.5,4.6,-4,0,0)
 c.fillStyle=shade;c.fill()
 c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-4,-4,-3.2,-9)
 c.lineTo(0,-6);c.lineTo(2.6,-9);c.quadraticCurveTo(3,-4,0,0)
 c.fillStyle='#ef788b88';c.fill()
}
function sakura(c:C){
 for(const shade of sakuraPink){
   petal(c,shade)
   c.rotate(tau/5)
 }
 c.beginPath();c.arc(0,0,2.8,0,tau);c.fillStyle='#d86876';c.fill()
 for(let i=0;i<5;i++){
   c.fillStyle='#ffefaf';c.fillRect(-.42,-5,.84,5)
   c.beginPath();c.arc(0,-5,1.15,0,tau);c.fillStyle='#ffd06b';c.fill()
   c.rotate(tau/5)
 }
}
function river(c:C,t:number,unit:number){
 // Position follows the quay, but the cutouts keep their proportions at any river height.
 const aspect=c.canvas.width/2226*.74/unit
 for(const [i,[x,y,r,solo]] of patches.entries()){
   const seed=1.89*i,swirl=t*.78+seed,dx=t*(4.3+Math.sin(seed)*1.2)+Math.sin(swirl)*3
   const px=(x+dx+24)%2274-24
   // Fade under the two boats, using the same repeat as the quay.
   const u=((px*c.canvas.width/2226-1130)/unit+1163)%1480
   const dist=Math.min(Math.abs((u+1480)%1480-377)-150,Math.abs((u+1480)%1480-1163)-105)
   c.save()
   if(y<865)c.globalAlpha=Math.max(0,Math.min(1,dist/33))
   c.translate(px,y+Math.sin(swirl)*2.5+Math.cos(seed+t*1.27))
   c.scale(r,r*aspect)
   c.fillStyle='#172e4040';c.beginPath();c.ellipse(0,1.4,solo?7.4:14,solo?2.8:10,0,0,tau);c.fill()
   if(!solo){
     const k=.5+.5*Math.sin(swirl*1.5)
     c.fillStyle='rgba(255,208,167,'+(.19+k*.21)+')'
     c.beginPath();c.ellipse(-9,7.5,12+k*7,.86,0,0,tau);c.fill()
     c.beginPath();c.ellipse(12,-5.4,8+4*(1-k),.68,0,0,tau);c.fill()
   }
   // Keep the five-petal silhouette legible even when the river band is shallow.
   c.scale(1,(solo ? .68 : .84)+.025*Math.sin(t*1.2+seed))
   c.rotate(seed+.38*Math.sin(swirl)+t*(i%2?-.155:.135))
   if(solo){c.translate(0,8);petal(c,sakuraPink[i%sakuraPink.length])}
   else sakura(c)
   c.restore()
 }
}

let frame=0
export function riverFlowers(wake:HTMLCanvasElement,unit:number){
  cancelAnimationFrame(frame)
  let cv=document.querySelector<HTMLCanvasElement>('#petals')
  if(!cv){
    cv=document.createElement('canvas')
    cv.id='petals'
    wake.after(cv)
  }
  cv.width=wake.width
  cv.height=wake.height
  cv.style.cssText=wake.style.cssText
  const c=cv.getContext('2d')!
  const app=document.getElementById('app')!
  let last=-Infinity
  function paint(time:number){
    if(app.dataset.scene!=='market')return
    if(time-last>50&&(last===-Infinity||!shortMotion.matches)){
      last=time
      if(!document.hidden&&cv!.offsetWidth&&!document.querySelector('#night[open]')){
        c.resetTransform()
        c.clearRect(0,0,c.canvas.width,c.canvas.height)
        c.scale(c.canvas.width/2226,unit/.74)
        c.translate(0,-730)
        river(c,time/1000,unit)
      }
    }
    frame=requestAnimationFrame(paint)
  }
  paint(performance.now())
}
