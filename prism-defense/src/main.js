import './style.css';
import {modes} from './overlays.js';
import {showRecords,resultMarkup} from './report.js';
import {checkpoint,restoreGame,MAX_LEVEL} from './engine.mjs';
import './research.css';
import {researchTree,researchDetail,preloadResearchArt} from './research.js';
import {drawScene,artReady} from './art.js';
import {BossLighting} from './boss-lighting.mjs';
import {BoardCamera} from './camera.mjs';
import {mountMapControls} from './map-controls.js';
import {AutoWaves} from './auto-waves.mjs';
import {updateWaveIntel} from './wave-intel.js';
import {mapPreview} from './map-preview.js';
import {VIEW,screenToCell,cellCenter} from './projection.mjs';
import {Game,TOWERS,RESEARCH,MAPS,DIFFICULTIES,COLS,ROWS,CELL,position,waveInfo} from './engine.mjs';
const $=s=>document.querySelector(s);
const symbols={pulse:'◇',cannon:'■',frost:'⬡',beam:'△',chain:'ϟ',bloom:'✚'};
const defaults={cores:3,learned:[],best:{},sound:false,fx:true};
let save;try{save=JSON.parse(localStorage.getItem('prism-defense-v1'))||{};}catch{save={};}
save={...defaults,...save};save.cores=Math.max(0,Math.min(999,Number(save.cores)||0));save.best=save.best&&typeof save.best==='object'?save.best:{};save.learned=Array.isArray(save.learned)?[...new Set(save.learned)].filter(x=>RESEARCH.some(r=>r.id===x)):[];
if(typeof save.mode!=='string'||!Object.hasOwn(modes,save.mode)) save.mode='stars';
if(save.run && !restoreGame(save.run)) delete save.run;
const persist=()=>{try{localStorage.setItem('prism-defense-v1',JSON.stringify(save));}catch{toast('儲存空間不可用；本次仍可繼續遊玩。');}};
let selectedResearch='power',lastDetails='';
const autoWaves=new AutoWaves();
const camera=new BoardCamera(VIEW.width,VIEW.height);let mapControls;
let bossLighting=new BossLighting();
let game,buildType='pulse',selected=null,hover=null,speed=1,paused=false,map='ribbon',difficulty='normal',particles=[],flashes=[],toastUntil=0,resultShown=false,audio;
$('#app').innerHTML=`<header><div class="brand"><h1><span class="logo">◈</span>稜光防線</h1><small>PRISM DEFENSE / PIXEL STRATEGY</small></div></header><main class="page"><div class="topline"><div><h2 id="map-name"></h2></div><div class="metrics"><div class="metric"><span><span class="metric-english">WAVE / </span>波次</span><b id="wave"></b></div><div class="metric money"><span><span class="metric-english">CRYSTAL / </span>資金</span><b id="cash"></b></div><div class="metric life"><span><span class="metric-english">INTEGRITY / </span>生命</span><b id="lives"></b></div></div></div><div class="layout"><div><div class="board-wrap"><canvas id="board-ambient" class="board-ambient" width="96" height="64" aria-hidden="true"></canvas><canvas id="board" width="1152" height="768" tabindex="0" aria-label="選擇防禦塔後，點金色加號建造。可用下方按鈕、滾輪或雙指縮放，放大後拖曳。"></canvas><div id="pause-label" hidden>已暫停</div><div id="toast" role="status"></div></div><div class="map-toolbar"><button id="display-mode" title="切換塔的標記與戰鬥狀態"><span aria-hidden="true">✦</span> <span id="mode-name"></span></button><span title="滾輪／雙指縮放，放大後拖曳">地圖縮放</span><div class="map-zoom" role="group" aria-label="地圖縮放"><button id="zoom-out" aria-label="縮小地圖" title="縮小地圖">−</button><button id="zoom-reset" aria-label="重設地圖縮放" title="回到完整地圖">100%</button><button id="zoom-in" aria-label="放大地圖" title="放大地圖">＋</button></div></div><div id="formation" class="formation" role="status"></div><div class="wave-track" id="wave-track"></div><div id="wave-intel" class="wave-intel" aria-live="polite"><span id="hint"></span><span id="wave-preview-label"></span><span id="wave-enemies"></span></div><div class="controls"><div><button id="next" class="primary">開始第 1 波 →</button><button id="pause">暫停</button><button id="speed">1×</button><button id="auto-start" aria-pressed="false" aria-label="自動開始下一波">自動</button></div><div><button id="lab" class="primary">研究樹 <span id="cores"></span></button><button id="help" aria-label="遊戲說明">遊戲說明</button></div></div></div><aside class="sidebar"><section class="panel"><div class="panel-title"><h3>防禦陣列</h3></div><div class="tower-grid">${Object.entries(TOWERS).map(([k,t],i)=>`<button class="tower-button ${k==='pulse'?'active':''}" data-build="${k}" title="${t.desc}"><span class="object-icon object-${k}" aria-hidden="true"></span><span>${t.name}</span><small>${t.cost} ◇</small></button>`).join('')}</div></section><section class="panel" id="details"></section></aside></div><footer><div class="footer-info"><span class="keyboard-hint">Enter 開始 · Space 暫停 · Z 減速 · X 加速</span></div><div class="footer-actions"><button id="restart">重開新局</button><button id="settings" aria-label="開啟設定">設定</button></div></footer></main><dialog id="setup"><div class="modal-head"><div><h2>地圖難度選擇</h2></div><button class="close" data-close="setup" aria-label="關閉">×</button></div><p class="muted">填滿 8 個金色塔位，集齊 6 種塔才能擊破最終首領的護盾。</p><div class="map-selection"><div class="start-options">${MAPS.map(m=>`<button class="map-option ${m.id===map?'active':''}" data-map="${m.id}"><b>${m.name}</b><small>${m.desc}</small></button>`).join('')}</div><div class="map-plan"><div id="map-plan-art">${mapPreview(MAPS.find(m=>m.id===map))}</div></div></div><div class="eyebrow difficulty-label">選擇難度</div><div class="difficulty-options">${Object.entries(DIFFICULTIES).map(([k,d])=>`<button data-difficulty="${k}" class="${k===difficulty?'active':''}"><span>${d.name}</span><small></small></button>`).join('')}</div><div class="modal-bottom setup-actions"><button id="resume" hidden></button><button id="begin" class="primary">開始遊戲 →</button></div></dialog><dialog id="research"><div class="modal-head"><div><div class="eyebrow">PERMANENT RESEARCH</div><h2>技能樹</h2><p class="muted" id="lab-balance"></p></div><button class="close" data-close="research" aria-label="關閉研究">×</button></div><div class="research-layout"><div class="research-tree" id="research-tree" role="group" aria-label="由下往上解鎖的研究樹"></div><section id="research-detail" aria-label="技能詳細資訊" aria-live="polite"></section></div><div class="modal-bottom"><span>每突破 2 波的新紀錄 +1 晶核；首次通關 +4。研究永久保留。</span><button id="respec">免費重置並退還晶核</button></div></dialog><dialog id="result"></dialog><dialog id="instructions"><div class="modal-head"><h2>遊戲說明</h2><button class="close" data-close="instructions" aria-label="關閉說明">×</button></div><div class="instructions"><p>點地圖下方的標記按鈕，依序切換星等、升級進度、狀態與極簡。防禦塔在第 5 級和第 9 級變換外型。1～4 級看斜槓數，5～8 級看四角星數，9 級滿級顯示金色太陽。</p><p>進度條表示現有資金能支付多少升級費。綠色可升級，紫色要先守完首領波，金色已滿級。</p><p>血條上方的盾牌代表護甲，冰藍四角星表示減速層數。狀態模式下，星芒的四格蓄滿後，下一擊傷害加倍。</p><p>每波守住後自動存檔。中途離開可從下一波的準備階段續玩。新局完成第一波會取代舊進度。</p><p>選擇防禦塔，點金色加號建造。</p><p>填滿 8 個金色塔位，集齊 6 種塔才能擊破最終首領的護盾。</p><p>開局上限 3 級。守住第 5、10、15 波後，上限依序升到 5、7、9 級。</p><p>點選已建的塔升級、更改攻擊目標、或出售（退還 75%）。</p><p>選擇開始啟動一波敵人攻勢。可以在開始前的準備階段慢慢思考配置，也可以在戰鬥中追加建造。</p><p>一般敵人突破扣 1 點生命，第 5、10、15 波首領扣 5 點。第 20 波首領突破就會失守。</p><p>點亮研究樹改善火力、控制或經濟。開局資金研究會在下一場生效，其餘於攻勢前準備階段生效。</p><p>可以隨時暫停、開啟 2×／3× 加速。</p></div></dialog><dialog id="settings-dialog"><div class="modal-head"><h2>設定</h2><button class="close" data-close="settings-dialog" aria-label="關閉設定">×</button></div><div class="settings-options"><label for="settings-sound"><span>音效</span><input id="settings-sound" type="checkbox"></label><label for="settings-fx"><span>完整粒子效果</span><input id="settings-fx" type="checkbox"></label></div><p class="font-license muted">字型 Cubic 11 · <a href="./fonts/Cubic_11-OFL.txt" target="_blank" rel="noopener">SIL Open Font License</a></p></dialog>`;
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('visible');toastUntil=performance.now()+2500;}
function tone(freq=400){if(!save.sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.025,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.09);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.1);}catch{}}
let ownsRun=false;
function savePlan() {
  if(game.state!=='planning'||!game.wave||!ownsRun) return;
  save.run=checkpoint(game);
  persist();
}
function newGame(resume=false) {
  autoWaves.reset();
  lastDetails='';camera.reset();mapControls?.sync();bossLighting=new BossLighting();
  const restored=resume && restoreGame(save.run,save.learned);
  game=restored||new Game({map,difficulty,research:save.learned});
  ownsRun=!!restored;
  selected=null;hover=null;particles=[];flashes=[];paused=false;resultShown=false;simAcc=0;
  game.onWave=w=>{
    const key=game.map.id+':'+game.difficulty;
    const old=Number(save.best[key])||0;
    if(w>old){
      const earned=Math.floor(w/2)-Math.floor(old/2)+(w===20?4:0);
      save.cores+=earned;game.earned+=earned;save.best[key]=w;
      if(earned)toast(`新紀錄！獲得 ${earned} 顆研究晶核`);
    }
    ownsRun=true;
    save.run=checkpoint(game);
    persist();
    tone(700);
  };
  update(true);
  if(game.refunded)toast('舊佈陣已退回 '+game.refunded+' ◇，請重新布塔。');
}
function setup() {
  map=game.map.id;difficulty=game.difficulty;
  for(const b of document.querySelectorAll('[data-map]')) b.classList.toggle('active',b.dataset.map===map);
  $('#map-plan-art').innerHTML=mapPreview(game.map);
  showRecords(map,difficulty,save);
  $('#setup').showModal();
}
function setMode(mode) {
  save.mode=mode;
  $('#display-mode').dataset.mode=mode;
  $('#mode-name').textContent=modes[mode];
  $('#display-mode span').textContent={stars:'✦',progress:'▰',status:'❄',minimal:'○'}[mode];
}
function research(){const locked=game?.state==='running';$('#lab-balance').textContent=`可用晶核 ${save.cores} · 已完成 ${save.learned.length} / 15 項${locked?' · 戰鬥中只供檢視':''}`;const focus=document.activeElement?.dataset.research;$('#research-tree').innerHTML=researchTree(RESEARCH,save.learned,selectedResearch,save.cores,locked);$('#research-detail').innerHTML=researchDetail(RESEARCH.find(n=>n.id===selectedResearch),RESEARCH,save,locked);$('#respec').disabled=locked||!save.learned.length;if(focus)$('#research-tree [data-research="'+focus+'"]').focus({preventScroll:true});}

function update(force=false){$('#map-name').textContent=`地圖：${game.map.name} · 難度：${game.rules.name}`;$('#wave').textContent=`${String(game.wave).padStart(2,'0')} / 20`;$('#cash').textContent=Math.floor(game.cash);$('#lives').textContent=`${game.lives} / ${game.maxLives}`;$('#cores').textContent=`◈ ${save.cores}`;$('#next').disabled=game.state!=='planning';$('#next').textContent=game.state==='running'?'波次進行中':game.state==='won'?'已完成全部波次':game.state==='lost'?'防線失守':`開始第 ${game.wave+1} 波 →`;$('#pause').textContent=paused?'繼續':'暫停';$('#pause').classList.toggle('primary',paused);$('#pause').setAttribute('aria-pressed',String(paused));$('#pause-label').hidden=!paused;$('#speed').textContent=speed+'×';$('#settings-sound').checked=!!save.sound;$('#settings-fx').checked=!!save.fx;updateWaveIntel(game,paused);const auto=$('#auto-start');auto.setAttribute('aria-pressed',String(autoWaves.enabled));auto.disabled=['won','lost'].includes(game.state);auto.textContent=autoWaves.enabled?'自動：開':'自動：關';auto.classList.toggle('primary',autoWaves.enabled);auto.title=autoWaves.enabled?(game.state==='planning'?'關閉自動（'+Math.ceil(autoWaves.remaining)+'秒後開始）':'關閉自動'):'開啟自動';$('#wave-track').innerHTML=Array.from({length:20},(_,i)=>`<span class="${(i+1)%5===0?'boss ':''}${i+1<game.wave||i+1===game.wave&&game.state!=='running'?'done':i+1===game.wave?'now':''}"></span>`).join('');
 if(selected&&!game.towers.includes(selected))selected=null;const t=selected,s=t?game.stats(t):TOWERS[buildType],detailKey=JSON.stringify([t?.id,buildType,t?.level,t?.kills,t?.target,game.levelCap,game.cash,game.state,[...game.research]]);if(document.activeElement?.id!=='target'&&detailKey!==lastDetails){lastDetails=detailKey;$('#details').innerHTML=`<div class="panel-title"><h3>${t?'防禦塔資訊':'建造預覽'}</h3></div><div class="detail-identity"><div class="detail-object object-icon object-${t?.type||buildType}" aria-hidden="true"></div><h3 class="selected-name" style="color:${s.color}">${s.name}${t?' Lv.'+t.level:''}</h3></div><p class="muted">${s.desc}</p><div class="detail-stats"><div><span>傷害 </span><b>${Math.round(s.damage)}</b></div><div><span>間隔 </span><b>${s.rate.toFixed(2)}s</b></div><div><span>射程 </span><b>${(s.range/CELL).toFixed(1)} 格</b></div><div><span>${t?'擊破':'建造'} </span><b>${t?t.kills:game.cost(buildType)+' ◇'}</b></div></div>${t?`<label class="target">攻擊優先<select id="target"><option value="first" ${t.target==='first'?'selected':''}>最接近終點</option><option value="strong" ${t.target==='strong'?'selected':''}>血量最多</option><option value="last" ${t.target==='last'?'selected':''}>最接近入口</option></select></label><div class="detail-actions"><button id="upgrade" ${t.level>=game.levelCap||game.cash<game.upgradeCost(t)||['won','lost'].includes(game.state)?'disabled':''}>${t.level>=MAX_LEVEL?'已達上限':t.level>=game.levelCap?'守完第 '+((game.levelCap-1)/2*5)+' 波解鎖':'升級 '+game.upgradeCost(t)+' ◇'}</button><button id="sell">出售 +${Math.floor(t.spent*.75)}</button></div>`:''}`;}
 document.querySelectorAll('[data-build]').forEach(b=>{b.classList.toggle('active',b.dataset.build===buildType&&!selected);b.querySelector('small').textContent=game.cost(b.dataset.build)+' ◇';});if(force)draw();}
const cv=$('#board'),ctx=cv.getContext('2d'),scene=document.createElement('canvas');scene.width=cv.width;scene.height=cv.height;const sceneCtx=scene.getContext('2d'),ambient=$('#board-ambient'),ambientCtx=ambient.getContext('2d');let lastAmbient=0;ctx.imageSmoothingEnabled=false;
mapControls=mountMapControls(cv,camera,{onPick:selectAt,onHover:p=>hover=p?screenToCell(p.x,p.y):null});let simAcc=0,uiTime=0,last=performance.now(),fxSeed=91;
function rand(){fxSeed=(fxSeed*1664525+1013904223)>>>0;return fxSeed/4294967296;}
function fx(){for(const f of game.effects.splice(0)){if(f.kind==='kill'||f.kind==='leak'){for(let i=0;i<(save.fx?f.size*2:3);i++)particles.push({x:f.x,y:f.y,shard:save.fx&&f.kind==='kill',z:-4,vx:(rand()-.5)*100,vy:(rand()-.5)*100,vz:-50-rand()*60,age:0,life:.38+rand()*.42,color:f.color,size:rand()>.7?3:2});tone(f.kind==='leak'?130:300+rand()*200);}else flashes.push({...f,age:0,life:f.kind==='blast'?.25:.14});}if(particles.length>450)particles.splice(0,particles.length-450);}
function draw(){sceneCtx.setTransform(2,0,0,2,0,0);drawScene(sceneCtx,game,selected,hover,buildType,flashes,particles,performance.now()/1000,{mode:save.mode,strength:bossLighting.strength,reducedEffects:!save.fx});ctx.setTransform(2,0,0,2,0,0);ctx.drawImage(scene,0,0,2,2,0,0,VIEW.width,VIEW.height);ctx.save();ctx.translate(VIEW.width/2*(1-camera.zoom)+camera.x,VIEW.height/2*(1-camera.zoom)+camera.y);ctx.scale(camera.zoom,camera.zoom);ctx.drawImage(scene,0,0,VIEW.width,VIEW.height);ctx.restore();ambient.style.opacity=String(bossLighting.strength*.6);if(bossLighting.strength&&performance.now()-lastAmbient>80){ambientCtx.drawImage(cv,0,0,cv.width,cv.height,0,0,ambient.width,ambient.height);lastAmbient=performance.now();}cv.dataset.art=artReady()?'painted':'loading';cv.dataset.projection='isometric';cv.dataset.bossActive=String(bossLighting.active);cv.dataset.bossLighting=bossLighting.strength.toFixed(3);}
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;const dialogOpen=!!document.querySelector('dialog[open]');if(!paused&&!dialogOpen){simAcc+=dt*speed;while(simAcc>=1/60){game.tick(1/60);simAcc-=1/60;}autoWaves.update(game,dt);bossLighting.update(game,dt);fx();for(const p of particles){p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vz+=260*dt;p.vx*=Math.pow(.25,dt);p.vy*=Math.pow(.25,dt);if(p.z>0){p.z=0;p.vz*=-.4;if(Math.abs(p.vz)<8)p.vz=0;}}particles=particles.filter(p=>p.age<p.life);for(const f of flashes)f.age+=dt;flashes=flashes.filter(f=>f.age<f.life);}uiTime+=dt;if(uiTime>.15){update();uiTime=0;}if(!resultShown&&['lost','won'].includes(game.state)){resultShown=true;
  if(ownsRun && game.state==='lost'){delete save.run;persist();}
  $('#result').innerHTML=resultMarkup(game,save.cores);
  $('#result').showModal();}if(performance.now()>toastUntil)$('#toast').classList.remove('visible');draw();requestAnimationFrame(frame);}
function pick(x,y){const tower=game.towers.find(t=>t.x===x&&t.y===y);if(tower){selected=tower;update();return;}selected=null;if(!game.canBuild(x,y)){toast(game.stone.has(x+','+y)?'灰石地不可建造。':'請點金色加號建造。');return;}if(game.cash<game.cost(buildType)){toast('資金不足，先擊破敵人或調整配置。');return;}if(game.build(buildType,x,y)){savePlan();tone(500);update();}}
function selectAt(p){
 const cell=screenToCell(p.x,p.y);
 if(cell&&game.canBuild(cell.x,cell.y)){hover=cell;pick(cell.x,cell.y);return;}
 const tower=game.towers.map(t=>({t,p:cellCenter(t.x,t.y)})).sort((a,b)=>b.p.y-a.p.y||b.p.x-a.p.x).find(a=>p.x>=a.p.x-16&&p.x<=a.p.x+16&&p.y>=a.p.y-35&&p.y<=a.p.y+4);if(tower){selected=tower.t;hover={x:selected.x,y:selected.y};update();return;}if(cell){hover=cell;pick(cell.x,cell.y);}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.close){$('#'+b.dataset.close).close();return;}if(b.dataset.build){buildType=b.dataset.build;selected=null;update();return;}if(b.dataset.map){map=b.dataset.map;document.querySelectorAll('[data-map]').forEach(x=>x.classList.toggle('active',x===b));$('#map-plan-art').innerHTML=mapPreview(MAPS.find(m=>m.id===map));showRecords(map,difficulty,save);return;}if(b.dataset.difficulty){difficulty=b.dataset.difficulty;document.querySelectorAll('[data-difficulty]').forEach(x=>x.classList.toggle('active',x===b));return;}if(b.dataset.research){selectedResearch=b.dataset.research;research();return;}if(b.dataset.upgradeResearch){const n=RESEARCH.find(n=>n.id===b.dataset.upgradeResearch);if(!n||game.state==='running'||save.learned.includes(n.id)||save.cores<n.cost||!n.requires.every(k=>save.learned.includes(k)))return;save.cores-=n.cost;save.learned.push(n.id);if(game.state==='planning')game.research=new Set(save.learned);persist();research();update();$('#research-tree [data-research="'+n.id+'"]').focus({preventScroll:true});tone(800);return;}

 switch(b.id){
 case'display-mode':{
   const names=Object.keys(modes);
   setMode(names[(names.indexOf(save.mode)+1)%names.length]);
   persist();draw();break;
 }
 case'resume':case'begin':$('#setup').close();newGame(b.id==='resume');preloadResearchArt().then(()=>{if(!$('#research').open)research();}).catch(()=>{});break;case'lab':case'result-lab':preloadResearchArt().catch(()=>{});research();$('#research').showModal();$('#research').scrollTop=0;break;case'help':$('#instructions').showModal();break;case'settings':update();$('#settings-dialog').showModal();break;case'next':if(game.startWave()){paused=false;update();}break;case'pause':paused=!paused;update();break;case'speed':speed=speed===3?1:speed+1;update();break;case'auto-start':autoWaves.toggle();update();break;case'upgrade':if(selected && game.upgrade(selected))savePlan();update();break;case'sell':if(selected && game.sell(selected))savePlan();selected=null;update();break;case'restart':setup();break;case'retry':$('#result').close();setup();break;case'respec':save.cores+=save.learned.reduce((sum,k)=>sum+(RESEARCH.find(n=>n.id===k)?.cost||0),0);save.learned=[];if(game.state==='planning')game.research=new Set();persist();research();update();break;}});
document.addEventListener('change',e=>{if(e.target.id==='target'&&selected){selected.target=e.target.value;savePlan();}if(e.target.id==='settings-sound'){save.sound=e.target.checked;persist();tone();update();}if(e.target.id==='settings-fx'){save.fx=e.target.checked;persist();update();}});
document.addEventListener('keydown',e=>{
 if(e.repeat||document.querySelector('dialog[open]')||['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='Enter'){if(['BUTTON','A'].includes(e.target.tagName))return;e.preventDefault();if(game.startWave())paused=false;update();}
 if(e.code==='Space'){e.preventDefault();paused=!paused;update();}
 if(e.code==='KeyZ'||e.code==='KeyX'){e.preventDefault();speed=Math.max(1,Math.min(3,speed+(e.code==='KeyZ'?-1:1)));update();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.state==='running'){paused=true;update();}});
if(matchMedia('(prefers-reduced-motion: reduce)').matches)save.fx=false;
setMode(save.mode);newGame(!!save.run);setup();requestAnimationFrame(frame);
if(import.meta.env.DEV)window.__prism={get game(){return game;},get save(){return save;},get paused(){return paused;}};
