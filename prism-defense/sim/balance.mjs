import {Game,TOWERS,MAPS} from '../src/engine.mjs';

// Slot indices refer to the order on each map, not to a global grid.
const openings={
 ribbon:[1,0,2,4,5,3,6,7],
 spiral:[0,1,6,2,3,5,4,7],
 switch:[0,1,3,4,6,5,2,7]
};
const lineup=['cannon','frost','pulse','beam','chain','bloom','cannon','pulse'];
export function plan(g,policy='mixed'){
 if(policy==='empty')return;
 const order=openings[g.map.id];
 for(const [i,index] of order.entries()){
  const [x,y]=g.map.pads[index];
  if(!g.canBuild(x,y))continue;
  const type=Object.hasOwn(TOWERS,policy)?policy:policy==='no-slow'&&lineup[i]==='frost'?'pulse':g.map.id==='switch'&&i===6?'beam':lineup[i];
  const t=g.build(type,x,y);
  if(!t)return;
  if(type==='beam')t.target='strong';
 }
 const priority={pulse:1,cannon:1.35,frost:.4,beam:1.1,chain:1.25,bloom:1};
 while(true){
  const score=t=>priority[t.type]/t.level;
  const best=g.towers.filter(t=>t.level<g.levelCap).sort((a,b)=>score(b)-score(a))[0];
  if(!best||!g.upgrade(best))break;
 }
}
export function simulate(map,difficulty,policy='mixed',research=[]){
 const g=new Game({map,difficulty,research});
 while(g.state==='planning'){
  plan(g,policy);g.startWave();
  while(g.state==='running'){g.tick(1/60);g.effects.length=0;}
 }
 return {map,difficulty,policy,state:g.state,wave:g.wave,lives:g.lives,leaked:g.leaked,kills:g.kills,towers:g.towers.length,seconds:Math.round(g.time),levels:g.towers.map(t=>t.level).join('/'),cash:g.cash,composition:g.towers.reduce((o,t)=>(o[t.type]=(o[t.type]||0)+1,o),{})};
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('/sim/balance.mjs')){
 const results=[];
 for(const m of MAPS)for(const d of ['calm','normal','hard'])for(const p of ['empty','pulse','mixed'])results.push(simulate(m.id,d,p));
 console.table(results);
}
