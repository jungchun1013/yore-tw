export const fortNames=['商契仔','望遠鏡仔','羽毛筆仔','指南針仔','古城守衛']
export const locations = ['林百貨','五條港','安平古堡']
export const chapters = ['打烊以後','後門通海','鯨背上的城']
export const bosses = ['末班掌櫃','倒印的關主','覆城潮']
export const spirits=['燈籠仔','提袋仔','收傘精',bosses[0],'飯碗仔','粽仔','信封精',bosses[1],'貝殼仔','招潮蟹','水滴仔',bosses[2],'懷錶仔','帆船仔','劍獅仔']
export const hints = [
  '軌道亮起時，左右閃開載甘蔗的五分車。',
  '在碼頭接貨，25 秒內送到金旗可多重抽一次。',
  '漲潮時淺水會減速，往下走可從沙洲繞過浪頭。'
]
export const names = ['符札','鬼火','筊杯','鹽花','臺灣藍鵲','花磚','線香','木屐','紅線結','鹽甕','貨單','磨石子','虱目魚湯','香油錢','吸引種子','紙鳶','陶鈴','線軸','平安袋']
export const evolutions = ['回風符','幽藍鬼火','聖筊','鹽花浪','藍鵲群','連花磚','雙燕齊飛','八方迴響']
export const effects = [
  '向最近的紙妖直射一張符，穿過兩隻。','鬼火隨身環繞，持續灼傷靠近的紙妖。',
  '朝紙妖拋出一對筊杯，彈跳後若成聖筊就會爆炸。','紙妖靠近時迸出白綠鹽晶，震退並減速。',
  '藍鵲沿外圈飛行，撞擊沿途的紙妖。','定時在最近的紙妖腳下鋪磚，持續傷敵 2.5 秒。',
  '施術間隔縮短 5%。','移動速度提高 6%。','拾取種子的距離增加 24。','攻擊範圍增加 8%。','獲得的經驗增加 10%。','每次受傷減少 1 點，至少扣 1 點。',
  '立即回復 28 點生命。','結算時多得 25 枚香油錢。','吸回場上種子，並獲得一次護盾。',
  '放出紙鳶，沿弧線穿過紙妖。','在最近的紙妖身上敲響陶鈴，震退周圍紙妖。',
  '暴擊率增加 5%，暴擊造成兩倍傷害。','每 90 秒補盾，升級快 15 秒。護盾不疊加。'
]
export const evoEffects = ['符札折返，再穿一次怪群。','火圈擴大，灼傷時讓紙妖減速。','每對落地必成聖筊，引發範圍爆炸。','每次結晶向外擴散第二圈。','第三隻藍鵲加入外圈。','每次在兩處鋪磚。','兩隻紙鳶交錯穿過怪群。','鈴聲再響一次，第二圈更遠。']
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
export const sandY=497
export const channel=(y:number)=>250+38*Math.sin(y*.013)
export function water(x:number,y:number){
  return y<sandY && Math.abs(Math.abs(x-540)-channel(y))<63
}

// Keep the original atlas indices (including the three supplies) stable in saves.
export const weaponIds=[0,1,2,3,4,5,15,16]
export const passiveIds=[6,7,8,9,10,11,17,18]
export const isWeapon=(i:number)=>weaponIds.includes(i)
export const supply=(i:number)=>i>=12&&i<=14
export const mate=(i:number)=>isWeapon(i)?passiveIds[weaponIds.indexOf(i)]:weaponIds[passiveIds.indexOf(i)]
export const practice=[
  ['養氣','生命上限','＋3'],
  ['破印','對精英與首領傷害','＋4%'],
  ['引緣','拾取範圍','＋6']
]
export const fees=[60,120,210]
export const readPractice=(v:unknown)=>practice.map((_,i)=>Array.isArray(v)&&Number.isInteger(v[i])?clamp(v[i],0,fees.length):0)
export const favors=[
  ['媽祖護航','護盾一次','巷口傳來海浪聲，媽祖替你繫上護身符。'],
  ['魯班借尺','重抽 ＋1','木尺從窗台滑下來，背面刻著第二條路。'],
  ['灶君添飯','經驗 ＋6','灶君揭開鍋蓋，米香一路飄到街尾。']
]
