import {spiritPaper} from './spiritPaper'
import { paper } from '../theatre/paper'

// Keep the tiny props readable both on a large paper card and in the six HUD slots.
const ink='#443438',red='#b34631',gold='#e3a044',ivory='#ffebc1',jade='#397273'
const path=(color:string,d:string)=>'<path fill="'+color+'" d="'+d+'"/>'
const dot=(x:number,y:number,r:number,color:string)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>'
const mirror=(part:string)=>part+'<g transform="translate(96 0) scale(-1 1)">'+part+'</g>'
const cord=path(red,'M46 53h4v15l5 12H41l5-12Z')+dot(48,66,4,gold)
const kite=mirror(path(red,'M48 39Q41 66 17 64L13 78Q44 74 48 49Z'))+
  path(ink,'M48 6L84 29L48 67L12 29Z')+path(jade,'M48 3L84 26L48 64L12 26Z')+
  path('#82afa1','M48 3V64L12 26Z')+mirror(path(ivory,'M15 25L48 30V55L37 35Z'))+dot(48,29,9,red)+dot(48,28,4,gold)
const bell=dot(48,12,9,ink)+dot(48,12,5,gold)+cord+path('#883826','M15 51Q24 46 25 31Q28 12 48 12T71 31Q72 46 81 51V60H15Z')+
  path('#c56842','M15 51Q24 46 25 31Q28 12 48 12Q61 14 61 35L68 51Z')+path(gold,'M15 51H81V56H15Z')+
  mirror(path(ivory,'M48 32Q28 22 39 36L48 42Z'))+dot(48,34,4,gold)
const spool=path(red,'M46 51Q73 53 82 72L78 78Q69 59 46 56Z')+
  '<g transform="rotate(-22 48 42)">'+path('#8c5438','M18 9H78V20H68V64H78V76H18V64H28V20H18Z')+
  path('#d69657','M18 9H78V16H18ZM18 64H78V71H18Z')+path(jade,'M24 20H72V63H24Z')+
  [22,31,40,49,58].map(y=>path('#9ec2a8','M24 '+y+'l48 -2v4l-48 2Z')).join('')+'</g>'
const charm=path(jade,'M22 31L34 18H62L74 31V79H22Z')+path('#c74c32','M24 28L34 18H62L72 28V75H24Z')+
  mirror(path(gold,'M48 10C19 -12 21 32 48 17L36 31L42 32L48 19V14C31 23 31 1 48 15Z'))+
  path(ivory,'M48 32L66 50L48 68L30 50Z')+mirror(dot(43,50,5,red))+dot(48,45,5,red)+dot(48,55,5,red)+dot(48,50,4,gold)
export const prints:Record<number,string>={15:paper(kite),16:paper(bell),17:paper(spool),18:paper(charm)}

const eyes=mirror(dot(36,49,4.8,'#824628')+dot(36,48,4.5,ivory))
const bodies=[
  // A wound brass watch with a recessed enamel dial. The bow is hollow.
  '<g fill="none" stroke="#a86a36" stroke-width="3"><path d="M42 6Q24 25 14 10T6 30"/><circle cx="48" cy="9" r="7"/></g>'+
    path('#8c4c28','M41 13H55V23H41Z')+path(gold,'M40 12H56V17H40Z')+
    dot(48,51,32,'#814228')+dot(48,49,32,'#d69a4e')+dot(48,48,30,'#f8d28a')+
    dot(48,49,26,'#985832')+dot(48,50,25,'#28494b')+dot(48,51,23,jade)+
    Array.from({length:12},(_,i)=>'<path transform="rotate('+30*i+' 48 49)" fill="'+ivory+'" d="M46.7 26h2.6v'+(i%3?3:5)+'h-2.6Z"/>').join('')+
    mirror(dot(37,56,4.4,'#253e43')+dot(37,55,4.2,ivory)),
  path('#7e4932','M4 41L92 39L72 71H28Z')+path(jade,'M6 42L90 40L76 63H22Z')+eyes+
    path('#8fb6ac','M8 64Q28 72 47 64Q65 73 88 63L82 74H14Z'),
  mirror(path(red,'M48 13L21 6L19 23L4 29L15 43L4 60L22 66L32 79L48 70Z'))+
    dot(48,45,30,'#973626')+dot(48,44,27,'#d99141')+mirror(dot(34,47,11,ink)+dot(35,47,5,ivory))+
    path(ivory,'M13 30L42 34L40 41ZM83 30L54 34L56 41Z')+
    path('#794331','M34 58H62L56 67H40Z')+path(ivory,'M35 58H42V65ZM61 58H54V65Z')
]
const trims=[
  path('#233f44','M47 53L32 40L35 37L48 47L61 33L64 36Z')+
    path(ivory,'M47 51L32 39L35 36L48 46L61 32L64 35Z')+dot(48,49,4,red)+dot(48,48,2.5,gold),
  path('#724531','M44 4H48V44H44Z')+path(ivory,'M42 4L9 37H42ZM51 12Q80 17 79 36H51Z')+
    path('#dcb678','M42 4L29 37H42Z')+path(red,'M46 4L69 7L46 13Z'),
  path(jade,'M29 10L48 1L67 10L48 33Z')+dot(48,16,9,gold)+path(red,'M42 15L48 8L54 15L48 22Z')
]
export const portraits=bodies.map((b,i)=>paper(b+trims[i]))
// Rasterize the fibre filter once per layer, never once per enemy per frame.
const pending:Promise<void>[]=[]
function cut(url:string,spirit=false){
  const sheet=document.createElement('canvas')
  sheet.width=192;sheet.height=168
  const im=new Image()
  im.src=url
  pending.push(im.decode().then(()=>{
    const c=sheet.getContext('2d')!
    c.drawImage(im,0,0)
    if(spirit)spiritPaper(c)
  }))
  return sheet
}
export const pieces=bodies.map((b,i)=>[cut(paper(b),true),cut(paper(trims[i]),true)])
export const charms=[cut(prints[15]),cut(prints[16])]
export const loadPieces=()=>Promise.all(pending)
