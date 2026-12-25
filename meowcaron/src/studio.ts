import { CATS } from './content/cats';
import { sfx } from './core/audio';
import {
  clips, cues, loadVoices, parseVoices, serializeVoices, voiceFor, VOICE_KEY,
  type Clip, type Cue, type Overrides, type Sound, type Voice,
} from './core/voices';
import { catCanvas, overrideCanvas, type CatFrame } from './game/sprites/pixel';
import { $, el } from './ui/dom';
import { icon } from './ui/icons';

const en = new URLSearchParams(location.search).get('lang') === 'en';
const tr = (zh: string, english: string) => en ? english : zh;
const offline = location.protocol === 'file:';
const cueNames: Record<Cue, string> = {
  pet: tr('摸摸', 'Petting'), counter: tr('櫃檯值班', 'At the counter'), snack: tr('偷吃', 'Snack'),
  sad: tr('抓包 · 皺眉', 'Caught · Frown'), innocent: tr('抓包 · 裝傻', 'Caught · Who, me?'),
  laugh: tr('抓包 · 傻笑', 'Caught · Grin'),
};
const soundNames: Record<Sound, string> = {
  aow: tr('凹嗚', 'Aow-oo'), cute: tr('短喵', 'Short meow'), curious: tr('疑問 nia？', 'Nia?'),
  yowl: tr('長喵', 'Long meow'), bleat: tr('顫音', 'Warble'), peep: tr('奶貓短啾', 'Kitten peep'),
  mew: tr('奶貓咪嗚', 'Kitten mew'), trill: tr('奶貓顫音', 'Kitten trill'), mip: tr('奶貓輕哼', 'Kitten mip'),
  rotate: tr('奶貓輪播', 'Kitten rotation'), mute: tr('靜音', 'Mute'), yum: tr('yum × 3', 'Yum × 3'),
  nibble: tr('輕咬 × 3', 'Bite × 3'),
};
const ids = Object.keys(clips) as Clip[];
const names = Object.fromEntries(CATS.map(c => [c.id, en ? c.name : c.zh!.name]));
const actionFrame: Record<Cue, CatFrame> = { pet: 'happy', counter: 'happy', sad: 'sad', innocent: 'blink', laugh: 'laugh', snack: 'chew' };
const signed = (n: number) => (n > 0 ? '+' : '') + n;
const label = (sound: Sound) => soundNames[sound];
const btn = (text: string, attrs: Record<string,string>, click: () => void) => {
  const b = el('button', { type: 'button', ...attrs }, [text]);
  b.onclick = click;
  return b;
};
const canvasFor = (id: string, frame: CatFrame) => {
  const def = CATS.find(c => c.id === id)!;
  return overrideCanvas('cat:' + id + ':' + frame) ?? catCanvas(def.coat, def.accessory, frame);
};

let cat = 'baker', cue: Cue = 'pet';
let overrides = loadVoices(), undo: Overrides | undefined;
const slot = () => cat + '.' + cue;
const selected = () => voiceFor(cat, cue, overrides);
const title = tr('聲音工作室', 'Sound Studio');
document.documentElement.lang = en ? 'en' : 'zh-TW';
document.title = tr('喵卡龍', 'Meowcaron') + ' · ' + title;
const root = $('#studio');
root.innerHTML = `
<header>
  <div class="brand"><span id="badge"></span><div><b>MEOWCARON</b><h1>${title}</h1></div></div>
  <div class="links">
    <button id="copy">${tr('複製清單','Copy list')}</button>
    <button id="export">${tr('匯出','Export')}</button>
    <button id="import">${tr('匯入','Import')}</button>
    <input type="file" accept=".json,application/json" id="file" hidden>
    ${offline ? '' : '<a href="./" id="back">' + tr('回到遊戲','Back to shop') + '</a>'}
  </div>
</header>
<nav id="cats" aria-label="${tr('選貓咪','Choose a cat')}"></nav>
<div class="toolbar">
  <span id="status" role="status"></span>
  <button id="undo" disabled>${tr('復原上一步','Undo')}</button>
</div>
<div class="desk">
  <section class="actor">
    <div class="profile">
      <div id="portrait"></div>
      <div><h2 id="name"></h2><div id="now"></div></div>
      <button class="listen" id="listen"></button>
    </div>
    <div id="cues" role="group" aria-label="${tr('選情境','Choose an action')}"></div>
    <div class="mixer">
      <label for="pitch">${tr('音高','Pitch')}<output id="pitch-value"></output></label>
      <input type="range" min="-8" max="8" step="1" id="pitch">
      <label for="volume">${tr('音量','Volume')}<output id="volume-value"></output></label>
      <input type="range" min="0" max="100" step="1" id="volume">
      <button id="reset-cue">${tr('單項還原','Reset')}</button>
    </div>
  </section>
  <section class="library">
    <div class="library-title"><h2 id="target"></h2><button id="silence" data-assign="mute"></button></div>
    <div class="hint" id="hint"></div>
    <div id="sounds"></div>
  </section>
</div>
<footer><span>${tr('音高以網紅貓為 0，調高時喵聲會變短。','Pitch is relative to the Influencer. Higher calls play faster.')}</span>
<button id="reset-all">${tr('全部還原','Reset all')}</button></footer>
<dialog id="dialog"><form method="dialog"><h2 id="question"></h2>
  <textarea id="list" spellcheck="false" rows="8" readonly hidden></textarea>
  <div class="buttons"><button value="cancel">${tr('取消','Cancel')}</button>
  <button id="confirm" value="ok"></button></div>
</form></dialog>`;
$('#badge').append(icon('codex'));
const pitch = $<HTMLInputElement>('#pitch'), volume = $<HTMLInputElement>('#volume');
const file = $<HTMLInputElement>('#file');
const status = $('#status');
const localMessage = offline ? tr('離線版 · 匯出後可在遊戲工作室匯入','Offline · Export to transfer your choices') :
  tr('指定後自動儲存在這個瀏覽器','Assignments save in this browser');
status.textContent = localMessage;

let playing: Sound | null = null;
let playToken = 0;
function drawCat() {
  $('#portrait').replaceChildren(canvasFor(cat, playing ? actionFrame[cue] : 'open'));
}
function showPlay() {
  drawCat();
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-play]')) {
    b.setAttribute('aria-pressed', String(b.dataset.play === playing));
  }
  const b = $<HTMLButtonElement>('#listen');
  b.setAttribute('aria-pressed', String(!!playing));
  b.disabled = !playing && (selected().sound === 'mute' || !selected().volume);
  b.setAttribute('aria-label', playing ? tr('停止','Stop') : tr('試聽目前指派','Play assignment'));
}
function stop() {
  ++playToken;
  sfx.stopVoice();
  playing = null;
  showPlay();
}
async function preview(sound: Sound) {
  if (playing === sound) { stop(); return; }
  const voice = { ...selected(), sound };
  if (!voice.volume) { status.textContent = tr('音量為 0，請先調高音量。','Raise the volume to audition a sound.'); return; }
  const token = ++playToken;
  playing = sound;
  showPlay();
  const finish = () => { if (playToken === token) { playing = null; showPlay(); } };
  try {
    if (await sfx.playVoice(voice, slot(), { ended: finish }) || playToken !== token) return;
  } catch { if (playToken !== token) return; }
  finish();
  status.textContent = tr('播放失敗，請再試一次。','Playback failed. Try again.');
}

function save(next: Overrides, remember = true) {
  if (remember) undo = overrides;
  overrides = next;
  try {
    localStorage.setItem(VOICE_KEY, serializeVoices(overrides));
    status.textContent = offline ? localMessage : tr('已儲存 · 這個瀏覽器的遊戲會套用','Saved to the game in this browser');
  } catch { status.textContent = tr('瀏覽器無法儲存，請匯出設定。','Storage unavailable. Export your settings.'); }
  refresh();
}
function edit(v: Voice, remember = true) {
  const next = { ...overrides };
  const base = voiceFor(cat, cue, {});
  if (v.sound === base.sound && v.pitch === base.pitch && v.volume === base.volume) delete next[slot()];
  else next[slot()] = v;
  save(next, remember);
}
function assign(sound: Sound) {
  const current = selected();
  if (sound === current.sound && sound !== 'mute') return;
  stop();
  const { pitch, volume } = current;
  if (sound === 'mute' && current.sound !== 'mute') {
    edit({ sound, pitch, volume, resume: current.sound });
    return;
  }
  edit({ sound: sound === 'mute' ? current.resume ?? voiceFor(cat, cue, {}).sound : sound, pitch, volume });
}

for (const c of CATS) {
  const b = btn('', { 'data-cat': c.id }, () => {
    stop();
    cat = c.id;
    refresh();
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  b.append(canvasFor(c.id,'open'), el('span',{},[names[c.id]]));
  $('#cats').append(b);
}
for (const id of cues) {
  const b = btn('', { 'data-cue': id }, () => { stop(); cue = id; refresh(); });
  b.append(el('span',{},[cueNames[id]]),el('small'));
  $('#cues').append(b);
}

const durations = new Map<Sound,number>();
// Use the PCM recording for each strip. A relative scale keeps the quiet tails legible.
async function drawWave(id: Clip, node: HTMLCanvasElement) {
  const bytes = await (await fetch(clips[id])).arrayBuffer();
  const audio = await new OfflineAudioContext(1,1,24000).decodeAudioData(bytes);
  const samples = audio.getChannelData(0);
  const ctx = node.getContext('2d')!;
  const count = node.clientWidth < 135 ? 30 : 64;
  node.width = count * 4;
  const peaks = Array.from({length:count},(_,i)=>{
    const a = Math.floor(i*samples.length/count), b = Math.floor((i+1)*samples.length/count);
    let peak = 0;
    for (let j=a; j<b; j++) peak = Math.max(peak,Math.abs(samples[j]));
    return peak;
  });
  const max = Math.max(...peaks,0.001);
  ctx.fillStyle = '#478675';
  peaks.forEach((p,i) => {
    const h = Math.round(13 * p/max);
    ctx.fillRect(i*4,14-h, 2, h*2+1);
  });
  durations.set(id, audio.duration);
  updateDurations();
}
function updateDurations() {
  for (const [id,duration] of durations) {
    const time = duration / 2 ** (selected().pitch / 12);
    document.querySelector('[data-play="' + id + '"] small')!.textContent = time.toFixed(2) + ' s';
  }
}
for (const id of ['yum','nibble',...ids,'rotate'] as const) {
  const row = el('div',{ class:'sound', 'data-sound':id });
  const play = btn('',{ 'data-play':id,'aria-label':tr('試聽 ','Play ')+label(id) },()=>void preview(id));
  play.append(el('i',{'aria-hidden':'true'}),el('span',{},[label(id)]));
  if (id === 'rotate' || id === 'yum' || id === 'nibble') {
    play.append(el('small',{class:'sequence'},[id === 'rotate' ? tr('每次換一聲','Cycles per tap') : tr('每口一聲','Once per bite')]));
  } else {
    const wave = el('canvas', {width:'288',height:'29','aria-hidden':'true'});
    play.append(wave,el('small'));
    void drawWave(id, wave).catch(()=>wave.hidden=true);
  }
  const choose = btn('',{ 'data-assign':id, 'aria-label':tr('指定 ','Assign ')+label(id) },()=>assign(id));
  row.append(play,choose);
  $('#sounds').append(row);
}
$('#silence').onclick = () => assign('mute');
$('#listen').onclick = () => playing ? stop() : void preview(selected().sound);
document.addEventListener('keydown',e=>{if (e.key==='Escape') stop()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});

function refresh() {
  const v = selected();
  $('#name').textContent = names[cat];
  $('#now').textContent = label(v.sound);
  $('#target').textContent = names[cat] + ' · ' + cueNames[cue];
  $('#hint').textContent = cue==='snack'
    ? tr('yum 和輕咬每口一聲，喵聲只在第一口播放。','Yum or Bite plays once per bite. Meows play once per macaron.')
    : tr('點波形試聽，按「指定」換聲音。','Tap a waveform to preview, then choose Assign.');
  for (const b of document.querySelectorAll<HTMLElement>('[data-cat]')) b.setAttribute('aria-pressed', String(b.dataset.cat===cat));
  for (const b of document.querySelectorAll<HTMLElement>('[data-cue]')) {
    const id = b.dataset.cue as Cue;
    b.setAttribute('aria-pressed',String(id===cue));
    b.querySelector('small')!.textContent = label(voiceFor(cat,id,overrides).sound);
  }
  $('[data-sound="yum"]').hidden = cue !== 'snack';
  $('[data-sound="nibble"]').hidden = cue !== 'snack';
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-assign]')) {
    const on = b.dataset.assign===v.sound;
    b.setAttribute('aria-pressed',String(on));
    b.textContent = b.id==='silence' ? (on ? tr('取消靜音','Unmute') : tr('靜音','Mute')) : (on ? tr('已指定','Assigned') : tr('指定','Assign'));
  }
  pitch.value = String(v.pitch); volume.value = String(v.volume);
  $('#pitch-value').textContent = signed(v.pitch) + tr(' 半音',' st');
  $('#volume-value').textContent = v.volume + '%';
  $<HTMLButtonElement>('#undo').disabled = !undo;
  $<HTMLButtonElement>('#reset-cue').disabled = !overrides[slot()];
  $<HTMLButtonElement>('#reset-all').disabled = !Object.keys(overrides).length;
  updateDurations();
  showPlay();
}
for (const range of [pitch,volume]) {
  let moving = false;
  range.oninput = () => {
    stop();
    edit({...selected(), pitch: +pitch.value, volume: +volume.value}, !moving);
    moving = true;
  };
  range.onchange = () => { moving = false; };
}
$('#reset-cue').onclick = () => { stop(); edit(voiceFor(cat,cue,{})); };
$('#undo').onclick = () => {
  if (!undo) return;
  stop();
  const previous = undo;
  undo = undefined;
  save(previous,false);
};
const dialog = $<HTMLDialogElement>('#dialog');
function confirmChange(message: string, button: string, apply: () => void, text='') {
  stop();
  $('#question').textContent = message;
  $('#confirm').textContent = button;
  const area = $<HTMLTextAreaElement>('#list');
  area.value = text; area.hidden = !text;
  dialog.returnValue = 'cancel';
  dialog.onclose = () => { if (dialog.returnValue === 'ok') apply(); };
  dialog.showModal();
  if (text) area.select();
}
$('#reset-all').onclick = () => confirmChange(tr('還原所有貓的聲音？','Reset all cat voices?'),tr('還原','Reset'),()=>save({}));
$('#export').onclick = () => {
  const href = URL.createObjectURL(new Blob([serializeVoices(overrides)],{type:'application/json'}));
  el('a',{href,download:'meowcaron-voices.json'}).click();
  setTimeout(()=>URL.revokeObjectURL(href),2000);
};
$('#import').onclick = () => file.click();
file.onchange = async () => {
  const f = file.files?.[0]; file.value = '';
  if (!f) return;
  try {
    if (f.size > 32000) throw Error();
    const data = parseVoices(await f.text());
    confirmChange(tr('用匯入的設定覆蓋目前的聲音？','Replace current voices with this file?'),tr('匯入','Import'),()=>save(data));
  } catch { status.textContent = tr('無法讀取這份聲音設定，原設定已保留。','Invalid file. Your choices are unchanged.'); }
};
$('#copy').onclick = async () => {
  const entries = Object.entries(overrides);
  const lines = (entries.length ? entries : [[slot(),selected()] as const]).map(([key,v])=>{
    const [id,action] = key.split('.');
    return [names[id], cueNames[action as Cue], label(v.sound), signed(v.pitch)+tr(' 半音',' st'), v.volume+'%'].join(' · ');
  }).join('\n');
  try {
    await navigator.clipboard.writeText(lines);
    status.textContent = entries.length ? tr('已複製所有修改','Changes copied') : tr('已複製目前這一項','Current assignment copied');
  } catch { confirmChange(tr('複製指定清單','Copy assignments'),tr('完成','Done'),()=>{},lines); }
};
window.addEventListener('storage',e=>{
  if (e.key===VOICE_KEY || !e.key) { stop(); overrides=loadVoices(); undo=undefined; refresh(); }
});
refresh();
