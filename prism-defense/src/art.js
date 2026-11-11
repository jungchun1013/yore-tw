import{TOWERS,CELL,position}from './engine.mjs';
const images={};
const sources={garden:'garden',towers:'towers-pixel-v2',towerEdits:'towers-mixed-v4',cannon:'towers-original-trim-l2-r1',enemies:'baba'};
for(const[key,file]of Object.entries(sources)){const im=new Image();im.src=import.meta.env.BASE_URL+'art/'+file+'.png';images[key]=im;}
const ready=im=>im.complete&&im.naturalWidth>0;
export const artReady=()=>Object.values(images).every(ready);
const indexes={pulse:0,cannon:1,frost:2,beam:3,chain:4,bloom:5,normal:0,fast:1,armor:2,swarm:3,boss:4};
function object(c,key,index,x,y,size){if(key==='towers'&&index===1)key='cannon';else if(key==='towers'&&index===4)key='towerEdits';const im=images[key];if(!ready(im))return;const cell=im.naturalWidth/3;c.drawImage(im,index%3*cell,Math.floor(index/3)*cell,cell,cell,Math.round(x-size/2),Math.round(y-size*.78),size,size);}
const pathCache=new Map();
function road(game){if(pathCache.has(game.map.id))return pathCache.get(game.map.id);const cv=document.createElement('canvas');cv.width=288;cv.height=192;const c=cv.getContext('2d');c.lineCap='round';c.lineJoin='round';c.strokeStyle='#c3b19a';c.lineWidth=13;c.beginPath();game.map.points.forEach(([x,y],i)=>i?c.lineTo((x+.5)*16,(y+.5)*16):c.moveTo((x+.5)*16,(y+.5)*16));c.stroke();c.strokeStyle='#d9c8ae';c.lineWidth=10;c.stroke();for(let i=0;i<game.path.length;i++){const[x,y]=game.path[i];const n=(x*31+y*17)%7;c.fillStyle=i%3?'#c7b99f':'#eee0c3';c.fillRect(x*16+4+n,y*16+6+(i%4),i%2?2:1,1);}pathCache.set(game.map.id,cv);return cv;}
function fill(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
export function drawScene(c,game,selected,hover,buildType,flashes,particles,time){
 c.imageSmoothingEnabled=false;fill(c,0,0,576,384,'#dbe0c3');if(ready(images.garden))c.drawImage(images.garden,0,0,576,384);c.drawImage(road(game),0,0,576,384);
 // Lower ambient light only on the terrain; objects and gem highlights stay luminous.
 fill(c,0,0,576,384,'rgba(40,61,56,.36)');
 const end=game.path.at(-1);c.save();c.globalAlpha=.9;object(c,'towers',3,(end[0]+.5)*32,(end[1]+.5)*32,29);c.restore();
 const rangeT=selected||hover&&game.canBuild(hover.x,hover.y)&&{type:buildType,x:hover.x,y:hover.y,level:1};if(rangeT){const s=game.stats(rangeT);c.fillStyle=s.color;c.globalAlpha=.1;c.beginPath();c.arc((rangeT.x+.5)*32,(rangeT.y+.5)*32,s.range,0,Math.PI*2);c.fill();c.globalAlpha=.38;c.strokeStyle=s.color;c.lineWidth=.7;c.setLineDash([2,5]);c.stroke();c.setLineDash([]);c.globalAlpha=1;}
 if(hover&&!selected&&game.canBuild(hover.x,hover.y)){c.save();c.globalAlpha=.45;object(c,'towers',indexes[buildType],(hover.x+.5)*32,(hover.y+.5)*32,43);c.restore();}
 // Sort by ground contact so the small objects overlap like a miniature diorama.
 const actors=game.towers.map(t=>({y:(t.y+.5)*32,x:(t.x+.5)*32,t}));for(const e of game.enemies){const p=position(game.path,e.progress);actors.push({...p,e});}actors.sort((a,b)=>a.y-b.y);
 for(const a of actors){if(a.t){const t=a.t;gemLight(c,a.x,a.y,TOWERS[t.type].color,t,time);object(c,'towers',indexes[t.type],a.x,a.y,43);gemSpark(c,a.x,a.y,TOWERS[t.type].color,t,time);if(selected===t){c.fillStyle='#657c68';c.beginPath();c.moveTo(a.x-3,a.y-32);c.lineTo(a.x+3,a.y-32);c.lineTo(a.x,a.y-28);c.fill();}for(let i=0;i<t.level;i++)fill(c,a.x-5+i*3,a.y+10,2,1,'#9d825b');}else{const e=a.e,sz=e.kind==='boss'?44:e.kind==='swarm'?23:32;const bob=Math.round(Math.sin(time*8+e.id)*1);c.save();c.translate(a.x,a.y+bob);const breath=Math.sin(game.time*4+e.id)*(e.kind==='boss'?.025:.045);c.scale(1+breath,1-breath);object(c,'enemies',indexes[e.kind],0,0,sz);c.restore();if(e.slowUntil>game.time){c.globalAlpha=.6;fill(c,a.x-6,a.y+8,2,2,'#6eaebf');fill(c,a.x+4,a.y+7,2,2,'#6eaebf');c.globalAlpha=1;}if(e.hp<e.maxHp){fill(c,a.x-8,a.y-sz*.69,16,2,'#eee6d7');fill(c,a.x-8,a.y-sz*.69,16*Math.max(0,e.hp/e.maxHp),2,e.kind==='boss'?'#9690c5':'#6b9f9d');}}}
 for(const f of flashes){c.globalAlpha=Math.max(0,1-f.age/f.life);c.strokeStyle=f.color;c.lineWidth=f.kind==='blast'?2:1;if(f.kind==='shot'){c.beginPath();c.moveTo(Math.round(f.x),Math.round(f.y-11));c.lineTo(Math.round(f.tx),Math.round(f.ty-6));c.stroke();fill(c,f.tx-2,f.ty-7,4,4,'#fff0ce');}else{c.beginPath();c.arc(f.kind==='blast'?f.tx:f.x,f.kind==='blast'?f.ty:f.y,(f.kind==='blast'?f.radius:20)*(f.age/f.life),0,Math.PI*2);c.stroke();}}c.globalAlpha=1;
 for(const p of particles){c.globalAlpha=Math.max(0,1-p.age/p.life);fill(c,p.x,p.y+p.z,p.size,p.size,p.color);}c.globalAlpha=1;
}

function gemLight(c,x,y,color,t,time){
 const firing=t.cooldown>Math.max(0,TOWERS[t.type].rate-.14);c.save();c.globalCompositeOperation='screen';c.fillStyle=color;
 for(const[r,alpha]of[[25,.05],[17,.075],[9,firing?.18:.09]]){c.globalAlpha=alpha;for(let dy=-r;dy<=r;dy+=4){const half=Math.floor(Math.sqrt(Math.max(0,r*r-dy*dy))/4)*4;c.fillRect(Math.round(x-half),Math.round(y+dy-8),half*2,4);}}
 c.restore();
}
function gemSpark(c,x,y,color,t,time){
 const firing=t.cooldown>Math.max(0,TOWERS[t.type].rate-.14),shine=Math.sin(time*2+t.id*.7)>.8;
 if(!firing&&!shine)return;const dx=t.type==='chain'?5:0,dy=t.type==='bloom'?-17:t.type==='cannon'?-22:-25;
 c.save();c.globalCompositeOperation='screen';c.globalAlpha=firing?.95:.65;fill(c,x+dx-1,y+dy-2,2,5,'#fff2cf');fill(c,x+dx-3,y+dy,6,1,'#fff2cf');c.restore();
}
