import {paperLayer} from '../theatre/fences'
import {spiritPaper} from './spiritPaper'

type C=CanvasRenderingContext2D
const gold='#d99740',light='#f6cf83',red='#be4833',ivory='#fff0ca',ink='#34364a',jade='#356963',brown='#84462d'
function piece(draw:(path:(d:string,k:string)=>void,dot:(x:number,y:number,r:number,k:string)=>void,eyes:(y:number,k?:string)=>void)=>void){
  const el=document.createElement('canvas')
  el.width=el.height=360
  const c=el.getContext('2d')!,cut=paperLayer(c)
  c.scale(3,3)
  const path=(d:string,k:string)=>cut(new Path2D(d),k)
  const dot=(x:number,y:number,r:number,k:string)=>{
    const p=new Path2D();p.arc(x,y,r,0,Math.PI*2);cut(p,k)
  }
  draw(path,dot,(y,k=ivory)=>{dot(48,y,5,k);dot(72,y,5,k)})
  c.resetTransform();spiritPaper(c)
  return el
}
function prints(){
  return [
    // A contract with a loose, wax-sealed fold.
    [piece((p,_d,e)=>{
      p('M24 22L89 13L98 93L31 101Z',brown)
      p('M20 17L91 14L92 96L23 94Z','#daa359')
      p('M20 17L91 14L92 89L23 87Z','#efd39a')
      p('M14 26Q10 14 24 14H92Q104 14 101 26Z',light)
      p('M34 34H81V37H34ZM34 42H66V45H34Z','#a36337')
      e(60,brown)
    }),piece((p,d)=>{
      p('M20 72L92 73L102 93L31 94Z',ivory)
      p('M71 81L68 109L78 101L86 107L84 80Z',brown)
      d(77,80,14,red);d(77,80,9,'#d85e3e')
      p('M76 73L82 79L78 86L72 81Z',light)
    })],
    // Brass spyglass sliding out of a leather sleeve.
    [piece((p,d)=>{
      p('M12 54H70V80H12Z',brown)
      p('M10 51H20V83H10ZM25 52H67V80H25Z',gold)
      p('M26 53H65V59H26Z',light)
      p('M32 47H77V86H32Z','#914c34')
      p('M31 46H37V87H31Z',gold)
      d(47,61,4.5,ivory);d(62,69,4.5,ivory)
    }),piece((p,d)=>{
      p('M61 50H90V84H61Z',gold)
      p('M61 50H86V57H61Z',light)
      p('M74 41H95V92H74Z',brown)
      p('M76 42H95V88H76Z','#ca8638')
      d(94,66,25,light);d(94,66,21,ink);d(94,66,17,jade)
      p('M80 65Q82 51 97 53L87 67Z','#a7cdc0')
    })],
    [piece((p,_d,e)=>{
      p('M32 53H83L84 63L98 76L92 102H22L16 76L32 63Z',ink)
      p('M16 76H98L92 96H22Z','#465679')
      p('M29 51H86V61H29Z',gold);e(82)
    }),piece(p=>{
      p('M52 59Q49 30 73 17L75 27L82 13L105 8L100 30L85 36L96 38Q85 55 59 55Z',ivory)
      p('M49 64L96 15L62 54Z',gold)
      p('M61 54L96 15L78 45Z','#c98643')
    })],
    [piece((p,d,e)=>{
      d(60,20,10,brown);d(60,20,6,light)
      d(60,64,44,brown);d(60,61,44,gold);d(60,60,40,light);d(60,60,36,jade)
      p('M56 25H64L60 35ZM56 95H64L60 85ZM25 56V64L35 60ZM95 56V64L85 60Z',ivory)
      e(65)
    }),piece((p,d)=>{
      p('M60 32L69 60H51Z','#e35336');p('M51 60H69L60 88Z',ivory);d(60,60,5,gold)
    })],
    [piece((p,_d,e)=>{
      p('M13 33H107V94H13Z','#833c31')
      p('M16 36H104V88H16Z',red)
      p('M14 35H106V52H14ZM12 80H108V89H12Z','#d7784e')
      p('M33 91V73C33 40 87 40 87 73V91Z',light)
      p('M39 91V73C39 49 81 49 81 73V91Z',ink)
      e(74)
    }),piece(p=>{
      p('M59 40V5H64V40Z',brown)
      p('M64 6L92 13L64 21Z',red)
      p('M8 24H26V33H38V24H53V33H67V24H82V33H94V24H112V46H8Z','#a23d2b')
      p('M6 43H114V50H6Z',light)
    })]
  ]
}
let layers:ReturnType<typeof prints>|undefined
export function fortPrint(c:C,id:number,t:number,cycle:number,aim:number,ready:boolean){
  const [body,trim]=(layers??=prints())[id]
  const place=(im:HTMLCanvasElement)=>c.drawImage(im,0,0,120,120)
  c.save()
  c.translate(5,id===4?17:4)
  if(id===1){
    c.translate(60,60)
    const left=ready&&Math.cos(aim)<0
    if(left)c.scale(-1,1)
    c.rotate(ready?Math.atan2(Math.sin(aim),Math.abs(Math.cos(aim))):-.66+.13*cycle)
    c.translate(ready?-67:-58,-66)
    c.save();c.translate(ready?10:-3,0);place(trim);c.restore()
    place(body)
  }else{
    place(body)
    const [x,y]=id===0?[58,73]:id===2?[53,59]:id===3?[60,60]:[60,44]
    c.translate(x,y)
    c.rotate(id===3?(ready?aim+Math.PI/2:t*2.3):id===2?.25*cycle:id===0?.09*cycle:.045*cycle)
    c.translate(-x,-y);place(trim)
  }
  c.restore()
}
const icons:string[]=[]
export function fortIcon(id:number){
  if(!icons[id]){
    const a=document.createElement('canvas');a.width=a.height=260
    const c=a.getContext('2d')!;c.scale(2,2)
    fortPrint(c,id,0,0,-.65,false)
    icons[id]=a.toDataURL()
  }
  return icons[id]
}
