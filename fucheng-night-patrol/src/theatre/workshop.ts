import {wares,waresArt} from './wares'
import {floorArt,flooring} from './flooring'
import {paper} from './paper'
export const catalogue=[
  ['benchSeat','長椅',24,3,62],
  ['flowerBed','花圃',8,1,36],
  ['stoneStool','石凳',12,1,42],
  ['potPlant','盆栽',10,2,70],
  ['fencePiece','木欄',16,4,46],
  ['lantern','燈籠',18,1,64],
  ['lotus','荷花燈',18,2,54],
  ['duck','紙鴨',12,2,56],
  ...wares,
  ...flooring
] as const
const floats:Record<string,string>={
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
export const lines=[
  {name:'街坊',items:[0,1,2,3,4,5]},
  {name:'巷口',items:[8,9,10,11]},
  {name:'百貨',items:[12,13,14,15]},
  {name:'水上',items:[6,7,19,20,21]},
  {name:'藝廊',items:[16,17,18,19]},
  {name:'小物',items:[22,23,24]},
  {name:'鋪地',items:flooring.map((_,i)=>catalogue.length-flooring.length+i)}
]
export const furnishingArt=(index:number,step=0)=>floorArt.get(catalogue[index][0])??waresArt[index-8]?.[step]??floats[catalogue[index][0]]??'./art/patrol/street/'+catalogue[index][0]+'.png'
export type Wallet={coins:number,stock:number[]}
export function readStock(w:Wallet,inUse:number[]){
  // Import both districts before enabling sales, including copies placed
  // in saves made while the furniture tray was unlimited.
  const prev=w.stock
  w.stock=catalogue.map((_,i)=>Math.max(i<8?1:0,inUse[i]||0,Number.isSafeInteger(prev?.[i])?prev[i]:0))
}
export function buy(w:Wallet,i:number){
  const item=catalogue[i]
  if(!item||w.coins<item[2]||!Number.isSafeInteger(w.stock[i]))return false
  w.coins-=item[2]
  w.stock[i]++
  return true
}
