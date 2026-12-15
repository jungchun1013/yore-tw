import {diningSets,tableColumns,tilePitch,tileDepth} from '../theatre/maps'
import type {Trait} from './affinity'

export const meals=[
  {name:'擔仔麵',art:'danzi',trait:'experience',station:0},
  {name:'米糕',art:'wagui',trait:'defense',station:2},
  {name:'滷肉飯',art:'rice',trait:'attack',station:2},
  {name:'虱目魚湯',art:'milkfish',trait:'recovery',station:0},
  {name:'棺材板',art:'toast',trait:'health',station:1},
  {name:'椪餅',art:'pastry',trait:'income',station:1},
  {name:'蝦捲',art:'shrimp',trait:'reach',station:0},
  {name:'冬瓜茶',art:'melon',trait:'speed',station:2},
  {name:'杏仁豆腐',art:'tofu',trait:'luck',station:1},
] as const satisfies readonly {name:string,art:string,trait:Trait,station:number}[]
export const fortunes=[
  '今晚收到的錢，明早再數。薄的那枚，別拿去找零。',
  '你命裡缺水。往南走三步，切記第四步要會游泳。',
  '紅線牽好了。另一頭在洗衣機裡。',
  '有貴人在等你。他排在你後面，手上端著一碗湯。',
  '你問前程？巷子口那面鏡子，已經看你回來兩次了。',
  '今晚宜坐船。若船是紙摺的，忌打噴嚏。',
  '你有兩段姻緣。一段在來的路上，一段在問路。',
  '泮宮口有三個影子。你回去的時候，帶自己的就好。',
  '今晚若有人喊你的名字，先看是不是麵好了。',
  '下一個問卜的人會坐你這個位子。也有可能還是你。',
]
export function nextFortune(last:number){
  if(last<0)return 0
  const n=Math.floor(Math.random()*(fortunes.length-1))
  return n>=last?n+1:n
}

export const cookTime=6000

export type Table={id:number,x:number,y:number}
export type Order={dish:number,table:number,readyAt:number,tableX?:number}
const initialTables=tableColumns.map((col,id)=>({id,x:(col+.5)*tilePitch,y:2*tileDepth}))

// Ready dishes stay on their original furniture. Re-route unserved tickets
// and displaced plates in order, including a paid overflow after packing up.
export function assignTables(orders:Order[],tables:Table[],now=Date.now()){
  const free=new Map(tables.map(t=>[t.id,t]))
  const kept=new Map<Order,Table>()
  for(const o of orders){
    const t=free.get(o.table)
    if(t&&o.readyAt<=now){kept.set(o,t);free.delete(t.id)}
  }
  let changed=false
  for(const o of orders){
    const shop=diningSets[meals[o.dish].station].shop
    const distance=(t:Table)=>Math.hypot(t.x-shop,t.y)
    const t=kept.get(o)??[...free.values()].sort((a,b)=>distance(a)-distance(b))[0]
    if(t)free.delete(t.id)
    const id=t?.id??-2
    if(o.table!==id||o.tableX!==t?.x)changed=true
    o.table=id
    o.tableX=t?.x
  }
  return changed
}
export type KitchenState={orders:Order[],coins:number,treated:boolean}
export function orderMeal(kitchen:KitchenState,dish:number,now=Date.now(),tables:Table[]=initialTables){
  const meal=meals[dish],cost=kitchen.treated?3:0
  if(!meal||kitchen.coins<cost)return false
  if(kitchen.orders.length>=tables.length)return false
  const readyAt=Math.max(now,...kitchen.orders.map(o=>o.readyAt))+cookTime
  kitchen.orders.push({dish,table:-2,readyAt})
  assignTables(kitchen.orders,tables,now)
  kitchen.coins-=cost
  kitchen.treated=true
  return true
}
