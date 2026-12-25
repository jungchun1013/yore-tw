import { GameController } from './core/controller';
import { sfx } from './core/audio';
import cafe from './assets/music/Window-Seat.mp3';
import post from './assets/music/Flash.mp3';
import bless from './assets/music/Halo.mp3';
import warp from './assets/music/Clockwork.mp3';
import stardust from './assets/music/Stardust.mp3';
import { analytics } from './core/events';
import { localStorageAdapter } from './core/save';
import { detectPlatform } from './core/platform';
import { startPhaser } from './game/main';
import { initPanel, showOfflineModal } from './ui/panel';
import { initTooltip } from './ui/dom';
import { initTutorial } from './ui/tutorial';
import * as sprites from './game/sprites/pixel';
import { applyStatic } from './i18n';
import { UPGRADES, STAR_UPGRADES } from './content/upgrades';
import { CATS } from './content/cats';
import { ACHIEVEMENTS } from './content/achievements';
import { FURNITURE_ITEMS } from './content/furniture';
import * as i18n from './i18n';
import { fmt } from './core/format';

declare global { interface Window { __mc?: { ctrl: GameController; analytics: typeof analytics; sprites: typeof sprites; content: { UPGRADES: typeof UPGRADES; STAR_UPGRADES: typeof STAR_UPGRADES; CATS: typeof CATS; ACHIEVEMENTS: typeof ACHIEVEMENTS; FURNITURE_ITEMS: typeof FURNITURE_ITEMS; fmt: typeof fmt }; i18n: typeof i18n; hero?: () => { x: number; y: number }; debug?: { spawnCustomer(): void; customer(): { x: number; y: number; mode: string; species: string } | null; roamer(): { x: number; y: number; gen: string; slot: number } | null; bless(): void; timeSkip(): void; shootStar(): { x: number; y: number } | null; star(): { x: number; y: number } | null; social(kind: string): boolean; furniture(): string[]; climber(): { y: number; mode: string } | null; napper(): { x: number; y: number; gen: string; slot: number } | null; play(): boolean; eat(): boolean; scene(): unknown; hits(x: number, y: number): Record<string, unknown>[]; eater(): { x: number; y: number; gen: string } | null; windower(): Record<string, unknown> | null; rainbow(): void } } } }

async function boot(): Promise<void> {
  const platform = detectPlatform();
  try { await platform.init(); } catch (e) { console.warn('platform init failed, continuing', e); }
  const storage = platform.storage() ?? localStorageAdapter;
  const ctrl = new GameController(storage, platform, analytics);
  window.__mc = { ctrl, analytics, sprites, content: { UPGRADES, STAR_UPGRADES, CATS, ACHIEVEMENTS, FURNITURE_ITEMS, fmt }, i18n };
  if (import.meta.env.DEV) analytics.on((e) => console.debug('[analytics]', e.name, e.props ?? ''));

  const unlock = () => {
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
    sfx.startMusic({ cafe, post, bless, warp, stardust });
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  ctrl.computeOffline();
  applyStatic();
  initTooltip();
  initPanel(ctrl);
  const game = startPhaser(ctrl);
  ctrl.on((event) => {
    if (event.type !== 'ad') return;
    for (const root of document.querySelectorAll<HTMLElement>('#app, #modal-root, #coach-root')) {
      root.inert = event.playing;
    }
    if (event.playing) game.pause();
    else game.resume();
  });
  initTutorial(ctrl);
  if (ctrl.pendingOffline) showOfflineModal(ctrl);
  ctrl.start();

  if (platform.name === 'crazygames' && platform.showBanner) {
    const banner = document.createElement('div');
    banner.id = 'ad-banner';
    document.getElementById('panel')!.append(banner);
    void platform.showBanner(banner).then(shown => {
      if (!shown) banner.remove();
      analytics.track('banner', { shown });
    });
  }

  document.addEventListener('visibilitychange', () => {
    // Full-screen ads can hide the page. Their own close callback restores play.
    if (ctrl.adInFlight) return;
    if (document.hidden) { ctrl.pause(); return; }
    // The loop is paused while hidden; credit the gap as offline time, then resume.
    ctrl.computeOffline();
    if (ctrl.pendingOffline) showOfflineModal(ctrl);
    ctrl.resume();
  });
  window.addEventListener('pagehide', () => ctrl.save());
  window.addEventListener('beforeunload', () => ctrl.save());
}

void boot();
