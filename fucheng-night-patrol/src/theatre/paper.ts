// A single fibre texture for small paper silhouettes.
export const paper=(body:string,width=96,stretch=false)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
  `<svg preserveAspectRatio="${stretch?'none':'xMidYMid meet'}" xmlns="http://www.w3.org/2000/svg" width="${width*2}" height="168" viewBox="0 0 ${width} 84">
  <defs>
    <filter id="paper" x="-5%" y="-6%" width="110%" height="112%">
      <feTurbulence type="fractalNoise" baseFrequency=".73" numOctaves="3" result="grain"/>
      <feColorMatrix in="grain" type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope=".33"/></feComponentTransfer>
      <feComposite in2="SourceGraphic" operator="in"/>
      <feBlend in2="SourceGraphic" mode="soft-light"/>
    </filter>
  </defs><g filter="url(#paper)">${body}</g></svg>`)


// A failed network fetch should not block the whole street on first load.
export async function decodeSheet(image:HTMLImageElement){
  try{
    await image.decode()
  }catch(error){
    if(!image.src.startsWith('http'))throw error
    await new Promise(resolve=>setTimeout(resolve,250))
    image.src=image.src
    await image.decode()
  }
}
