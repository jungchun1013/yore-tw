import {keepsake} from './keepsakes'
import {gallery} from './gallery'
import {paper} from './paper'

// Widths in the catalogue set the footprint. These small front elevations
// use the same 96 x 84 cutting mat so they also fit in the workshop.
const repeat=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('')
const wood=(x:number,y:number,w:number,h:number,color='#9c5735')=>
  '<rect x="'+x+'" y="'+y+'" rx="1.3" width="'+w+'" height="'+h+'" fill="'+color+'"/>'
const dial=(count:number,x:number,y:number,r:number)=>repeat(count,i=>
  '<path transform="rotate('+(-70+i*140/(count-1))+' '+x+' '+y+')" stroke="#855039" stroke-width="2" d="M'+x+' '+(y-r)+'v5"/>')
const color=['#c4543c','#51857a','#425574','#e9bf72']
export const wares=[
  ['cane','包管竹椅',22,2,72,'彎竹當椅背，坐一會兒，腳尖剛好碰地。'],
  ['marketCloth','茄芷茶桌',28,3,79,'一塊菜市仔的紅藍綠，換成桌巾。點一下換面。'],
  ['fan','阿公的電扇',32,2,76,'先聽見扇葉轉，才等到風。再碰一下就停。'],
  ['iceCart','巷口冰車',45,3,105,'拉開冰櫃，看看今天剩哪一支冰。'],
  ['lift','流籠座鐘',36,2,70,'轉一格，聽一聲。指針走過五層樓。'],
  ['octagon','八角窗燈',34,2,72,'取林百貨西窗的形，點亮一盞安平夕照。'],
  ['vase','藍晒花器',26,2,65,'藍底留一道白枝。輕碰瓶口，換一枝花。'],
  ['gramophone','府城留聲機',46,3,89,'轉動唱盤，試聽另一首曲子。再點回到街上。'],
  ['perfumery','花磚香櫃',42,3,103,'深綠櫃門嵌一片花磚。輕碰櫃門，換一朵花。'],
  ['basin','磨石水台',35,3,84,'花磚排成一道牆，轉開黃銅水龍頭。'],
  ['folding','南美屏風',48,4,109,'木框借了美術館的階梯山牆，三扇之間藏著日夜兩幅山景。'],
  ['moonboat','月津燈舟',38,2,74,'在美食街的水面放一彎月，輕碰船身，連倒影也亮起來。'],
  ['skiff','繫纜小舢舨',40,3,103,'繩頭拴著碼頭。碰一下船舷，點亮艙前小燈。'],
  ['raft','竹筏花台',32,3,92,'把花園放上水面。碰一碰竹筏，又開幾朵花。'],
  ['lion','劍獅門環',36,2,76,'劍獅守著門楣，輕碰銅環，聽一聲門響。'],
  ['plum','蜜餞罐',24,2,71,'掀起紅布蓋，抽一小包酸甜的蜜餞。'],
  ['terrazzo','磨石子小夜燈',28,2,69,'磨石子托住一扇小花窗。輕碰窗格點燈。'],
] as const
export const artFor=(key:string,step=0)=>{
  const on=step%2===1
  switch(key){
    case 'cane':return `<path d="M18 70V15Q18 7 27 7H69Q78 7 78 15V70" fill="none" stroke="#995732" stroke-width="7"/>
      <path d="M18 40V15Q18 6 28 6H68Q78 6 78 15V40" fill="none" stroke="#e2a84f" stroke-width="5"/>
      ${repeat(5,i=>wood(27+i*9,12,6,31,'#c88a39'))}
      ${wood(15,14,66,6,'#f0c573')}${wood(16,31,65,5,'#e2ae53')}
      <path fill="#a35b2d" d="M10 49H18V82H10ZM78 49H86V82H78Z"/>
      ${wood(11,66,73,5,'#c98d45')}<path fill="#efc679" d="M16 40H80L88 53H8Z"/>
      ${repeat(4,i=>wood(15,42+i*3,66,1,'#be8844'))}${wood(7,52,82,6,'#b66e35')}
      <path stroke="#f1c978" stroke-width="2" d="M10 60h8m60 0h8M10 73h8m60 0h8"/>`
    case 'marketCloth':return `${[12,74].map(x=>wood(x,39,10,38)).join('')}${wood(7,37,82,11,'#763e2e')}
      <path fill="#d2914b" d="M11 18H84L93 34H3Z"/>${wood(3,34,90,6,'#a8542f')}
      <path fill="#eac583" d="M27 18H69L74 54L48 59L22 54Z"/>
      ${repeat(7,i=>wood(24+i*7,18,6,36,color[(i+(on?2:0))%4]))}
      <path fill="#602d26" opacity=".21" d="M23 34H73V54L48 59L23 54Z"/>
      <path stroke="#ffdc9d" stroke-width="2" d="M24 46H72M24 50H72"/>
      <path fill="#7b4028" d="M35 17Q31 8 46 8H54L64 6L60 17Q55 26 40 22Z"/>
      <path fill="none" stroke="#88432b" stroke-width="3" d="M37 12Q24 9 30 17L38 19"/>
      ${wood(39,6,15,3,'#be6638')}${wood(45,3,4,4)}`
    case 'fan':return `${wood(42,53,12,24,'#437067')}${wood(24,74,48,8,'#365350')}${wood(25,72,46,6,'#80ac90')}
      <circle cx="48" cy="34" r="32" fill="#315856"/><circle cx="48" cy="34" r="29" fill="#dfd1a6"/>
      ${on?'<style>@media(prefers-reduced-motion:no-preference){@keyframes spin{to{transform:rotate(360deg)}}#rotor{transform-origin:48px 34px;animation:spin .82s linear infinite}}</style>':''}
      <g id="rotor">
      ${repeat(3,i=>'<path transform="rotate('+i*120+' 48 34)" d="M48 34Q21 12 46 8Q67 7 51 34" fill="#589288"/>')}</g>
      <circle cx="48" cy="34" r="21" fill="none" stroke="#fff3cf" stroke-width="1.4"/>
      ${repeat(6,i=>'<path transform="rotate('+i*30+' 48 34)" stroke="#fff0c5" stroke-width="1.5" d="M48 5V63"/>')}
      <circle cx="48" cy="34" r="8" fill="#b97139"/><circle cx="48" cy="33" r="6" fill="#f5c065"/>`
    case 'iceCart':return `<circle cx="28" cy="69" r="13" fill="#643b2e"/><circle cx="28" cy="69" r="8" fill="#d69a58"/><circle cx="28" cy="69" r="3" fill="#754030"/>
      ${wood(72,59,5,22)}${wood(14,17,4,35)}${wood(77,17,4,32)}
      ${wood(6,42,83,23,'#497871')}${wood(7,42,82,18,'#78a090')}${wood(4,39,88,6,'#f4d89f')}
      <path fill="#e8b266" d="M12 5H84L94 18H2Z"/>${repeat(7,i=>'<path d="M'+(2+13*i)+' 17h13v5q-6 9-13 0Z" fill="'+(i%2?'#c4543a':'#fbe5bb')+'"/>')}
      ${on?'<path d="M48 41V28" stroke="#a76c34" stroke-width="3"/><rect x="42" y="22" width="12" height="15" rx="4" fill="#cf6447"/>':''}
      ${wood(on?58:21,36,32,4,'#905537')}
      <circle cx="48" cy="54" r="10" fill="#fff0ca"/><path stroke="#b24d33" stroke-width="2.2" fill="none" d="M48 47v14m-6-10 12 7m0-7-12 7"/>`
    case 'lift':return `<path fill="#733e30" d="M9 69V43H15V31Q18 5 48 5Q79 5 81 31V43H87V69Z"/>
      <path fill="#b77643" d="M15 64V44H21V34Q21 12 48 12Q75 12 75 34V44H81V64Z"/>
      <path fill="#f0d49c" d="M22 47A26 26 0 0 1 74 47Z"/>${dial(5,48,47,23)}
      <path fill="#8f3926" transform="rotate(${step%5*35-70} 48 46)" d="M46 47L48 25L51 47Z"/>
      <circle cx="48" cy="47" r="4" fill="#c38135"/>${wood(27,55,42,5,'#86512e')}${wood(4,68,88,9,'#5d372c')}${wood(9,66,78,5,'#dca65a')}`
    case 'octagon':return `<path fill="#805137" d="M31 3H64L86 26V52L65 73H31L10 52V25Z"/>
      <path fill="#d5a262" d="M33 6H62L82 27V50L63 69H33L14 50V27Z"/>
      <path fill="${on?'#ffdf92':'#bcd2bf'}" d="M35 11H60L77 29V48L61 64H35L19 48V29Z"/>
      <circle cx="48" cy="35" r="12" fill="${on?'#ed8047':'#d5a373'}"/>
      <path fill="#5a867f" d="M20 40Q36 34 49 44T76 39L76 48L61 64H35L20 48Z"/>
      <path fill="#41586b" d="M22 50Q35 57 48 50T74 50L61 64H35Z"/>
      ${wood(26,71,44,5,'#b5713a')}${wood(20,75,56,6,'#6f402b')}`
    case 'vase':return `<path fill="none" stroke="#596137" stroke-width="3" d="M47 45L36 13M49 40L64 17"/>
      <path fill="#7e904e" d="M44 32Q26 31 22 19Q40 19 44 32M55 28Q74 12 80 27Q68 34 55 28"/>
      ${[0,1].map((i)=>'<g transform="translate('+(i?62:36)+' '+(i?17:12)+')" fill="'+(on?'#dd6953':'#f9dfad')+'">'+repeat(5,j=>'<ellipse transform="rotate('+j*72+')" cy="-6" rx="5" ry="6"/>')+'<circle r="4" fill="#da9540"/></g>').join('')}
      <path fill="#33526a" d="M35 34H61L59 45C83 55 68 79 58 81H38C27 80 14 55 37 45Z"/>
      ${wood(34,34,28,4,'#65899a')}<path fill="none" stroke="#ebd8ad" stroke-width="2" d="M36 77Q39 61 62 53M44 66V53M50 61L63 64"/>
      <path fill="#ead9b4" d="M45 60Q33 56 35 50Q46 50 45 60M53 62Q68 58 65 69Q56 70 53 62"/>`
    case 'gramophone':return `${wood(15,55,66,23,'#704332')}${wood(21,59,54,14,'#b96939')}${wood(9,53,78,6,'#d59352')}
      <ellipse cx="46" cy="51" rx="29" ry="5" fill="#333747"/><ellipse cx="46" cy="51" rx="10" ry="2.6" fill="#e7ac52"/>
      <path fill="none" stroke="#a66c36" stroke-width="6" d="M68 53Q89 41 58 26"/>
      <path fill="#c5893b" d="M71 30L46 7L18 39L65 38Z"/>
      <ellipse cx="33" cy="24" rx="29" ry="16" fill="#f1bf64" transform="rotate(-36 33 24)"/>
      <ellipse cx="33" cy="24" rx="24" ry="12" fill="#a85a2f" transform="rotate(-36 33 24)"/>
      <ellipse cx="40" cy="28" rx="10" ry="5" fill="#723e2b" transform="rotate(-36 40 28)"/>
      ${repeat(7,i=>wood(30+i*5,61,3,10,'#713f2d'))}
      ${on?'<path fill="none" stroke="#cf8039" stroke-width="3" d="M64 15V6l15-3v12"/><circle fill="#ad5332" cx="60" cy="16" r="5"/><circle fill="#ad5332" cx="76" cy="16" r="5"/>':''}`
    default:return keepsake(key,on)||gallery(key,step)
  }
}
export const waresArt=wares.map(([key])=>Array.from({length:key==='lift'?5:key==='perfumery'?3:2},(_,step)=>paper(artFor(key,step))))
