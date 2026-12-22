import {fenceArt,fenceHeight} from './fences'
import {wares,waresArt} from './wares'
import {floorArt,flooring} from './flooring'
import {paper} from './paper'
import {topArt} from './spinningTop'
export const catalogue=[
  ['benchSeat','長椅',24,3,62],
  ['flowerBed','花圃',8,1,36],
  ['stoneStool','石凳',12,1,42],
  ['potPlant','盆栽',10,2,70],
  ['fencePiece','木欄',16,1,fenceHeight],
  ['lantern','燈籠',18,1,64],
  ['lotus','荷花燈',18,2,54],
  ['duck','紙鴨',12,2,56],
  ...wares,
  ...flooring,
  // Append to preserve existing placement, stock and album indices.
  ['pickets','木板籬',16,1,fenceHeight],
  ['dining-table','餐桌',28,5,68],
  ['round-stool','圓凳',10,1,43],
  ['low-bench','長凳',20,5,43],
  ['turtlePrint','贔屭小碑',0,2,72],
  ['parkPrint','落羽松盆景',0,2,77],
  ['top','彩繪木陀螺',10,1,40]
] as const
const paperPieces:Record<string,string>={
  turtlePrint:paper(`<path fill="#796850" d="M29 52V15Q48 -10 67 15V52Z"/><path fill="#dbc7a1" d="M34 50V15Q48 0 62 15V50Z"/>
    <path fill="#a5402d" d="M42 15H55V34H42Z"/><path stroke="#fceabd" stroke-width="2" d="M45 18H52V24H45V30H52"/>
    <path fill="#406355" d="M10 69Q8 33 48 35Q88 34 86 69Z"/><path fill="#97a377" d="M12 56L22 44L34 56L28 65H15ZM84 56L74 44L62 56L68 65H81ZM27 42L48 37L69 42L57 54H39Z"/>
    <path fill="#80654a" d="M3 66H93V81H3Z"/><path fill="#d9b881" d="M1 65H95V72H1Z"/>
    <ellipse fill="#dfcda6" cx="48" cy="59" rx="18" ry="13"/><path stroke="#403c39" stroke-width="4" d="M39 57h4M53 57h4"/><path fill="#9c603b" d="M43 62H53L48 66Z"/>`),
  parkPrint:paper(`<path fill="#754737" d="M44 68L48 12L52 68Z"/><path fill="#ae4e30" d="M15 56L48 17L81 56Z"/>
    <path fill="#d96e33" d="M21 41L48 9L75 41Z"/><path fill="#ecad4d" d="M29 27L48 1L67 27Z"/>
    <path fill="#3b635a" d="M15 63H81L74 81H22Z"/><path fill="#80a484" d="M12 61H84V68H12Z"/><path fill="#ffdf9c" d="M42 72L48 67L54 72L48 78Z"/>`),
  // Thin dyed paper over three bamboo ribs. The loop stays open on both backgrounds.
  lantern:paper(`
    <path fill="none" stroke="#965337" stroke-width="2.7" d="M13.5 15V6.5C13.5 .5 22.5 .5 22.5 6.5V15"/>
    <path fill="#ad5a2d" d="M16.5 62H19.5V72H16.5Z"/>
    <path fill="#dd8b32" d="M15.5 70H20.5L24 81L18 83L12 81Z"/>
    <path fill="#f2ae48" d="M15.5 70H19L17 82L12 81Z"/>
    <circle fill="#edaf47" cx="18" cy="69" r="3.5"/>
    <path fill="#bc4433" d="M12 18H24Q35 18 35 30V47Q35 59 24 59H12Q1 59 1 47V30Q1 18 12 18Z"/>
    <path fill="#d25438" d="M1.1 28Q18 26.5 34.9 28L35 30V47Q35 59 24 59H12Q1 59 1 47V30Z"/>
    <path fill="#e16843" d="M1 38.5H35V47Q35 59 24 59H12Q1 59 1 47Z"/>
    <path fill="#ed8452" d="M1.1 49Q18 50.5 34.9 49Q34 59 24 59H12Q2 59 1.1 49Z"/>
    <path fill="#ffe4a6" opacity=".12" d="M12 19H23Q26 26 26 38.5T23 58H12Q9 51 9 38.5T12 19Z"/>
    <path stroke="#963724" stroke-width="1.2" opacity=".42" fill="none"
      d="M1.2 28Q18 26.5 34.8 28M1 38.5H35M1.2 49Q18 50.5 34.8 49"/>
    <path fill="#454052" d="M8 13H28V19H8Z M8 58H28V64H8Z"/>
    <path fill="#e6ac58" d="M8 17.5H28V19H8Z M8 58H28V59.5H8Z"/>`,36),
  lotus:paper(`<path fill="#506455" d="M3 61Q16 46 46 48L54 57L64 49Q90 49 93 61Q88 78 47 78Q12 78 3 61"/>
    <path fill="#8e9a64" d="M3 59Q19 42 47 46L53 55L65 46Q92 49 93 59Q81 73 48 72Q13 73 3 59"/>
    <path fill="#b74842" d="M48 62Q16 60 23 19Q46 28 48 46Q50 28 73 19Q80 60 48 62"/>
    <path fill="#ffc457" d="M49 3C72 33 55 45 48 44C29 41 42 22 49 3"/>
    <path fill="#fff3ab" d="M48 40Q40 37 49 21Q57 38 48 40"/>
    <path fill="#e87564" d="M48 64Q13 65 8 35Q39 33 48 64Q57 33 88 35Q83 65 48 64"/>
    <path fill="#f6b29a" d="M48 65Q22 58 48 34Q74 58 48 65"/>`),
  duck:paper(`<path fill="#b66b37" d="M28 31L4 35Q8 44 31 42"/>
    <path fill="#f7deac" d="M22 40C9 2 61 0 56 36L53 44L92 31L82 61Q77 73 47 73Q16 70 18 55Z"/>
    <path fill="#54817d" d="M18 44L54 40L56 46L17 51Z"/>
    <path fill="#c17c40" d="M35 55L88 40L65 65L44 65Z"/>
    <path fill="#edab4c" d="M35 55L88 40L51 61Z"/>
    <circle cx="31" cy="28" r="4" fill="#482f27"/>`)
}
export const groundCover=(i:number)=>floorArt.has(catalogue[i]?.[0])
export const aquatic=(i:number)=>['moonboat','skiff','raft','lotus','duck'].includes(catalogue[i]?.[0])
export const tableKind=catalogue.findIndex(item=>item[0]==='dining-table')
export const stoolKind=catalogue.findIndex(item=>item[0]==='round-stool')
export const benchKind=catalogue.findIndex(item=>item[0]==='low-bench')
for(const i of [tableKind,stoolKind,benchKind])paperPieces[catalogue[i][0]]='./art/tainan/edition-10/'+catalogue[i][0]+'.webp'
const pickets=catalogue.findIndex(item=>item[0]==='pickets')
const toys=new Map<string,string>([
  ['top','轉一轉木陀螺'],
  ['fan','一起吹涼風'],
  ['lift','撥指針聽鐘聲'],
  ['lion','敲敲劍獅門環']
])
export const toyKinds=Array.from(toys.keys(),key=>catalogue.findIndex(item=>item[0]===key))
export function playful(kind:number){return toyKinds.includes(kind)}
export function playHint(kind:number){return toys.get(catalogue[kind]?.[0])??''}
export const lines=[
  {name:'街坊',items:[0,1,2,3,4,pickets,5,tableKind,stoolKind,benchKind]},
  {name:'巷口',items:[8,9,10,11]},
  {name:'百貨',items:[12,13,14,15]},
  {name:'水上',items:[6,7,19,20,21]},
  {name:'藝廊',items:[16,17,18,19]},
  {name:'小物',items:[22,23,24]},
  {name:'鋪地',items:flooring.map(([key])=>catalogue.findIndex(item=>item[0]===key))},
  {name:'玩具',items:toyKinds}
]
export function furnishingArt(index:number,step=0){
  const key=catalogue[index][0]
  if(key==='top')return topArt[step%2]
  return fenceArt(key)??floorArt.get(key)??waresArt[index-8]?.[step]??paperPieces[key]??'./art/patrol/street/'+key+'.png'
}
export const trialStock=99
const discounts={hayashi:'plum',ports:'terrazzo',anping:'lion'} as const
export const discountName=(stage:keyof typeof discounts)=>catalogue.find(item=>item[0]===discounts[stage])![1]
export function priceFor(item:string,price:number,cleared:string[]=[]){
  return Object.entries(discounts).some(([stage,key])=>item===key&&cleared.includes(stage))?price-6:price
}
export const starterStock=(i:number)=>catalogue[i][2]&&!playful(i)?trialStock:0
export type Wallet={cleared?:string[],coins:number,stock:number[]}
export function readStock(w:Wallet,inUse:number[]){
  // Import both districts before enabling sales, including copies placed
  // in saves made while the furniture tray was unlimited.
  const prev=w.stock
  w.stock=catalogue.map((_,i)=>Math.max(starterStock(i),inUse[i]||0,Number.isSafeInteger(prev?.[i])?prev[i]:0))
}
export function buy(w:Wallet,i:number){
  const item=catalogue[i]
  if(!item||!item[2]||!Number.isSafeInteger(w.stock[i]))return false
  const price=priceFor(item[0],item[2],w.cleared)
  if(w.coins<price)return false
  w.coins-=price
  w.stock[i]++
  return true
}
