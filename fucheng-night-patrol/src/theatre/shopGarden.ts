// Storefront prints in native master coordinates. Pots, wall and trellis stay fixed.
type Patch={name:string,box:[number,number,number,number],pin:[number,number],shape:string}
const greens:Record<string,Patch[]>={
  shophouse:[
    {name:'花藤',box:[70,266,222,210],pin:[111,472],
      shape:'M110 475L100 453L74 456L79 410L87 402L78 373L89 360L76 341L107 308L130 290L157 287L175 271L205 275L223 291L245 273L292 302L265 312L242 329L225 315L201 340L175 339L165 370L140 382L158 404L145 408L158 446L140 439L133 457L118 453L117 475Z'},
    {name:'青花盆栽',box:[294,405,137,102],pin:[360,504],
      shape:'M347 505L300 488L319 470L298 440L339 446L352 407L372 434L422 405L416 453L431 475L369 506Z'}
  ],
  woodhouse:[
    {name:'翠竹',box:[5,303,108,186],pin:[65,487],
      shape:'M59 487L53 470L16 472L28 413L8 422L16 394L8 349L28 340L11 341L52 303L105 304L111 352L96 349L113 385L102 396L112 425L98 420L109 467L83 453L70 487Z'},
    {name:'白菊',box:[326,411,130,99],pin:[388,503],
      shape:'M328 506L332 454L353 440L356 419L393 416L413 414L439 429L455 500L408 493L396 509L371 501Z'}
  ]
}
type Print={wall:HTMLCanvasElement,plants:{piece:HTMLCanvasElement,patch:Patch}[]}
const cutouts=new WeakMap<HTMLImageElement,Print>()
function separate(im:HTMLImageElement,patches:Patch[]){
  const wall=document.createElement('canvas')
  wall.width=im.naturalWidth;wall.height=im.naturalHeight
  const base=wall.getContext('2d',{willReadFrequently:true})!
  base.drawImage(im,0,0)
  const plants=patches.map(patch=>{
    const [l,t,w,h]=patch.box
    const piece=document.createElement('canvas')
    piece.width=w;piece.height=h
    const g=piece.getContext('2d')!
    g.translate(-l,-t);g.clip(new Path2D(patch.shape));g.drawImage(im,0,0)
    const ink=g.getImageData(0,0,w,h)
    const backing=base.getImageData(l,t,w,h)
    const d=ink.data,b=backing.data
    const removed=new Uint8Array(w*h)
    for(let i=0;i<removed.length;i++){
      const k=i*4,r=d[k],green=d[k+1],blue=d[k+2]
      const leaf=green>blue+17&&green>=r*.76&&r>blue+10
      const petals=patch.name==='花藤'&&r>165&&r-green>42&&blue>green*.67||
        patch.name==='白菊'&&r>203&&green>150&&blue>100&&r-blue<115
      if(d[k+3]>15&&(leaf||petals))removed[i]=1
      else d[k+3]=0
    }
    // Extend printed wall horizontally behind each leaf. Outboard foliage
    // over transparent sky leaves the original neighbouring building visible.
    for(let i=0;i<removed.length;i++)if(removed[i]){
      const col=i%w
      let sample=-1
      for(let dx=1;dx<w;dx++){
        if(col>=dx&&!removed[i-dx]){sample=i-dx;break}
        if(col+dx<w&&!removed[i+dx]){sample=i+dx;break}
      }
      if(sample<0||l+col>=im.width-15||col+l<32)b[4*i+3]=0
      else b.copyWithin(4*i,4*sample,4*sample+4)
    }
    base.putImageData(backing,l,t);g.putImageData(ink,0,0)
    return {piece,patch}
  })
  const layers={wall,plants}
  cutouts.set(im,layers)
  return layers
}
export function gardenPrint(key:string,im:HTMLImageElement){
  if(greens[key])return cutouts.get(im)??separate(im,greens[key])
}
export function plantLayers(anchor:Element,key:string,im:HTMLImageElement,x:number,h:number,y=0){
  const print=gardenPrint(key,im)
  if(!print)return
  const scale=h/im.naturalHeight
  for(const {piece,patch} of print.plants){
    const [l,t,w,d]=patch.box
    piece.className='shopPlant'
    piece.dataset.plant=patch.name
    Object.assign(piece.style,{
      left:x+(l-im.width/2)*scale+'px',top:y-h+t*scale+'px',
      width:w*scale+'px',height:d*scale+'px',
      transformOrigin:(patch.pin[0]-l)*scale+'px '+(patch.pin[1]-t)*scale+'px'
    })
    piece.style.setProperty('--wind',-(l%47)/8+'s')
    anchor.after(piece)
  }
}
