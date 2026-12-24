import { mulberry32 } from '../core/rng';
import { lang, tr } from '../core/i18n';
import { AREAS, MON, areaOf, type MonDef } from '../data/areas';
import { CREATURE_DYES, DYE_WORD, creatureUrl } from '../data/creatures';
import { OBSERVATIONS } from '../data/observations';
import { raceOf } from '../data/races';
import { NOTE_THRESHOLDS } from '../game/fieldbook';
import { canRecruit } from '../game/recruitment';
import { OFFLINE_CAP, REBIRTH_AGE, YEAR_SEC } from '../game/state';
import type { L, Save } from '../game/types';
import { badges } from './badges';
import { icon } from './icons';
import { journeyHtml } from './journey';
import { ART, artSrc } from './sprites';
import './chronicle.css';

// A shared pixel tile, clipped per creature. Never consume the combat random stream.
let noiseTile = '';
export function signalTexture(): string {
  if (noiseTile) return noiseTile;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 96;
  const ctx = tile.getContext('2d')!;
  const rand = mulberry32(4429);
  for (let y = 0; y < tile.height; y++) {
    for (let x = 0; x < tile.width; x++) {
      // Let the same charcoal silhouette show through between signal flecks.
      const haze = .08 * Math.sin(x * .12 + Math.cos(y * .23)) + .12 * rand();
      const n = rand();
      ctx.fillStyle = n > .96 ? '#938fa6' : n < .08 ? '#1f1e2a' : `rgba(110, 105, 184, ${Math.max(0, haze)})`;
      ctx.fillRect(x, y, 1, 1);
    }
    if (rand() < .17) {
      ctx.fillStyle = rand() < .5 ? '#6dbfcc' : '#be70a1';
      ctx.fillRect(Math.floor(rand()*90), y, 6 + Math.floor(rand()*24), 1);
    }
  }
  noiseTile = `url(${tile.toDataURL()})`;
  return noiseTile;
}

export interface PageSelection { area: string; key: string; dye?: string; mode?: 'book' | 'history' | 'notes' }

function journalModes(selection: PageSelection, count: number): string {
  const tabs = ([
    ['book', { zh: '生物誌', en: 'Bestiary' }],
    ['history', { zh: '大事記', en: 'History' }],
    ['notes', { zh: '探索筆記', en: 'Notes' }],
  ] as const).map(([key, name]) =>
    `<button data-a="journalMode" data-k="${key}" aria-pressed="${(selection.mode ?? 'book') === key}">${tr(name)}</button>`
  ).join('');
  return `<nav class="journal-modes">${tabs}<small title="${tr({zh:'已辨識',en:'Identified'})}">${count} / ${MON.length}</small></nav>`;
}

function historyPage(s: Save): string {
  if (!s.chronicle.length) return `<p class="dim">${tr({ zh: '這一頁還沒有字跡。', en: 'The page is still blank.' })}</p>`;
  let previous = -1;
  return [...s.chronicle].reverse().map(e => {
    const area = areaOf(e.area);
    const def = area.mons.find(d => d.key === e.key);
    const known = def && s.fieldbook[def.key]?.dyes.length;
    const life = Number(e.life) + 1;
    const heading = previous === life ? '' : `<div class="journal-life">${tr({ zh: `第 ${life} 世`, en: `Life ${life}` })}</div>`;
    previous = life;
    const age = tr({zh: `${Number(e.age)} 歲`, en: `Age ${Number(e.age)}`});
    let target = '', label = '', place = '';
    if (e.kind === 'arrival') {
      target = `data-a="journalArea" data-k="${area.key}"`;
      label = tr({ zh: '初抵', en: 'First arrival' });
      place = tr(area.name);
    } else if (e.kind === 'rebirth') {
      label = tr({ zh: '轉生', en: 'Reborn' });
      place = tr(raceOf(e.key).name);
    } else {
      // A victory in the mist leaves a blank until a clear sighting fills in the name.
      if (known) target = `data-a="entry" data-area="${area.key}" data-k="${def.key}"`;
      const name = known ? tr(def.name) : tr({ zh: '？？？', en: '???' });
      label = e.kind === 'victory'
        ? tr({ zh: `初次擊敗 ${name}`, en: `First victory over ${name}` })
        : tr({ zh: `${name} 加入同行`, en: `${name} joined me` });
      place = tr(area.name);
    }
    const tag = target ? 'button' : 'div';
    return `${heading}<${tag} class="memory" ${target}><small>${age}</small>${label}<small>${place}</small></${tag}>`;
  }).join('');
}

function explorationPage(s: Save, cp: number): string {
  const sightings = Object.values(s.fieldbook);
  const inDanger = AREAS.some(a => a.dread && (s.area === a.key || s.visited?.includes(a.key)));
  const metBoss = AREAS.some(a => (s.area === a.key || s.visited?.includes(a.key))
    && a.mons.some(d => d.boss && s.fieldbook[d.key]?.dyes.length));
  const notes = [journeyHtml(s, cp)];
  const write = (symbol: string, title: L, text: L) => {
    notes.push(`<article class="journal-note"><header>${icon(symbol, 'gi sm')}${tr(title)}</header><p>${tr(text)}</p></article>`);
  };
  write('map', { zh: '井邊的腳印', en: 'Tracks by the well' }, {
    zh: '草原的井邊有幾行腳印。每到一處，我先描下影子，等看清了才補上名字。',
    en: 'Tracks circle the well. At each new place I sketch the shadows first. Names can wait until I see clearly.',
  });
  const minutes = Math.ceil(((REBIRTH_AGE - s.age) * YEAR_SEC - s.ageT) / 60);
  write('rebirth', {zh:'井壁的刻度', en:'Lines on the stone'}, {
    zh:`每 ${YEAR_SEC / 60} 分鐘，我就長一歲。${minutes > 0 ? `再過約 ${minutes} 分鐘就滿 ${REBIRTH_AGE} 歲。` : ''}成年後，點金幣下方的「轉生」能先看來世的模樣。選了「沉入深淵」，這一世才結束。`,
    en:`I age a year every ${YEAR_SEC / 60} minutes. ${minutes > 0 ? `I turn ${REBIRTH_AGE} in about ${minutes} min. ` : ''}Once I come of age, Rebirth below my gold gives me a glimpse of my next life. This one ends only when I choose Sink into the Abyss.`,
  });
  write('skills', {zh:'睡夢中的劍聲', en:'Blades in my sleep'}, {
    zh:`睡著了，劍聲也沒停。離開超過一分鐘，回來時會看到「離線戰果」，最多結算 ${OFFLINE_CAP / 3600} 小時。裝不下的裝備只能留在原地，睡前記得騰些空位。升級得到的技能點，連下一世都能用。`,
    en:`I fight even while I sleep. If I'm away for over a minute, I see up to ${OFFLINE_CAP / 3600} hours of offline results on my return. I leave behind what I cannot carry. Best make room before I sleep. The AP I earn from levelling carries over to my next life.`,
  });
  if (sightings.some(e => e.fights)) write('int', {zh:'頁角的刻痕', en:'Notches in the margin'}, {
    zh: '每次交手，不論輸贏，都在頁角刻一筆。第一、第三、第十筆旁，總有新發現。',
    en: 'Win or lose, I mark each fight in the margin. Beside the first, third and tenth marks I always find something new.',
  });
  if (inDanger || s.visited?.some(key => key !== 'meadow')) write('skills', {zh:'擦不乾的墨', en:'Ink that never dries'}, {
    zh: '對手的戰力一到我的兩倍，字就暈開了。等我強些再來，或許能看清牠的模樣。',
    en: 'The ink runs when a foe is twice as strong as I am. If I return stronger, I might see its face.',
  });
  if (MON.some(d => canRecruit(s, d.key))) write('pets', {zh:'第三次回頭', en:'The third glance'}, {
    zh: '交手三回，看清模樣，我才認得哪些生靈願意同行。同族裡也只有少數友善。勝得越輕鬆，運氣越好，牠們越願意跟來。',
    en: 'After three bouts and a clear sighting, I can tell which kinds might follow me. Only a few are friendly. A sure victory and a little luck help.',
  });
  if (metBoss) write('slot-weapon', {zh:'未合的傷口', en:'An open wound'}, {
    zh: '同一種生靈，換了地方就未必是頭目。若我倒下，再遇見這裡的頭目，牠仍帶著上回的傷。',
    en: 'A creature that rules one place may be ordinary elsewhere. If I fall, the boss here still bears its wounds when we meet again.',
  });
  if (s.pets.length || s.chronicle.some(e => e.kind === 'companion')) write('pets', {zh:'兩行足跡', en:'Two sets of tracks'}, {
    zh: '旁邊多了一行小腳印。夥伴施法也會耗去魔力。若旅途需要醫者，收留時可以只挑會療傷的。',
    en: 'A second trail runs beside mine. My pal spends MP on spells too. If I need a healer, I can choose to keep only those who know how.',
  });
  if (s.counters.deaths && inDanger) write('int', {zh:'井裡的回聲', en:'Echoes in the well'}, {
    zh: '在深處倒下，會折損心神。回到草原歇一歇，耳邊的低語才會漸漸散去。',
    en: 'Falling in the depths costs me sanity. Back in the meadow, the whispers slowly fade.',
  });
  if (s.counters.rebirths) write('rebirth', {zh:'自己的筆跡', en:'My own handwriting'}, {
    zh: '醒來時，手比昨天小了一圈。上一世長出的本事留了一成，寫下的字卻一個也沒少。',
    en: 'I woke with smaller hands. A tenth of the strength I gained in my last life stayed with me. So did every word I wrote.',
  });
  return notes.join('');
}

const palette = (def: MonDef) => def.dyes ?? CREATURE_DYES[def.art];

export function journalHtml(s: Save, selection: PageSelection, cp: number): string {
  const modes = journalModes(selection, MON.filter(d => s.fieldbook[d.key]?.dyes.length).length);
  if (selection.mode === 'history') return modes + historyPage(s);
  if (selection.mode === 'notes') return modes + explorationPage(s, cp);
  const area = areaOf(selection.area);
  const index = AREAS.indexOf(area);
  const reached = s.area === area.key || s.visited?.includes(area.key);
  const unknown = tr({ zh: '？？？', en: '???' });
  const turn = (step: number, title: string) => {
    const next = AREAS[(index + step + AREAS.length) % AREAS.length];
    return `<button data-a="journalArea" data-k="${next.key}" aria-label="${title}">${step < 0 ? '◀' : '▶'}</button>`;
  };
  const heading = modes + `<div class="regions">${turn(-1, tr({zh:'上一區', en:'Previous area'}))}
    <span>${reached ? tr(area.name) : unknown}</span>
    ${turn(1, tr({zh:'下一區', en:'Next area'}))}</div>`;
  if (!reached) return heading;

  const def = area.mons.find(d => d.key === selection.key) ?? area.mons[0];
  const entry = s.fieldbook[def.key];
  const dyes = palette(def).filter(d => entry?.dyes.includes(d));
  const chosen = dyes.find(d => d === selection.dye) ?? dyes[0];
  const name = (d: MonDef) => s.fieldbook[d.key]?.dyes.length ? tr(d.name) : unknown;
  function figure(d: MonDef, dye?: string): string {
    const src = artSrc(creatureUrl(d.art, dye ?? palette(d)[0]));
    if (dye) return `<img alt="" src="${src}">`;
    // A mask confines the noise to the sprite, leaving the landscape untouched.
    return `<span class="silhouette${s.fieldbook[d.key] ? ' interference' : ''}" style="-webkit-mask-image:url('${src}');mask-image:url('${src}')"></span>`;
  }
  const portraits = area.mons.map((d,i) => {
    const dye = palette(d).find(c => s.fieldbook[d.key]?.dyes.includes(c));
    return `<button data-a="entry" data-area="${area.key}" data-k="${d.key}" aria-label="${i+1} · ${name(d)}" aria-pressed="${def === d}">${figure(d, dye)}</button>`;
  }).join('');
  const status = chosen ? tr({ zh: `交手 ${entry.fights} 次`, en: `${entry.fights} battles` })
    : entry ? tr({zh:'訊號受擾',en:'Interference'}) : '';
  const recruitable = canRecruit(s, def.key);
  const marks = chosen ? badges(!!def.boss, recruitable) : '';
  const plate = `<div class="portraits">${portraits}</div>
    <div class="specimen"><span>${name(def)}</span><small>${status}${marks}</small></div>
    <div class="habitat" style="background-image:url('${artSrc(ART['bg.' + area.key])}')">${figure(def, chosen)}</div>`;
  if (!chosen) return heading + plate + (entry ? `<p class="dim">${tr({zh:'那一刻的記憶像被擦掉了一截。',en:'A piece of that memory is missing.'})}</p>` : '');

  const notes = NOTE_THRESHOLDS.map((n, i) => {
    const text = entry.fights >= n ? OBSERVATIONS[def.key][lang][i] : `<span class="unwritten">${unknown}</span>`;
    return `<div class="observation"><small>${lang === 'zh' ? n + ' 戰' : '× ' + n}</small>${text}</div>`;
  }).join('');
  const colours = dyes.map(dye => `<button data-a="journalDye" data-k="${dye}" aria-pressed="${chosen === dye}" title="${tr(DYE_WORD[dye])}">${figure(def,dye)}</button>`).join('');
  const clues = [
    def.boss && tr({zh:'此地頭目。若我倒下，牠的傷會留下。', en:'Local boss. Wounds persist if I fall.'}),
    recruitable && tr({zh:'擊敗友善個體後，有機會成為夥伴。', en:'Friendly individuals may join after defeat.'}),
  ].filter(Boolean).join(' ');
  const clue = clues ? `<div class="creature-clue">${clues}</div>` : '';
  return heading + plate + clue + `<div class="folio">${tr({zh:'觀察紀錄', en:'Field notes'})}</div>${notes}
    <div class="folio">${tr({zh:'見過的顏色', en:'Colours seen'})}<span>${dyes.length} / ${palette(def).length}</span></div>
    <div class="portraits">${colours}</div>`;
}
