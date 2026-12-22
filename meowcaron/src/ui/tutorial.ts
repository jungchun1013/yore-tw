import type { GameController } from '../core/controller';
import { genCostN } from '../core/economy';
import { CAT_BY_ID } from '../content/cats';
import { t } from '../i18n';
import { el } from './dom';
import { icon } from './icons';

/**
 * One-time hints with a spotlight following the current character or control.
 *   pat   → the owner on the stage                     (done after 3 more pats)
 *   earn  → pats left until the first kitten is affordable
 *   hire  → the first "Hire" button                    (done when a kitten is bought)
 *   customer → a visitor ready to order at the front counter (done when served)
 *   wake  → a kitten that dozed off on the floor       (shown when one is napping, done when it is tapped awake)
 *   pet   → any cat walking about                      (done when a cat is petted)
 * Progress is saved in state.tutorial so nothing repeats; Settings can reset it.
 */
type Pt = { x: number; y: number };
interface Step {
  id: string;
  text: string | ((c: GameController) => string);
  /** Position the hint near a DOM selector or a point on the canvas. */
  anchor: (c: GameController) => string | Pt | null;
  when: (c: GameController) => boolean;
  /** called when the step is shown; returns the predicate that finishes it */
  start?: (c: GameController) => (c: GameController) => boolean;
}

export function initTutorial(ctrl: GameController): void {
  const root = document.getElementById('coach-root');
  if (!root) return;
  let woke = 0, petted = 0;
  ctrl.on((e) => {
    if (e.type === 'wake') woke++;
    if (e.type === 'pet') petted++;
    // A purchase can arrive between earning the last macaron and the next frame.
    if (e.type === 'buy' && e.gen === 'kitten') ctrl.completeTutorial('hire');
  });
  const dbg = () => window.__mc?.debug;
  const owner = () => window.__mc?.hero?.() ?? null;
  const kittenCost = (c: GameController) => genCostN(CAT_BY_ID.kitten, c.state.gens.kitten ?? 0, 1);
  const firstHire = (c: GameController) => !c.state.prestigeCount && !Object.values(c.state.gens).some(n => n > 0);
  const bulkSelected = () => !!document.querySelector('#buy-amount [data-n="10"].on');
  let progress = ctrl.state.tutorial;
  let replay = false;
  const steps: Step[] = [
    { id: 'pat', text: 'tutPat', anchor: owner, when: (c) => !progress.includes('hire') && (replay || firstHire(c)),
      start: (c) => { const n = c.state.clicks + 3; return (c2) => c2.state.clicks >= n; } },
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
      when: (c) => c.state.tutorial.includes('hire') && dbg()?.customer()?.mode === 'browse',
      start: (c) => { const n = Object.values(c.state.customersServed).reduce((a, b) => a + b, 0); return (c2) => Object.values(c2.state.customersServed).reduce((a, b) => a + b, 0) > n; } },
    { id: 'wake', text: 'tutWake', anchor: () => dbg()?.napper() ?? null, when: (c) => c.state.tutorial.includes('hire') && (c.state.gens.kitten ?? 0) > 0 && !!dbg()?.napper(),
      start: () => { const n = woke + 1; return () => woke >= n; } },
    { id: 'pet', text: 'tutPet', anchor: () => dbg()?.roamer() ?? null, when: (c) => c.state.tutorial.includes('wake') && (c.state.gens.kitten ?? 0) > 0 && !!dbg()?.roamer(),
      start: () => { const n = petted + 1; return () => petted >= n; } },
  ];
  let active: Step | null = null;
  let isDone: ((c: GameController) => boolean) | null = null;
  let node: HTMLElement | null = null;
  let scrolled = '';

  const label = (step: Step) => typeof step.text === 'string' ? t(step.text) : step.text(ctrl);
  const clear = () => { active = null; isDone = null; node = null; root.replaceChildren(); };
  const finish = () => { if (active) ctrl.completeTutorial(active.id); clear(); };

  const show = (step: Step) => {
    active = step; scrolled = ''; isDone = step.start?.(ctrl) ?? null;
    node = el('div', { class: 'coach', 'data-step': step.id }, [
      el('div', { class: 'coach-light', 'aria-hidden': 'true' }),
      el('div', { class: 'coach-bubble', role: 'status' }, [el('span', {}, [label(step)]), el('button', { class: 'coach-ok', 'aria-label': t('gotIt') }, [icon('check')])]),
    ]);
    node.querySelector<HTMLButtonElement>('.coach-ok')!.onclick = (e) => {
      e.stopPropagation();
      // Dismissing the pat lesson also dismisses its countdown.
      if (step.id === 'pat') ctrl.completeTutorial('earn');
      finish();
    };
    root.replaceChildren(node);
  };
  window.addEventListener('mc:lang', () => {
    if (!active || !node) return;
    node.querySelector('span')!.textContent = label(active);
    node.querySelector('button')!.setAttribute('aria-label', t('gotIt'));
  });

  /** The nearby control or character, used to keep the hint clear of the tap target. */
  const anchorRect = (step: Step): DOMRect | null => {
    const a = step.anchor(ctrl);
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
      const span = bubble.querySelector('span')!, message = active.text(ctrl);
      if (span.textContent !== message) span.textContent = message;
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
    const modalOpen = !!document.getElementById('modal-root')?.childElementCount;
    root.hidden = modalOpen;
    // Reset replaces the list, whereas completing a step appends to it.
    if (progress !== ctrl.state.tutorial) {
      progress = ctrl.state.tutorial;
      replay = true;
      clear();
    }
    if (active && isDone?.(ctrl)) finish();
    // Affordability can change in either direction. Only save 'earn' on dismissal.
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
