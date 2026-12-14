export const locations = ['林百貨','五條港','安平古堡']
export const chapters = ['打烊以後','後門通海','鯨背上的城']
export const bosses = ['末班掌櫃','倒印的關主','覆城潮']
export const hints = [
  '電梯門前出現紅線時，往左右閃開。',
  '在碼頭接貨，25 秒內送到紅印可多重抽一次。',
  '漲潮時淺水會減速，往下走可從沙洲繞過浪頭。'
]
export const names = ['符札','鬼火','筊杯','鹽花','臺灣藍鵲','花磚','線香','木屐','紅線結','鹽甕','貨單','磨石子','虱目魚湯','香油錢','吸引種子']
export const evolutions = ['回風符','幽藍鬼火','聖筊','鹽花浪','藍鵲群','連花磚']
export const effects = [
  '向最近的紙妖直射一張符，穿過兩隻。','鬼火隨身環繞，持續灼傷靠近的紙妖。',
  '朝紙妖拋出一對筊杯，彈跳後若成聖筊就會爆炸。','紙妖靠近時，震退周圍敵人並減速。',
  '藍鵲沿外圈飛行，撞擊沿途的紙妖。','定時在最近的紙妖腳下鋪磚，持續傷敵 2.5 秒。',
  '施術間隔縮短 5%。','移動速度提高 6%。','拾取種子的距離增加 24。','攻擊範圍增加 8%。','獲得的經驗增加 10%。','每次受傷減少 1 點，至少扣 1 點。',
  '立即回復 28 點生命。','結算時多得 25 枚香油錢。','吸回場上種子，並獲得一次護盾。'
]
export const evoEffects = ['符札折返，再穿一次怪群。','火圈擴大，灼傷時讓紙妖減速。','每對落地必成聖筊，引發範圍爆炸。','每次結晶向外擴散第二圈。','第三隻藍鵲加入外圈。','每次在兩處鋪磚。']
export const broadcastAt=120
export const skipDuration=30
export const skipLoss=10
export const rumors = ['石馬夜奔','借一盞燈','略過廣播']
export const rumorEffects = [
  ['移動速度 ＋12%','紙妖移速 ＋6%'],
  ['武器傷害 ＋18%','每次受傷多扣 2 點'],
  ['重抽次數 ＋1',skipDuration+' 秒內拾取範圍 −'+skipLoss+'%']
]
export const heroNames = ['小滿','狐靈少年']
export const heroes = ['miko','fox'] as const
export const foods = ['milkfish','danzi','wagui','rice','toast','pastry']
export const foodText = ['虱目魚湯 ＋26','擔仔麵　加速施術','米糕　護盾','滷肉飯　吸取生命','棺材板　吸引種子','椪餅　推開怪群']
export const time = (sec:number) => [Math.floor(sec/60),Math.floor(sec%60)].map(x=>String(x).padStart(2,'0')).join(':')
export const W=1080,H=610,top=130,floor=586
export type Point={x:number,y:number}
export const blocks = [
  [{x:185,y:307,w:169,h:66},{x:726,y:307,w:169,h:66}],
  [{x:146,y:270,w:285,h:112},{x:649,y:270,w:285,h:112}], []
]
export const doors=[202,540,878]
export const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(x,b))
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export function water(x:number,y:number){
  return y<497 && Math.abs(Math.abs(x-540)-250-38*Math.sin(y*.013))<63
}
