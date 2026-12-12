export const COLS=18,ROWS=18,CELL=32;
export const LEVELS_PER_FORM=4, MAX_LEVEL=2*LEVELS_PER_FORM+1;
export function towerForm(level){return Math.floor((level-1)/LEVELS_PER_FORM)+1;}
export const TOWERS={
 pulse:{name:'脈衝',shape:'diamond',cost:35,range:102,damage:12,rate:.5,color:'#6b9f9d',desc:'快速單體。對一般敵人 ×1.5，首領 ×1.25。'},
 cannon:{name:'星爆',shape:'square',cost:65,range:124,damage:35,rate:1.65,splash:46,color:'#cc8a72',desc:'範圍爆炸。對小型敵人 ×1.5。'},
 frost:{name:'霜靈',shape:'hex',cost:50,range:94,damage:6,rate:.9,slow:.48,color:'#6eaebf',desc:'對高速敵人 ×2。減速 48%／52%／56%，命中刷新 1.5 秒。'},
 beam:{name:'光狙',shape:'triangle',cost:80,range:150,damage:52,rate:1.35,pierce:true,color:'#b28d51',desc:'無視護甲。對重甲 ×1.5，首領 ×1.25。'},
 chain:{name:'連鎖',shape:'bolt',cost:75,range:105,damage:23,rate:1.05,chain:3,color:'#9690c5',desc:'跳電最多三個目標，逐跳衰減。對高速敵人 ×1.5。'},
 bloom:{name:'雷眩',shape:'cross',cost:85,range:78,damage:17,rate:1.1,aura:true,color:'#93ad7a',desc:'同時打擊射程內所有敵人。對小型敵人 ×1.5。'}
};
// Incoming damage before armour. Matchups apply per victim, including splash and arcs.
export const MATCHUPS={
 normal:{pulse:1.5},
 fast:{frost:2,chain:1.5},
 armor:{beam:1.5},
 swarm:{cannon:1.5,bloom:1.5},
 boss:{pulse:1.25,beam:1.25}
};
export const FINAL_WAVE=20;
export const RESEARCH=[
 ['power','聚焦',1,[], 'power','傷害 +8%'],['tempo','共振',2,['power'],'power','攻速 +8%'],['pierce','破甲',2,['tempo'],'power','一般攻擊忽略 20% 護甲'],['critical','星芒',3,['pierce'],'power','每五次攻擊，傷害加倍'],['overdrive','超頻',4,['critical'],'power','全塔傷害再 +18%'],
 ['reach','折射',1,[],'control','射程 +8%'],['cold','深冷',2,['reach'],'control','減速持續 +0.7 秒'],['blast','擴散',2,['cold'],'control','爆炸半徑 +20%'],['jump','迴響',3,['blast'],'control','連鎖多跳一個目標'],['spectrum','全光譜',4,['jump'],'control','每種不同塔使全塔傷害 +3%'],
 ['fund','種晶',1,[],'economy','開局資金 +25'],['bounty','回收',2,['fund'],'economy','擊殺金幣 +12%'],['build','晶格',2,['bounty'],'economy','建造費用 -8%'],['repair','自癒',3,['build'],'economy','每完成一波回復 1 點生命'],['interest','複利',4,['repair'],'economy','每波獎勵額外 +15 金幣']
].map(([id,name,cost,requires,branch,desc])=>({id,name,cost,requires,branch,desc}));
export const MAPS=[
 {id:'ribbon',pads:[[8,3],[12,4],[3,5],[6,7],[10,7],[13,8],[8,12],[4,14]],name:'蜿蜒',desc:'長路徑與共用轉角，適合建立交叉火網。',points:[[0,2],[15,2],[15,6],[2,6],[2,11],[15,11],[15,15],[2,15],[2,16]]},
 {id:'spiral',pads:[[3,3],[9,3],[14,5],[14,13],[7,14],[3,10],[7,7],[11,9]],name:'螺旋',desc:'敵人從外圈向內推進；中心區有很高覆蓋率。',points:[[0,1],[16,1],[16,16],[1,16],[1,5],[12,5],[12,12],[5,12],[5,9],[9,9]]},
 {id:'switch',pads:[[3,3],[5,6],[8,4],[8,9],[11,7],[10,12],[13,11],[13,16]],name:'閃電',desc:'直角轉折與縱向長路，必須分散火力，防範高速敵人。',points:[[0,2],[6,2],[6,8],[12,8],[12,15],[16,15]]}
];
export const DIFFICULTIES={calm:{name:'簡單',hp:.76,speed:.88,cash:200,lives:30},normal:{name:'標準',hp:1,speed:1,cash:170,lives:20},hard:{name:'困難',hp:1.9,speed:1.12,cash:150,lives:15}};
export function makePath(map){const cells=[];for(let i=1;i<map.points.length;i++){let[x,y]=map.points[i-1];const[tx,ty]=map.points[i];while(x!==tx||y!==ty){cells.push([x,y]);x+=Math.sign(tx-x);y+=Math.sign(ty-y);}}cells.push(map.points.at(-1));return cells;}
export function goalCourt(path){const[gx,gy]=path.at(-1),cells=[];for(let y=Math.max(0,gy-1);y<=Math.min(ROWS-1,gy+1);y++)for(let x=Math.max(0,gx-1);x<=Math.min(COLS-1,gx+1);x++)cells.push([x,y]);return cells;}
export function position(path,progress){const i=Math.min(path.length-1,Math.floor(progress/CELL)),t=(progress/CELL)%1,a=path[i],b=path[Math.min(i+1,path.length-1)];return{x:(a[0]+.5+(b[0]-a[0])*t)*CELL,y:(a[1]+.5+(b[1]-a[1])*t)*CELL};}
export function waveInfo(w){const boss=w%5===0;return{count:9+Math.floor(w*1.3),hp:29*Math.pow(1.155,w-1)*Math.pow(1.025,Math.max(0,w-5)),gap:Math.max(.25,.85-w*.025),boss,label:boss?'首領 + 護衛':w%4===0?'重裝群':w%3===0?'疾行群':'混合群'};}
export function enemyKind(w,i){
 if(w>=10 && w%5===0 && i>0) return ['normal','fast','armor','normal','swarm'][i%5];
 return w%5===0&&i===0?'boss':w%4===0&&i%2===0?'armor':w%3===0&&i%2===0?'fast':i%5===4?'swarm':'normal';}
export function wavePreview(w){const counts=new Map();for(let i=0;i<waveInfo(w).count;i++){const kind=enemyKind(w,i);counts.set(kind,(counts.get(kind)||0)+1);}return [...counts].map(([kind,count])=>({kind,count}));}
export class Game{
 constructor({map='ribbon',difficulty='normal',research=[]}={}){this.map=MAPS.find(m=>m.id===map)||MAPS[0];this.difficulty=difficulty;this.rules=DIFFICULTIES[difficulty]||DIFFICULTIES.normal;this.research=new Set(research);this.path=makePath(this.map);this.road=new Set(this.path.map(p=>p.join(',')));this.stone=new Set(goalCourt(this.path).map(p=>p.join(',')));this.cash=this.rules.cash+(this.has('fund')?25:0);this.lives=this.rules.lives;this.maxLives=this.lives;this.wave=0;this.state='planning';this.enemies=[];this.towers=[];this.effects=[];this.kills=0;this.time=0;this.nextId=1;this.leaked=0;this.spawned=0;this.onWave=null;this.shots=0;this.earned=0;this.sold=[];this.leaks={};}
 has(k){return this.research.has(k);}
 cost(type){return Math.round(TOWERS[type].cost*(this.has('build')?.92:1));}
 canBuild(x,y){return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&this.map.pads.some(([px,py])=>px===x&&py===y)&&!this.towers.some(t=>t.x===x&&t.y===y);}
 build(type,x,y){if(!Object.hasOwn(TOWERS,type)||['lost','won'].includes(this.state)||!this.canBuild(x,y)||this.cash<this.cost(type))return false;const cost=this.cost(type);this.cash-=cost;const tower={id:this.nextId++,type,x,y,level:1,cooldown:0,spent:cost,damage:0,kills:0,target:'first',shots:0};this.towers.push(tower);return tower;}
 // Only cleared bosses unlock ranks. Starting a boss wave never counts as a clear.
 get levelCap(){
  const cleared=this.wave-(this.state==='running'?1:0);
  return Math.min(MAX_LEVEL,3+2*Math.floor(cleared/5));
 }
 get missingTypes(){return Object.keys(TOWERS).filter(type=>!this.towers.some(t=>t.type===type));}
 get fullDefense(){return this.towers.length===this.map.pads.length&&!this.missingTypes.length;}
 shielded(enemy){return this.wave===FINAL_WAVE && enemy.kind==='boss' && !this.fullDefense;}
 upgradeCost(t){return Math.round(TOWERS[t.type].cost*(.7+t.level*.45));}
 upgrade(t){if(!this.towers.includes(t)||t.level>=this.levelCap||this.cash<this.upgradeCost(t)||['lost','won'].includes(this.state))return false;const c=this.upgradeCost(t);this.cash-=c;t.spent+=c;t.level++;return true;}
 sell(t){if(!this.towers.includes(t)||['lost','won'].includes(this.state))return false;if(t.damage>0)this.sold.push(t);this.cash+=Math.floor(t.spent*.75);this.towers=this.towers.filter(x=>x!==t);return true;}
 stats(t){const b=TOWERS[t.type];const diversity=this.has('spectrum')?new Set(this.towers.map(x=>x.type)).size*.03:0;return{...b,range:b.range*(1+(t.level-1)*.055)*(this.has('reach')?1.08:1),damage:b.damage*(1+.36*(t.level-1)+.055*(t.level-1)**2)*(1+(this.has('power')?.08:0)+(this.has('overdrive')?.18:0)+diversity),rate:b.rate/(1+(t.level-1)*.1)/(this.has('tempo')?1.08:1),splash:(b.splash||0)*(this.has('blast')?1.2:1)};}
 startWave(){if(this.state!=='planning')return false;this.wave++;this.state='running';this.spawned=0;this.spawnTimer=0;this.info=waveInfo(this.wave);return true;}
 spawn(){const i=this.spawned++,w=this.wave;const kind=enemyKind(w,i);const hp=this.info.hp*this.rules.hp*({boss:7.5,armor:2,fast:.65,swarm:.5,normal:1}[kind]);this.enemies.push({id:this.nextId++,kind,hp,maxHp:hp,progress:0,speed:({boss:20,armor:25,fast:65,swarm:48,normal:37}[kind])*this.rules.speed,armor:kind==='armor'?.48:kind==='boss'?.25:0,slowUntil:0,slow:0,frost:0,dead:false});}
 hit(e,dmg,t,s){
  if(e.dead||this.shielded(e))return;
  const armor=s.pierce?0:e.armor*(this.has('pierce')?.8:1);
  const damage=Math.min(e.hp,dmg*(MATCHUPS[e.kind]?.[t.type]??1)*(1-armor));
  t.damage+=damage;
  // A new hit starts from the currently visible trail, even during rapid fire.
  e.trailStart=trailHealth(e,this.time);
  e.hitAt=this.time;
  e.hp-=damage;
  if(s.slow){
   e.frost=this.time<e.slowUntil?Math.min(3,e.frost+1):1;
   e.slow=s.slow+.04*(e.frost-1);
   e.slowUntil=this.time+1.5+(this.has('cold')?.7:0);
  }
  if(e.hp>0)return;
  e.dead=true;
  this.kills++;t.kills++;
  this.cash+=Math.round((e.kind==='boss'?24:3+Math.floor(this.wave/6))*(this.has('bounty')?1.12:1));
  this.effects.push({kind:'kill',...position(this.path,e.progress),color:TOWERS[t.type].color,size:e.kind==='boss'?12:5});
 }
 tick(dt){if(this.state!=='running')return;dt=Math.min(dt,.1);this.time+=dt;this.spawnTimer-=dt;if(this.spawned<this.info.count&&this.spawnTimer<=0){this.spawn();this.spawnTimer+=this.info.gap;}
 for(const e of this.enemies){if(e.dead)continue;if(e.frost&&this.time>=e.slowUntil){e.frost=0;e.slow=0;}e.progress+=e.speed*dt*(this.time<e.slowUntil?1-e.slow:1);if(e.progress>=(this.path.length-1)*CELL){e.dead=true;const n=e.kind==='boss'?(this.wave===FINAL_WAVE?this.lives:5):1;this.lives-=n;this.leaked+=n;this.leaks[e.kind]=(this.leaks[e.kind]||0)+1;this.effects.push({kind:'leak',...position(this.path,e.progress),color:'#fb91a8',size:8});}}
 for(const t of this.towers){t.cooldown-=dt;if(t.cooldown>0)continue;const s=this.stats(t),x=(t.x+.5)*CELL,y=(t.y+.5)*CELL;let targets=this.enemies.filter(e=>!e.dead&&Math.hypot(position(this.path,e.progress).x-x,position(this.path,e.progress).y-y)<=s.range);targets.sort((a,b)=>t.target==='strong'?b.hp-a.hp:t.target==='last'?a.progress-b.progress:b.progress-a.progress);if(!targets.length)continue;t.cooldown=s.rate;t.shots++;this.shots++;const main=targets[0],p=position(this.path,main.progress),damage=s.damage*(this.has('critical')&&t.shots%5===0?2:1);let victims=[main];if(s.aura)victims=targets;else if(s.splash)victims=this.enemies.filter(e=>!e.dead&&Math.hypot(position(this.path,e.progress).x-p.x,position(this.path,e.progress).y-p.y)<=s.splash);else if(s.chain){victims=[main];let from=p;while(victims.length<s.chain+(this.has('jump')?1:0)){const next=this.enemies.filter(e=>!e.dead&&!victims.includes(e)&&Math.hypot(position(this.path,e.progress).x-from.x,position(this.path,e.progress).y-from.y)<85).sort((a,b)=>b.progress-a.progress)[0];if(!next)break;victims.push(next);from=position(this.path,next.progress);}}
 this.effects.push({kind:s.splash?'blast':s.aura?'aura':'shot',sourceType:t.type,level:t.level,x,y,tx:p.x,ty:p.y,color:s.color,radius:s.splash||s.range});victims.forEach((e,i)=>{if(s.chain&&i)this.effects.push({kind:'shot',x:p.x,y:p.y,tx:position(this.path,e.progress).x,ty:position(this.path,e.progress).y,color:s.color});this.hit(e,damage*(s.chain?Math.pow(.78,i):1),t,s);});}
 this.enemies=this.enemies.filter(e=>!e.dead);if(this.lives<=0){this.lives=0;this.state='lost';return;}if(this.spawned===this.info.count&&!this.enemies.length){this.cash+=20+this.wave*2+(this.has('interest')?15:0);if(this.has('repair'))this.lives=Math.min(this.maxLives,this.lives+1);this.state=this.wave===FINAL_WAVE?'won':'planning';this.onWave?.(this.wave);}}
}

export function trailHealth(enemy, time) {
  if (enemy.hitAt == null) return enemy.hp;
  const fraction = Math.min(1, Math.max(0, (time - enemy.hitAt - .12) / .32));
  return enemy.hp + (enemy.trailStart - enemy.hp) * (1 - fraction);
}

// A checkpoint contains only the planning phase. Moving enemies and effect timers
// never cross a wave boundary. Rebuild the path and occupied cells from the map.
export function checkpoint(game) {
  if (game.state !== 'planning' || !game.wave) return null;
  const {difficulty, wave, cash, lives, kills, earned, shots, nextId, time} = game;
  return {
    version:2, map:game.map.id, difficulty, wave, cash, lives, kills, earned, shots, nextId, time,
    towers:game.towers.map(t=>({...t})), sold:game.sold.map(t=>({...t})), leaks:{...game.leaks}
  };
}

const natural = n => Number.isSafeInteger(n) && n >= 0;
const finite = n => Number.isFinite(n) && n >= 0;
const leakKinds = ['normal','fast','swarm','armor','boss'];

// Shared with the save manager. Never pass unchecked imported strings to the UI.
export function restoreGame(run, research=[]) {
  if (!run || ![1,2].includes(run.version) || !MAPS.some(m=>m.id===run.map) ||
      typeof run.difficulty!=='string' || !Object.hasOwn(DIFFICULTIES,run.difficulty) ||
      !natural(run.wave) || run.wave<1 || run.wave>=20 ||
      ![run.cash,run.kills,run.earned,run.shots,run.nextId,run.lives].every(natural) ||
      run.nextId===0 || !finite(run.time) || !run.lives || run.lives>DIFFICULTIES[run.difficulty].lives ||
      !Array.isArray(run.towers) || run.towers.length>COLS*ROWS ||
      !Array.isArray(run.sold) || run.sold.length>run.shots || !run.leaks || typeof run.leaks!=='object' ||
      Array.isArray(run.leaks) || !Object.entries(run.leaks).every(([k,n])=>leakKinds.includes(k)&&natural(n))) return null;
  const game = new Game({map:run.map, difficulty:run.difficulty, research});
  const ids = new Set(), occupied = new Set();
  for (const field of ['towers','sold']) {
    for (const t of run[field]) {
      if (!t || typeof t.type!=='string' || !Object.hasOwn(TOWERS,t.type) ||
          !['first','strong','last'].includes(t.target) || !natural(t.level) || t.level<1 || t.level>MAX_LEVEL ||
          ![t.id,t.spent,t.kills,t.shots].every(natural) || t.id>=run.nextId || ids.has(t.id) ||
          !finite(t.damage) || !Number.isFinite(t.cooldown) ||
          !Number.isInteger(t.x) || !Number.isInteger(t.y) || t.x<0 || t.y<0 || t.x>=COLS || t.y>=ROWS ||
          (field==='towers' && (game.road.has([t.x,t.y].join(',')) || game.stone.has([t.x,t.y].join(','))))) return null;
      if(field==='towers'){
        const key=t.x+','+t.y;
        if(occupied.has(key))return null;
        occupied.add(key);
        if(run.version===2 && !game.canBuild(t.x,t.y))return null;
      }
      ids.add(t.id);
      game[field].push({...t});
    }
  }
  for (const key of ['wave','cash','lives','kills','earned','shots','nextId','time']) game[key]=run[key];
  // Old layouts used free placement. Keep valid towers, return all other
  // investments (including ranks still locked) without a sale penalty.
  if(run.version===1){
    game.towers=game.towers.filter(t=>{
      if(t.level<=game.levelCap && game.map.pads.some(([x,y])=>x===t.x&&y===t.y))return true;
      game.cash+=t.spent;
      game.refunded=(game.refunded||0)+t.spent;
      if(t.damage>0)game.sold.push(t);
      return false;
    });
    if(!natural(game.cash))return null;
  }else if(game.towers.some(t=>t.level>game.levelCap))return null;
  game.leaks={...run.leaks};
  game.leaked=Object.entries(run.leaks).reduce((sum,[k,n])=>sum+n*(k==='boss'?5:1),0);
  return game;
}
