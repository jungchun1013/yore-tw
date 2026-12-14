// Separate both complete lash outlines, sclerae and irises before the head
// is turned. All three sheets share the original head's registration.
export function mikoEyes(head:HTMLCanvasElement,sitting:boolean){
  const {width:w,height:h}=head
  const layer=()=>{const el=document.createElement('canvas');el.width=w;el.height=h;return el}
  const base=head.getContext('2d')!,open=layer(),closed=layer()
  const mask=open.getContext('2d')!,lid=closed.getContext('2d')!
  for(const c of [mask,lid])c.scale(w/(sitting?400:330),h/(sitting?511:431))
  mask.fill(new Path2D(sitting?
    'M103 226L112 226Q133 214 160 226L175 244L165 264L144 269L125 264L108 244Z M214 246Q224 211 270 225L282 227L276 244L260 264L241 268L222 263Z':
    'M83 182L91 183Q110 172 132 185L141 199L132 214L116 219L99 215L89 197Z M173 199Q185 172 219 181L232 185L223 201L213 214L195 220L179 214Z'))
  const src=base.getImageData(0,0,w,h),skin=src.data.slice(),holes=mask.getImageData(0,0,w,h)
  const ids:number[]=[]
  for(let i=0;i<skin.length;i+=4)if(holes.data[i+3]){
    ids.push(i)
    holes.data.set(src.data.subarray(i,i+4),i)
  }
  mask.putImageData(holes,0,0)
  // Reconstruct the entire hidden face once from its own paper. Propagate
  // the colour of the surrounding skin inward, retaining cheek shading.
  const pitch=w*4
  for(const i of ids){
    const x=i/4%w,y=Math.floor(i/pitch)
    const j=(Math.round(h*(sitting?.48:.46))+y%8-4)*pitch+4*(Math.round(w*(sitting?.49:.47))+x%11-5)
    for(let k=0;k<3;k++)skin[i+k]=skin[j+k]
  }
  for(let n=0;n<150;n++)for(const i of ids)for(let j=i;j<i+3;j++)
    skin[j]=(skin[j-4]+skin[j+4]+skin[j-pitch]+skin[j+pitch])/4
  for(const i of ids){
    const j=Math.round((sitting?.48:.46)*h)*pitch+4*Math.round(w*(sitting?.49:.47))+(i%44-20)+((i/4%7)-3)*pitch
    const fibre=(src.data[j+1]-src.data[j+5])*.55
    for(let k=0;k<3;k++)src.data[i+k]=skin[i+k]+fibre
  }
  base.putImageData(src,0,0)
  lid.fillStyle='#603430'
  for(const x of sitting?[144,242]:[115,197]){
    lid.save();lid.translate(x,sitting?248:202)
    lid.fill(new Path2D('M-19 4Q-1 -16 19 4Q20 7 17 6Q0 -7 -17 6Q-20 7 -19 4Z'))
    lid.restore()
  }
  return [open,closed]
}
