// English for the interface, applied as a translation layer over the rendered DOM so the game's own
// rendering code stays Chinese-only. Every text node and label attribute is translated from its original
// Chinese through DICT (exact strings) and PATTERNS (strings with numbers or names); untranslated strings
// stay as they are. A MutationObserver keeps re-rendered panels translated. The choice is remembered in
// localStorage 'prism-defense-lang'; the default follows the browser language.
const KEY = 'prism-defense-lang';
const DICT = {
  "快速單體。對一般敵人 ×1.5，首領 ×1.25。": "Rapid shots. ×1.5 vs normal enemies and ×1.25 vs bosses.",
  "範圍爆炸。對小型敵人 ×1.5。": "Area blast. ×1.5 vs swarms.",
  "對高速敵人 ×2。減速 48%／52%／56%，命中刷新 1.5 秒。": "×2 vs fast enemies. Slows by 48%, 52% or 56%. Each hit refreshes 1.5 s.",
  "無視護甲。對重甲 ×1.5，首領 ×1.25。": "Ignores armour. ×1.5 vs armoured enemies and ×1.25 vs bosses.",
  "跳電最多三個目標，逐跳衰減。對高速敵人 ×1.5。": "Arcs to three targets with diminishing damage. ×1.5 vs fast enemies.",
  "同時打擊射程內所有敵人。對小型敵人 ×1.5。": "Hits all enemies in range. ×1.5 vs swarms.",
  "填滿 8 個金色塔位，集齊 6 種塔才能擊破最終首領的護盾。": "Fill all 8 gold pads with all 6 tower types to break the final boss’s shield.",
  "選擇防禦塔，點金色加號建造。": "Select a tower, then tap a gold plus to build.",
  "開局上限 3 級。守住第 5、10、15 波後，上限依序升到 5、7、9 級。": "Towers start capped at level 3. Clear waves 5, 10 and 15 to raise the cap to 5, 7 and 9.",
  "一般敵人突破扣 1 點生命，第 5、10、15 波首領扣 5 點。第 20 波首領突破就會失守。": "Each escape costs 1 life. Bosses on waves 5, 10 and 15 cost 5 lives. If the wave 20 boss escapes, the run ends.",
  "請點金色加號建造。": "Tap a gold plus to build.",
  "選擇防禦塔後，點金色加號建造。可用下方按鈕、滾輪或雙指縮放，放大後拖曳。": "Pick a tower and tap a gold plus to build. Use buttons, the wheel or pinch to zoom, then drag to pan.",
  "綠點為入口，粉紅菱形為終點，金色菱形為塔位": "green entrance, pink exit and gold build pads",
  "缺": "Missing",
  "塔種已齊": "All types ready",
  "首領護盾未破": "Boss shield active",
  "灰石地不可建造。": "Cannot build on stone.",
  "資金不足，先擊破敵人或調整配置。": "Not enough crystals. Defeat enemies or adjust your layout.",
  '星等':'Stars', '升級進度':'Upgrade', '狀態':'Status', '極簡':'Minimal',
  '切換塔的標記與戰鬥狀態':'Switch tower markers and combat status',
  '開始新局 →':'Start new →', '漏怪':'Escaped', '已售':'Sold', '防禦塔':'Tower', '本局晶核':'Cores earned', '實際傷害':'Damage dealt',
  '點地圖下方的標記按鈕，依序切換星等、升級進度、狀態與極簡。防禦塔在第 5 級和第 9 級變換外型。1～4 級看斜槓數，5～8 級看四角星數，9 級滿級顯示金色太陽。':'The button under the map cycles through stars, upgrade progress, status and minimal display. Towers change form at levels 5 and 9. Levels 1–4 show one to four slashes, levels 5–8 show one to four stars, and level 9 shows a golden sun.',
  '進度條表示現有資金能支付多少升級費。綠色可升級，紫色要先守完首領波，金色已滿級。':'The bar shows how much of the upgrade cost you can pay. Green means ready, purple means locked until the next boss wave is cleared, and gold means max level.',
  '血條上方的盾牌代表護甲，冰藍四角星表示減速層數。狀態模式下，星芒的四格蓄滿後，下一擊傷害加倍。':'Above the health bar, shields indicate armour and blue stars count Frost stacks. In Status mode, four pink pips mean the next Starlight attack deals double damage.',
  '每波守住後自動存檔。中途離開可從下一波的準備階段續玩。新局完成第一波會取代舊進度。':'Each cleared wave saves your layout. Resume in planning before the next wave. Clearing wave one of a new game replaces the previous checkpoint.',
  '霜靈命中刷新時間 1.5 → 2.2 秒，上限仍為三層。':'Frost hits refresh for 2.2 s instead of 1.5 s. The cap stays at three stacks.',
  '稜光防線': 'Prism Defense', '地圖難度選擇': 'Map and difficulty', '配置寶石機關，阻止怪物搶奪水晶。': 'Place gem engines and stop the creatures from taking the crystal.',
  '選擇難度': 'Difficulty', '簡單': 'Easy', '標準': 'Normal', '困難': 'Hard', '開始遊戲 →': 'Start →', '研究樹 ↗': 'Research tree ↗', '研究樹': 'Research tree',
  '蜿蜒': 'Ribbon', '螺旋': 'Spiral', '閃電': 'Zigzag',
  '長路徑與共用轉角，適合建立交叉火網。': 'A long route with shared corners, good for crossfire.',
  '敵人從外圈向內推進；中心區有很高覆蓋率。': 'Enemies push inward from the rim; the centre gets heavy coverage.',
  '直角轉折與縱向長路，必須分散火力，防範高速敵人。': 'Right-angle turns and long straights; spread your fire and watch for fast enemies.',
  '波次': 'WAVE', '資金': 'CRYSTAL', '生命': 'INTEGRITY', '擊破': 'KILLS',
  '防禦陣列': 'Towers', '建造預覽': 'Build preview', '防禦塔資訊': 'Tower', '建造': 'Build', '攻擊優先': 'Target',
  '最接近終點': 'Nearest the exit', '最接近入口': 'Nearest the entrance', '血量最多': 'Most health',
  '傷害': 'Damage', '間隔': 'Interval', '射程': 'Range',
  '脈衝': 'Pulse', '星爆': 'Starburst', '霜靈': 'Frost', '光狙': 'Beam', '連鎖': 'Chain', '雷眩': 'Daze',
  '暫停': 'Pause', '繼續': 'Resume', '已暫停': 'Paused', '波次進行中': 'Wave in progress', '準備階段': 'Planning',
  '自動：開': 'Auto: on', '自動：關': 'Auto: off', '開啟自動': 'Turn auto on', '關閉自動': 'Turn auto off', '關閉自動（3秒後開始）': 'Turn auto off (starts in 3 s)', '自動開始下一波': 'Start the next wave automatically',
  '地圖縮放': 'Map zoom', '滾輪／雙指縮放，放大後拖曳': 'Scroll or pinch to zoom, drag when zoomed', '縮小地圖': 'Zoom out', '放大地圖': 'Zoom in', '重設地圖縮放': 'Reset zoom', '回到完整地圖': 'Back to the full map',
  '・本波敵人：': '・This wave: ', '・下一波情報：': '・Next wave: ',
  '一般敵人': 'Normal', '小型敵人': 'Swarm', '高速敵人': 'Fast', '重甲敵人': 'Armoured', '首領': 'Boss',
  'Enter 開始 · Space 暫停 · Z 減速 · X 加速': 'Enter start · Space pause · Z slower · X faster',
  '重開新局': 'New game', '重新佈陣': 'Rebuild', '設定': 'Settings', '開啟設定': 'Open settings', '關閉設定': 'Close settings', '遊戲說明': 'How to play', '關閉說明': 'Close help', '關閉': 'Close', '關閉研究': 'Close research',
  '音效': 'Sound', '完整粒子效果': 'Full particle effects', '字型 Cubic 11 ·': 'Font: Cubic 11 ·',
  '點選已建的塔升級、更改攻擊目標、或出售（退還 75%）。': 'Click a built tower to upgrade it, change its target, or sell it (75% back).',
  '選擇開始啟動一波敵人攻勢。可以在開始前的準備階段慢慢思考配置，也可以在戰鬥中追加建造。': 'Press start to launch a wave. Take your time planning before it; you can also build during the fight.',
  '點亮研究樹改善火力、控制或經濟。開局資金研究會在下一場生效，其餘於攻勢前準備階段生效。': 'Light up the research tree to improve firepower, control or economy. Starting-crystal research applies from the next game; the rest applies in the planning phase.',
  '可以隨時暫停、開啟 2×／3× 加速。': 'Pause at any time, or run at 2× or 3× speed.',
  '技能樹': 'Research tree', '可用晶核': 'Cores', '已完成研究': 'Researched', '已升級完成': 'Upgraded', '可以升級': 'Available', '先完成前置研究': 'Complete the prerequisite first', '需要先完成前置研究': 'Prerequisite research needed',
  '前置研究': 'Requires', '所需晶核': 'Cost', '無': 'None', '升級技能 · ': 'Research · ', '升級技能': 'Research', '免費重置並退還晶核': 'Reset for free and refund cores',
  '每突破 2 波的新紀錄 +1 晶核；首次通關 +4。研究永久保留。': '+1 core for every 2 waves past your record; +4 for the first clear. Research is permanent.',
  '下一場開局生效。': 'Applies from the next game.', '於準備階段套用到全場防禦塔。': 'Applies to every tower during planning.', '研究跨場保留，可在準備階段免費重置。': 'Research carries across games and can be reset for free while planning.',
  '灰白古樹隨技能覺醒逐漸發光，三條主枝各承接五項技能': 'An old white tree that lights up as skills awaken; three boughs, five skills each', '由下往上解鎖的研究樹': 'Research tree, unlocked from the bottom up', '技能詳細資訊': 'Skill details', '由下往上解鎖': 'Unlocked from the bottom up',
  '火力': 'Firepower', '控制': 'Control', '經濟': 'Economy', '火力 / 永久研究': 'Firepower / permanent', '控制 / 永久研究': 'Control / permanent', '經濟 / 永久研究': 'Economy / permanent',
  '聚焦': 'Focus', '共振': 'Resonance', '破甲': 'Pierce', '星芒': 'Starlight', '超頻': 'Overdrive', '折射': 'Refraction', '深冷': 'Deep Cold', '擴散': 'Spread', '迴響': 'Echo', '全光譜': 'Spectrum', '種晶': 'Seed Crystal', '回收': 'Salvage', '晶格': 'Lattice', '自癒': 'Mend', '複利': 'Interest',
  '傷害 +8%': 'Damage +8%', '攻速 +8%': 'Attack speed +8%', '一般攻擊忽略 20% 護甲': 'Normal attacks ignore 20% armour', '每五次攻擊，傷害加倍': 'Every fifth attack deals double damage', '全塔傷害再 +18%': 'All towers +18% damage',
  '射程 +8%': 'Range +8%', '減速持續 +0.7 秒': 'Slows last +0.7 s', '爆炸半徑 +20%': 'Blast radius +20%', '連鎖多跳一個目標': 'Chain jumps to one more target', '每種不同塔使全塔傷害 +3%': 'Each different tower type gives all towers +3% damage',
  '開局資金 +25': 'Starting crystal +25', '擊殺金幣 +12%': 'Kill reward +12%', '建造費用 -8%': 'Build cost -8%', '每完成一波回復 1 點生命': 'Recover 1 life after each wave', '每波獎勵額外 +15 金幣': 'Wave reward +15 extra',
  '尚未解鎖': 'locked', '可研究': 'available', '已完成': 'done',
  '防守成功': 'Field held', '防線失守': 'Line broken', '防線暫時失守。': 'The line broke this time.', '已完成全部波次': 'All waves complete',
  '二十波全部完成。試試不同地圖、研究路線或過載難度。': 'All twenty waves cleared. Try another map, research path or the hard difficulty.',
  '將火力集中在轉角，以霜靈搭配範圍塔；重甲交給光狙。': 'Concentrate fire on corners, pair Frost with area towers, and leave armour to Beam.',
  '到達波次': 'Wave reached', '擊破目標': 'Kills', '儲存空間不可用；本次仍可繼續遊玩。': 'Storage is unavailable; this session still plays.',
  '綠點為入口，粉紅菱形為終點': 'green dot is the entrance, pink diamond the exit', '地圖平面圖': ' map plan',
};
const name = (s) => DICT[s] || s;
const PATTERNS = [
  [/^塔位 (\d+\/\d+)$/,m=>'Pads '+m[1]],
  [/^塔種 (\d+\/\d+)$/,m=>'Types '+m[1]],
  [/^上限 Lv\.(\d+)$/,m=>'Cap Lv.'+m[1]],
  [/^守完第 (\d+) 波解鎖$/,m=>'Clear wave '+m[1]],
  [/^舊佈陣已退回 (\d+) ◇，請重新布塔。$/,m=>'Old layout refunded '+m[1]+' ◇. Rebuild on gold pads.'],
  [/^最佳 (\d+) \/ 20$/, m=>`Best ${m[1]} / 20`],
  [/^續玩 (.+?) · (.+?) · 第 (\d+) 波$/, m=>`Resume ${name(m[1])} · ${name(m[2])} · Wave ${m[3]}`],
  [/^開始第 (\d+) 波 →$/, (m) => `Start wave ${m[1]} →`],
  [/^第 (\d+) 波$/, (m) => `Wave ${m[1]}`],
  [/^(.+?) Lv\.(\d+)$/, (m) => `${name(m[1])} Lv.${m[2]}`],
  [/^出售 \+(\d+)$/, (m) => `Sell +${m[1]}`],
  [/^升級 (\d+) ◇$/, (m) => `Upgrade ${m[1]} ◇`],
  [/^升級 $/, () => 'Upgrade '],
  [/^([\d.]+) 格$/, (m) => `${m[1]} tiles`],
  [/^(\d+) ◈ \/ 持有 (\d+) ◈$/, (m) => `${m[1]} ◈ / you have ${m[2]} ◈`],
  [/^已投入 (\d+) ◈$/, (m) => `Spent ${m[1]} ◈`],
  [/^可用晶核 (\d+) · 已完成 (\d+) \/ (\d+) 項(.*)$/, (m) => `Cores ${m[1]} · ${m[2]} / ${m[3]} researched${m[4]}`],
  [/^地圖：(.+?) · 難度：(.+)$/, (m) => `Map: ${name(m[1])} · Difficulty: ${name(m[2])}`],
  [/^新紀錄！獲得 (\d+) 顆研究晶核$/, (m) => `New record. ${m[1]} research core${m[1] === '1' ? '' : 's'} earned`],
  [/^(.+?) × (\d+)$/, (m) => `${name(m[1])} × ${m[2]}`],
  [/^(.+?)，(\d+) 隻$/, (m) => `${name(m[1])}, ${m[2]}`],
  [/^(.+?)地圖平面圖，(.+)$/, (m) => `${name(m[1])} map plan, ${name(m[2])}`],
  [/^(.+?) · (.+)$/, (m) => `${name(m[1])} · ${name(m[2])}`],
  [/^(.+?)，(.+?)，(.+)$/, (m) => `${name(m[1])}, ${name(m[2])}, ${name(m[3])}`],
  [/^(\d+) 顆晶核$/, (m) => `${m[1]} cores`],
];
function translate(zh) {
  const t = zh.trim(); if (!t || !/[一-鿿]/.test(t)) return zh;
  const lead = zh.match(/^\s*/)[0], tail = zh.match(/\s*$/)[0];
  if (DICT[t] !== undefined) return lead + DICT[t] + tail;
  for (const [re, fn] of PATTERNS) { const m = t.match(re); if (m) return lead + fn(m) + tail; }
  return zh;
}
const originals = new WeakMap();   // node or attribute holder -> original Chinese text, so switching back restores it
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
let lang = 'zh', observer = null, applying = false;
function applyNode(n) {
  if (n.nodeType === 3) {
    if (!originals.has(n)) originals.set(n, n.nodeValue); else if (lang === 'zh' && n.nodeValue !== originals.get(n)) { /* re-rendered by the game: keep the new text */ }
    const src = lang === 'zh' ? n.nodeValue : (originals.get(n));
    const out = lang === 'en' ? translate(src) : src;
    if (n.nodeValue !== out) n.nodeValue = out;
    return;
  }
  if (n.nodeType !== 1) return;
  if (n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
  for (const a of ATTRS) {
    if (!n.hasAttribute(a)) continue;
    const key = a + ':' + '';
    let store = originals.get(n); if (!store) { store = {}; originals.set(n, store); }
    if (!(a in store)) store[a] = n.getAttribute(a);
    const out = lang === 'en' ? translate(store[a]) : store[a];
    if (n.getAttribute(a) !== out) n.setAttribute(a, out);
  }
  for (const c of n.childNodes) applyNode(c);
}
function applyAll() {
  applying = true;
  applyNode(document.body);
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
  document.title = lang === 'en' ? 'Prism Defense · 稜光防線' : '稜光防線 · PRISM DEFENSE';
  const b = document.getElementById('lang-toggle'); if (b) b.textContent = lang === 'en' ? '中文' : 'EN';
  applying = false;
}
// text the game writes after this layer ran: text nodes are new, so their first value is the Chinese original
function observe() {
  observer = new MutationObserver((muts) => {
    if (applying) return;
    applying = true;
    for (const m of muts) {
      if (m.type === 'characterData') { originals.set(m.target, m.target.nodeValue); if (lang === 'en') { const out = translate(m.target.nodeValue); if (out !== m.target.nodeValue) m.target.nodeValue = out; } }
      else if (m.type === 'attributes') { const n = m.target; let store = originals.get(n); if (!store || store instanceof String) { store = {}; originals.set(n, store); } store[m.attributeName] = n.getAttribute(m.attributeName); if (lang === 'en') { const out = translate(store[m.attributeName] || ''); if (out !== n.getAttribute(m.attributeName)) n.setAttribute(m.attributeName, out); } }
      else for (const n of m.addedNodes) { if (n.nodeType === 3) { originals.set(n, n.nodeValue); if (lang === 'en') { const out = translate(n.nodeValue); if (out !== n.nodeValue) n.nodeValue = out; } } else if (n.nodeType === 1) { originals.delete(n); applyNode(n); } }
    }
    applying = false;
  });
  observer.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });
}
function setLang(next) {
  lang = next === 'en' ? 'en' : 'zh';
  try { localStorage.setItem(KEY, lang); } catch (e) {}
  applyAll();
}
let saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
lang = saved || (((navigator.language || '').toLowerCase().indexOf('zh') === 0) ? 'zh' : 'en');
const actions = document.querySelector('.footer-actions');
if (actions) { const b = document.createElement('button'); b.id = 'lang-toggle'; b.setAttribute('aria-label', 'Language / 語言'); b.textContent = lang === 'en' ? '中文' : 'EN'; b.onclick = () => setLang(lang === 'en' ? 'zh' : 'en'); actions.append(b); }
applyAll();
observe();
window.__prismLang = { setLang, translate };
