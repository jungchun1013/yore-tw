import type { GameController } from '../core/controller';
import { ABILITY, genCostN, hasInfluencer } from '../core/economy';
import { CAT_BY_ID } from '../content/cats';
import { t } from '../i18n';
import { el } from './dom';

/**
 * One-time hints with a spotlight following the current character or control.
 *   pat   → the owner on the stage                     (done after 3 more pats)
 *   earn  → pats left until the first kitten is affordable
 *   hire  → the first "Hire" button                    (done when a kitten is bought)
 *   customer → a visitor ready to order at the front counter (done when served)
 *   wake  → a kitten that dozed off on the floor       (shown when one is napping, done when it is tapped awake)
 *   pet   → the highlighted roaming cat               (done when it is petted)
 *   influencer → the follower count on the first hire  (done via the highlighted badge)
 * Progress is saved in state.tutorial so nothing repeats; Settings can reset it.
 */
type Pt = { x: number; y: number; gen?: string; slot?: number };
interface Step {
  id: string;
  text: string | ((c: GameController) => string);
  /** Position the hint near a DOM selector or a point on the canvas. */
  anchor: (c: GameController) => string | Pt | null;
  when: (c: GameController) => boolean;
}

export function initTutorial(ctrl: GameController): void {
  const root = document.getElementById('coach-root');
  if (!root) return;
  let patsLeft = 0;
  let target: Pt | null = null;
  const gram = document.getElementById('gram-badge');
  ctrl.on((e) => {
    // Compare the actual input with the last visible spotlight. Other cats can
    // trigger the same action, including two helpers of the same breed.
    if (active && !root.hidden) {
      if (active.id === 'pat' && e.type === 'click' && --patsLeft === 0) finish();
      else if (active.id === 'customer' && e.type === 'customer') finish();
      else if ((e.type === 'pet' || (e.type === 'wake' && e.mode === 'nap')) &&
        active.id === e.type && target?.gen === e.gen && target.slot === e.slot) finish();
    }
    // A purchase can arrive between earning the last macaron and the next frame.
    if (e.type === 'buy' && e.gen === 'kitten') ctrl.completeTutorial('hire');
    // Persist the unlock separately so the lesson can wait behind a modal or another hint.
    // A saved shop that already employed an Influencer before this lesson stays quiet.
    if (e.type === 'buy' && e.gen === 'influencer' && ctrl.state.gens.influencer === e.n) {
      ctrl.completeTutorial('influencer-hired');
    }
  });
  const dbg = () => window.__mc?.debug;
  const owner = () => window.__mc?.hero?.() ?? null;
  const kittenCost = (c: GameController) => genCostN(CAT_BY_ID.kitten, c.state.gens.kitten ?? 0, 1);
  const firstHire = (c: GameController) => !c.state.prestigeCount && !Object.values(c.state.gens).some(n => n > 0);
  const bulkSelected = () => !!document.querySelector('#buy-amount [data-n="10"].on');
  let progress = ctrl.state.tutorial;
  let replay = false;
  const steps: Step[] = [
    { id: 'pat', text: 'tutPat', anchor: owner, when: (c) => !progress.includes('hire') && (replay || firstHire(c)) },
    { id: 'earn', anchor: owner,
      when: (c) => progress.includes('pat') && !progress.includes('hire') && firstHire(c) && c.state.macarons < kittenCost(c),
      text: (c) => {
        const cost = kittenCost(c);
        const n = Math.ceil((cost - c.state.macarons) / c.clickValue());
        return t(n === 1 ? 'tutEarnOne' : 'tutEarn', { n, cost });
      } },
    { id: 'hire', text: () => t(bulkSelected() ? 'tutSingle' : 'tutHire'),
      anchor: () => bulkSelected() ? '#buy-amount [data-n="1"]' : '[data-buy="kitten"]',
      when: (c) => progress.includes('pat') && (replay || firstHire(c)) && c.state.macarons >= kittenCost(c) },
    { id: 'customer', text: 'tutCustomer', anchor: () => { const c = dbg()?.customer(); return c?.mode === 'browse' ? c : null; },
      when: (c) => c.state.tutorial.includes('hire') && dbg()?.customer()?.mode === 'browse' },
    { id: 'wake', text: 'tutWake', anchor: () => dbg()?.napper() ?? null, when: (c) => c.state.tutorial.includes('hire') && (c.state.gens.kitten ?? 0) > 0 && !!dbg()?.napper() },
    { id: 'pet', text: 'tutPet', anchor: () => dbg()?.roamer() ?? null, when: (c) => c.state.tutorial.includes('wake') && (c.state.gens.kitten ?? 0) > 0 && !!dbg()?.roamer() },
    { id: 'influencer', anchor: () => '#gram-badge',
      when: (c) => (replay || progress.includes('influencer-hired')) && hasInfluencer(c.state)
        && !!gram && !gram.hidden && gram.offsetWidth > 0,
      text: () => t('tutInfluencer', { min: ABILITY.influencer.firstSec / 60, hours: ABILITY.influencer.cooldownSec / 3600 }) },
  ];
  let active: Step | null = null;
  let node: HTMLElement | null = null;
  let scrolled = '';

  const label = (step: Step) => typeof step.text === 'string' ? t(step.text) : step.text(ctrl);
  const clear = () => { active = null; target = null; node = null; root.replaceChildren(); };
  const finish = () => { if (active) ctrl.completeTutorial(active.id); clear(); };
  gram?.addEventListener('click', () => {
    if (active?.id === 'influencer') finish();
  });

  const show = (step: Step) => {
    active = step; scrolled = '';
    if (step.id === 'pat') patsLeft = 3;
    node = el('div', { class: 'coach', 'data-step': step.id }, [
      el('div', { class: 'coach-light', 'aria-hidden': 'true' }),
      el('div', { class: 'coach-bubble', role: 'status' }, [label(step)]),
    ]);
    root.replaceChildren(node);
  };
  window.addEventListener('mc:lang', () => {
    if (!active || !node) return;
    node.querySelector('.coach-bubble')!.textContent = label(active);
  });

  /** The nearby control or character, used to keep the hint clear of the tap target. */
  const anchorRect = (step: Step): DOMRect | null => {
    const a = step.anchor(ctrl);
    target = typeof a === 'string' ? null : a;
    if (!a) return null;
    if (typeof a === 'string') {
      const e = document.querySelector<HTMLElement>(a);
      if (!e) return null;
      if (scrolled !== a) { scrolled = a; e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      const b = e.getBoundingClientRect();
      if (!b.width || b.bottom <= 0 || b.top >= window.innerHeight) return null;
      return new DOMRect(b.x - 7, b.y - 7, b.width + 14, b.height + 14);
    }
    const canvas = document.querySelector('#game canvas');
    if (!canvas) return null;
    const r = canvas.getBoundingClientRect();
    if (step.anchor === owner) {
      // The owner sits at the bottom of the canvas. Keep both ears and paws clear.
      const scale = Math.max(2, Math.min(4, Math.round(Math.min(r.width, r.height) / 180))) * 1.6;
      const half = 14 * scale + 6;
      return new DOMRect(r.left + a.x - half, r.top + a.y + 3 * scale - half, half * 2, half * 2);
    }
    const size = Math.max(72, Math.min(106, Math.min(r.width, r.height) * 0.16));
    return new DOMRect(r.left + a.x - size / 2, r.top + a.y - size / 2, size, size);
  };

  const hud = document.querySelectorAll('.hud-top, .hud-bonuses .pill, .hud-right');
  const place = () => {
    if (!active || !node) return;
    const a = anchorRect(active);
    if (!a) { node.style.display = 'none'; return; }
    node.style.display = '';
    const light = node.querySelector<HTMLElement>('.coach-light')!;
    light.style.transform = `translate(${Math.round(a.x)}px, ${Math.round(a.y)}px)`;
    light.style.width = `${a.width}px`;
    light.style.height = `${a.height}px`;
    // Only the current button gets the light. Keep the entire quantity selector clear of the hint.
    const amounts = active.id === 'hire' ? document.getElementById('buy-amount') : null;
    const anchorTop = amounts ? Math.min(a.top, amounts.getBoundingClientRect().top) : a.top;
    const bubble = node.querySelector<HTMLElement>('.coach-bubble')!;
    if (typeof active.text === 'function') {
      const message = active.text(ctrl);
      if (bubble.textContent !== message) bubble.textContent = message;
    }
    const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    let x = a.left + a.width / 2 - bw / 2;
    x = Math.max(8, Math.min(window.innerWidth - bw - 8, x));
    let top = 8;
    for (const element of hud) {
      const r = element.getBoundingClientRect();
      if (r.width && x < r.right && x + bw > r.left) top = Math.max(top, r.bottom + 8);
    }
    const above = Math.max(top, anchorTop - bh - 14), below = a.bottom + 14;
    const limit = window.innerHeight - bh - 8;
    const y = above + bh > anchorTop && below <= limit ? Math.max(top, below) : Math.min(limit, above);
    bubble.style.left = `${Math.round(x)}px`; bubble.style.top = `${Math.round(y)}px`;
  };

  const tick = () => {
    const modalOpen = ctrl.adInFlight || !!document.getElementById('modal-root')?.childElementCount;
    root.hidden = modalOpen;
    // Reset replaces the list, whereas completing a step appends to it.
    if (progress !== ctrl.state.tutorial) {
      progress = ctrl.state.tutorial;
      replay = true;
      clear();
    }
    // The countdown can reappear if the player spends macarons before hiring.
    if (active && (progress.includes(active.id) || !active.when(ctrl))) clear();
    if (!active && !modalOpen) {
      const next = steps.find((s) => !progress.includes(s.id) && s.when(ctrl));
      if (next) show(next);
    }
    if (!modalOpen) place();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
