import {mikoEyes} from './mikoEyes'

// Pin locations are in the standing master. The seated print has the same
// hair and bow translated onto a wider sheet.
export function mikoParts(sheet:HTMLCanvasElement,sitting:boolean){
  const {width:w,height:h}=sheet
  const make=()=>{
    const layer=document.createElement('canvas')
    layer.width=w;layer.height=h
    return layer.getContext('2d')!
  }
  const base=sheet.getContext('2d')!
  const sx=w/(sitting?400:330),sy=h/(sitting?511:431)
  const kx=sitting?1.20:1,ky=sitting?1.225:1
  const ox=sitting?1:0,oy=sitting?3:0
  const mask=make(),pixels=base.getImageData(0,0,w,h)
  const data=pixels.data
  // The standing WebP already contains the approved proof's iris ink.
  if(sitting){
    for(const cx of [146,242]){
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const r=Math.hypot((x+.5)/sx-cx,(y+.5)/sy-248)
        if(r>20.4)continue
        const i=(y*w+x)*4
        if(data[i]>173&&r<10)continue
        const f=Math.min(1,Math.max(0,(data[i+2]-data[i]-4)/28))
        data[i]+=12*f;data[i+1]+=14*f;data[i+2]+=19*f
      }
    }
  }
  // Move the actual printed fibres into the upper sheet. The lower sheet
  // continues beneath each cut with matching paper from the same print.
  const print=data.slice()
  function take(path:string,x:number,y:number,stock:'hair'|'fringe'|'edge'){
    const layer=make(),part=layer.createImageData(w,h)
    mask.resetTransform()
    mask.clearRect(0,0,w,h)
    mask.setTransform(sx*kx,0,0,sy*ky,sx*ox,sy*oy)
    mask.fill(new Path2D(path))
    const area=mask.getImageData(0,0,w,h).data
    for(let i=0;i<data.length;i+=4){
      if(area[i+3]<128||!data[i+3])continue
      const u=((i/4%w+.5)/sx-ox)/kx,v=((Math.floor(i/4/w)+.5)/sy-oy)/ky
      if(stock==='hair'&&data[i]<data[i+2]+12)continue
      if(stock==='fringe'&&data[i]>data[i+2]+14)continue
      part.data.set(data.subarray(i,i+4),i)
      if(stock==='edge'){
        data[i+3]=0
        for(const delta of [-4,4,-4*w,4*w,-8,8,-8*w,8*w]){
          const j=i+delta
          if(area[j+3]<128&&data[j+3]>220&&data[j]<data[j+2]){
            data.set(data.subarray(j,j+4),i);break
          }
        }
        continue
      }
      const skin=stock==='fringe'&&v>125
      const tx=skin?150+u%10:130+u%33,ty=skin?189+v%17:85+v%25
      const j=(Math.floor((ty*ky+oy)*sy)*w+Math.floor((tx*kx+ox)*sx))*4
      data.set(print.subarray(j,j+4),i)
      if(skin){data[i]*=.94;data[i+1]*=.92;data[i+2]*=.92}
    }
    layer.putImageData(part,0,0)
    return {sheet:layer.canvas,x:(x*kx+ox)*sx/1.5,y:(y*ky+oy)*sy/1.5}
  }
  const locks=[
    take('M0 171H26Q47 140 68 144Q42 178 44 191L23 241H0Z',34,169,'edge'),
    take('M295 176Q291 207 302 211L300 252H330V185Z',298,190,'edge')
  ]
  const fringe=take('M122 116Q139 78 180 80L176 127 184 187H135L119 155Z',151,91,'fringe')
  const tassels=[
    take('M247 156L258 154 269 160 273 211H242Z',258,156,'hair'),
    take('M273 163H290L301 211H272Z',283,164,'hair')
  ]
  base.putImageData(pixels,0,0)
  // Switch the complete eye sheet at blink time. With both eyes open
  // no skin patch or extra coat of translucent ink is composited.
  const open=make()
  open.drawImage(sheet,0,0)
  const [,closed]=mikoEyes(sheet,sitting)
  return {locks,fringe,tassels,open:open.canvas,closed}
}
