// Stamp at print time, before the joints are cut. Grain follows each piece.
export function spiritPaper(c:CanvasRenderingContext2D,shell=false){
  const {width:w,height:h}=c.canvas
  let seed=3487
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  c.save()
  c.globalCompositeOperation='source-atop'
  if(shell){
    // Preserve the original folds and eyes, with darker terracotta in the flutes.
    const print=c.getImageData(0,0,w,h),d=print.data
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue
      d[i]=d[i]*1.12-59
      d[i+1]=d[i+1]*1.29-142
      d[i+2]=d[i+2]*1.16-73
    }
    c.putImageData(print,0,0)
  }
  const scale=w/362
  c.scale(scale,scale)
  for(let i=0;i<5200;i++){
    const x=rand()*362,y=rand()*362
    c.fillStyle=rand()<.5?'#4929191c':'#ffefcd28'
    const r=rand()*3+.7
    c.fillRect(x,y,r,r*.8)
    if(i%6===0){
      const dx=rand()*18-9,dy=rand()*18-9
      c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.lineTo(x+1.8,y);c.fill()
    }
  }
  c.restore()
}

const stock=new WeakMap<HTMLImageElement,HTMLCanvasElement>()
export function spiritSheet(atlas:HTMLImageElement){
  const cached=stock.get(atlas)
  if(cached)return cached
  const sheet=document.createElement('canvas'),cell=document.createElement('canvas')
  const size=atlas.naturalWidth/4
  sheet.width=atlas.naturalWidth;sheet.height=atlas.naturalHeight
  cell.width=cell.height=size
  const g=cell.getContext('2d')!,out=sheet.getContext('2d')!
  for(let i=0;i<12;i++){
    const x=i%4*size,y=Math.floor(i/4)*size
    g.clearRect(0,0,size,size)
    g.drawImage(atlas,x,y,size,size,0,0,size,size)
    spiritPaper(g,i===8)
    out.drawImage(cell,x,y)
  }
  stock.set(atlas,sheet)
  return sheet
}
