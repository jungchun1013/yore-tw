// Transfer the scanned paper to another set of inks. Keep local grain and
// edge alpha. Only the opacity of the finished separation changes while playing.
type RGB=[number,number,number]
type Ramp=[RGB,RGB,RGB]
const tile:Ramp=[[20,26,47],[49,66,102],[127,162,179]]
const brick:Ramp=[[46,28,50],[107,60,70],[208,137,113]]
const lime:Ramp=[[27,31,55],[85,91,124],[187,175,163]]
const green:Ramp=[[14,35,52],[38,89,96],[144,159,129]]
const quay:Ramp=[[20,28,48],[101,75,87],[213,178,137]]
const river:Ramp=[[9,29,50],[32,86,110],[106,154,162]]
const roofSun:Ramp=[[35,32,44],[92,99,129],[215,213,192]]
const claySun:Ramp=[[63,33,29],[172,76,48],[255,205,148]]
const limeSun:Ramp=[[63,41,39],[164,118,81],[255,248,220]]
const leafSun:Ramp=[[32,57,46],[79,127,94],[202,218,155]]
const waterSun:Ramp=[[23,58,68],[80,141,151],[182,221,202]]
function ink(c:CanvasRenderingContext2D,night:boolean,harbour:boolean){
  const pixels=c.getImageData(0,0,c.canvas.width,c.canvas.height)
  const d=pixels.data
  for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue
    const r=d[i],g=d[i+1],b=d[i+2]
    const cool=b>r-3&&b>g-5
    const colors=harbour?(cool?(night?river:waterSun):(night?quay:limeSun)):
      cool?(night?tile:roofSun):g>r-5&&g>b+3?(night?green:leafSun):
      r-g>54&&g<156?(night?brick:claySun):(night?lime:limeSun)
    const value=(r*.28+g*.54+b*.18)/128
    const lo=value<1?0:1
    for(let k=0;k<3;k++){
      const v=colors[lo][k]+(value-lo)*(colors[lo+1][k]-colors[lo][k])
      const coverage=night?.84:harbour&&cool?.75:.34
      d[i+k]+=coverage*(v-d[i+k])
    }
  }
  c.putImageData(pixels,0,0)
}
export function reprint(source:HTMLCanvasElement,top:number){
  const harbour=source.id==='quay'
  for(const night of [true,false]){
    const id=source.id+(night?'Night':'Day')
    const layer=document.getElementById(id) as HTMLCanvasElement??document.createElement('canvas')
    layer.id=id
    layer.className='inkPlate'
    layer.width=Math.round(source.width/2)
    layer.height=Math.round(source.height/2)
    layer.style.cssText='top:'+top+'px;opacity:var('+(night?'--nightfall':'--daytime')+',0)'
    const c=layer.getContext('2d')!
    c.drawImage(source,0,0,layer.width,layer.height)
    ink(c,night,harbour)
    source.after(layer)
  }
}
