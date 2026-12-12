import {TOWERS,MAPS,DIFFICULTIES} from './engine.mjs';
import {enemyNames} from './wave-intel.js';

export function showRecords(map,difficulty,save) {
  for (const b of document.querySelectorAll('[data-difficulty]')) {
    const id=b.dataset.difficulty;
    b.classList.toggle('active',id===difficulty);
    b.querySelector('small').textContent='最佳 '+(save.best[map+':'+id]||0)+' / 20';
  }
  const resume=document.querySelector('#resume');
  const run=save.run;
  resume.hidden=!run;
  if(run) {
    const name=MAPS.find(m=>m.id===run.map).name;
    resume.textContent='續玩 '+name+' · '+DIFFICULTIES[run.difficulty].name+' · 第 '+(run.wave+1)+' 波';
  }
  document.querySelector('#begin').textContent=run?'開始新局 →':'開始遊戲 →';
}

export function resultMarkup(game,cores) {
  const leaks=Object.entries(game.leaks).map(([kind,n])=>`<span><span>${enemyNames[kind][0]}</span> × ${n}</span>`);
  const towers=[...game.towers,...game.sold].sort((a,b)=>b.damage-a.damage);
  const peak=towers[0]?.damage||1;
  const removed=new Set(game.sold);
  const body=towers.map(t=>`<tr><th><span>${TOWERS[t.type].name}</span> <small>Lv.${t.level} · ${String.fromCharCode(65+t.x)}${t.y+1}</small> ${removed.has(t)?'<small>已售</small>':''}</th>
    <td><i style="width:${100*t.damage/peak}%;background:${TOWERS[t.type].color}"></i><b>${Math.round(t.damage).toLocaleString()}</b></td><td>${t.kills}</td></tr>`).join('');
  return `<div class="result">
    <div class="eyebrow">${game.state==='won'?'FIELD COMPLETE':'FIELD REPORT'}</div>
    <h2>${game.state==='won'?'稜光，守住了。':'防線暫時失守。'}</h2>
    <div class="result-metrics"><div><strong>${game.wave}</strong><span>到達波次</span></div>
    <div><strong>${game.kills}</strong><span>擊破目標</span></div>
    <div><strong>+${game.earned}</strong><span>本局晶核</span></div></div>
    <p class="leak-report"><span>漏怪</span>${leaks.join('')||'<span>無</span>'}</p>
    ${body?`<div class="damage-list"><table><thead><tr><th>防禦塔</th><th>實際傷害</th><th>擊破</th></tr></thead><tbody>${body}</tbody></table></div>`:''}
    <div class="report-actions"><button id="retry" class="primary">重新佈陣</button><button id="result-lab"><span>研究樹 ↗</span> ◈ ${cores}</button></div>
  </div>`;
}
