import './style.css';
import { installFontSnapping } from './ui/pixelfont';
import { COMBAT_STEP, Game } from './game/engine';
import { OFFLINE_CAP, loadSave, newSave, writeSave } from './game/state';
import { App, creation } from './ui/app';
import { lang } from './core/i18n';
import { preloadArt } from './ui/sprites';

installFontSnapping();
const root = document.getElementById('app')!;
document.documentElement.lang = lang === 'zh' ? 'zh-TW' : 'en';
document.title = lang === 'zh' ? '奈落魂迴 Souls in Abyss' : 'Souls in Abyss';

const OFFLINE_BONUS_CAP = 10_000;
type RewardAds = {
  supportUrl?: string;
  privacyZh?: string;
  privacyEn?: string;
  available(): boolean;
  reward(name: string, hooks: { pause(): void; resume(): void }): Promise<boolean>;
};
declare global { interface Window { yoreAds?: RewardAds } }

function start(save: ReturnType<typeof newSave>, fresh: boolean): void {
  const g = new Game(save);
  const app = new App(g, root);
  (window as any).__game = g; // handy for tests and the console
  preloadArt('bg.' + save.area);

  let last = performance.now(), acc = 0, panelT = 0;
  let awaySince: number | null = null;
  const persist = () => {
    if (!(window as any).__noSave) app.storageStatus(writeSave(g.s, awaySince ?? Date.now()));
  };
  let pausedForAd = false;
  const pause = () => { persist(); pausedForAd = true; root.inert = true; };
  const resume = () => {
    if (!pausedForAd) return;
    last = performance.now();
    pausedForAd = false;
    root.inert = false;
    if (document.hidden) leave();
  };
  function settle(seconds: number) {
    const away = Math.min(OFFLINE_CAP, seconds);
    const previous = save.chronicle[save.chronicle.length - 1];
    const r = g.fastForward(away);
    // The receipt only acknowledges the result. Reloading before confirmation cannot replay it.
    persist();
    if (away <= 60) return;
    app.showRecap(away, r);
    const newest = save.chronicle[save.chronicle.length - 1];
    if (newest && newest !== previous) app.addLog([
      lang === 'zh' ? '離開時，手記多了幾行字。' : 'New ink appeared in your absence. ',
      { text: lang === 'zh' ? '大事記' : 'History', history: newest },
    ], 'fate');
    const amount = Math.min(OFFLINE_BONUS_CAP, Math.floor(r.gold / 4));
    if (away >= 15 * 60 && amount > 0) {
      app.offerGold(amount, async () => {
        const ads = window.yoreAds;
        try {
          if (!ads?.available() || !await ads.reward('abyss_offline_gold', { pause, resume })) return false;
          g.s.gold += amount;
          persist();
          return true;
        } finally { resume(); }
      });
    }
  }

  // Hidden tabs and the back/forward cache can send both events for one absence.
  // Freeze the timestamp too, so a background autosave cannot erase uncounted time.
  function leave() {
    if (pausedForAd || awaySince !== null) return;
    awaySince = Date.now();
    persist();
  }
  function enter() {
    if (document.hidden || awaySince === null) return;
    const seconds = Math.max(0, (Date.now() - awaySince) / 1000);
    awaySince = null;
    settle(seconds);
    last = performance.now();
  }
  if (document.hidden || (!fresh && Date.now() - save.lastSeen > 60_000)) {
    awaySince = save.lastSeen;
    enter();
  } else persist();
  app.addLog(fresh
    ? (lang === 'zh' ? '草原的風翻開了手記的第一頁。' : 'A breeze turns the first page of the journal.')
    : (lang === 'zh' ? '冒險繼續。' : 'The adventure goes on.'), 'dim');

  const loop = (now: number) => {
    if (pausedForAd || awaySince !== null) { requestAnimationFrame(loop); return; }
    const gap = Math.max(0, (now - last) / 1000);
    // A suspended browser can resume without a visibility event.
    if (gap > 2) settle(gap);
    const dt = gap > 2 ? 0 : Math.min(1, gap);
    last = gap > 2 ? performance.now() : now;
    acc += dt;
    while (acc >= COMBAT_STEP) { g.tick(COMBAT_STEP); acc -= COMBAT_STEP; }
    app.frame(dt);
    panelT += dt;
    if (panelT > 0.4) { panelT = 0; app.render(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  setInterval(() => { if (awaySince === null) persist(); }, 10000);
  document.addEventListener('visibilitychange', () => document.hidden ? leave() : enter());
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', enter);
}

const existing = loadSave();
if (existing) start(existing, false);
else creation(root, (name, race, age) => start(newSave(name, race, age), true), s => start(s, false));
