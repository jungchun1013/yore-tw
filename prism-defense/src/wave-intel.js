import {wavePreview,TOWERS,FINAL_WAVE} from './engine.mjs';
export const enemyNames = {normal: ['一般敵人', 0], fast: ['高速敵人', 1], armor: ['重甲敵人', 2], swarm: ['小型敵人', 3], boss: ['首領', 4]};
let previous = '';
export function updateWaveIntel(game, paused) {
  const ended = ['won', 'lost'].includes(game.state), preparing = game.state === 'planning';
  document.querySelector('#hint').textContent = ended ? game.state === 'won' ? '防守成功' : '防線失守' : paused ? '已暫停' : preparing ? '準備階段' : `第 ${game.wave} 波`;
  document.querySelector('#wave-preview-label').textContent = ended ? '' : preparing ? '・下一波情報：' : '・本波敵人：';
  const wave = Math.min(20, game.wave + (preparing ? 1 : 0)), key = ended ? 'ended' : String(wave);
  const formation=document.querySelector('#formation');
  const missing=game.missingTypes;
  const ward=wave===FINAL_WAVE&&!ended&&!game.fullDefense&&(preparing||!game.spawned||game.enemies.some(e=>e.kind==='boss'));
  const signature=[game.towers.length,missing,game.levelCap,ward].join('/');
  if(formation.dataset.state!==signature){
    formation.dataset.state=signature;
    formation.classList.toggle('ward',ward);
    formation.innerHTML=`<span>塔位 ${game.towers.length}/${game.map.pads.length}</span><span>塔種 ${Object.keys(TOWERS).length-missing.length}/${Object.keys(TOWERS).length}</span><span>上限 Lv.${game.levelCap}</span>`+
      (ward?'<strong>首領護盾未破</strong>':'')+
      (missing.length?'<span class="missing"><span>缺</span> '+missing.map(type=>'<span>'+TOWERS[type].name+'</span>').join(' ')+'</span>':'<span>塔種已齊</span>');
  }
  if (key === previous) return; previous = key;
  document.querySelector('#wave-enemies').innerHTML = ended ? '' : wavePreview(wave).map(({kind, count}) => {
    const [name, cell] = enemyNames[kind];
    return `<span class="enemy-preview" role="img" aria-label="${name}，${count} 隻" title="${name} × ${count}" style="background-position:${cell % 3 * 50}% ${Math.floor(cell / 3) * 100}%"></span>`;
  }).join('');
}
