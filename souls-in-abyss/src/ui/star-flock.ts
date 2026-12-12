import { STAR_FORMS } from '../data/creatures';
import { FADE_WIDTH, strandOpacity } from './star-current';
import { COUNT, formation, randomSource, type Form } from './star-paths';

export { STAR_FORMS as forms };

const TAU = Math.PI * 2;
const HOLD_SECONDS = 2.5;
const TRANSITION_SECONDS = 2 * 1.5; // disperse, then assemble
const FORM_SECONDS = HOLD_SECONDS + TRANSITION_SECONDS;
const FLOW_SECONDS = 4.5;
const { sin, cos } = Math;
function smooth(n: number): number {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
}

const random = randomSource(8374);
const souls = Array.from({ length: COUNT }, () => ({
  phase: random() * TAU, depth: random(), lag: random(),
  dx: (random() - random()) * 235, dy: (random() - random()) * 178,
}));

export function flockPhase(art: string, age: number) {
  const step = Math.floor(age / FORM_SECONDS);
  const from = art === 'beiming' ? STAR_FORMS[step % STAR_FORMS.length] : art as Form;
  const to = art === 'beiming' ? STAR_FORMS[(step + 1) % STAR_FORMS.length] : from;
  return { from, to, progress: Math.max(0, (age % FORM_SECONDS - HOLD_SECONDS) / TRANSITION_SECONDS) };
}
const sparks = new Map<number, HTMLCanvasElement>();
function spark(size: number, small: boolean) {
  const key = size + (small ? 4 : 0);
  const cached = sparks.get(key);
  if (cached) return cached;
  const cv = document.createElement('canvas');
  const r = (small ? [1, 2, 3, 6] : [3, 5, 7, 16])[size];
  cv.width = cv.height = 2 * r + 1;
  const g = cv.getContext('2d')!;
  g.translate(r, r);
  const halo = g.createRadialGradient(.5, .5, 0, .5, .5, r);
  halo.addColorStop(0, '#94b6d5a8'); halo.addColorStop(1, '#7496ad00');
  g.fillStyle = halo; g.fillRect(-r, -r, cv.width, cv.height);
  g.fillStyle = ['#94b6d5', '#d2eff2', '#c7e2dc', '#edfeff'][size];
  const arm = (small ? [0, 0, 0, 2] : [0, 1, 2, 10])[size];
  for (let j = arm; j >= 0; j--) {
    g.globalAlpha = 1 - j / (arm + 1);
    g.fillRect(-j, 0, 2 * j + 1, 1); g.fillRect(0, -j, 1, 2 * j + 1);
  }
  sparks.set(key, cv);
  return cv;
}

/** Draw a transparent frame. Each visible light is one member of the flock. */
export function paintFlock(c: CanvasRenderingContext2D, art: string, age: number, flowTime?: number): boolean {
  const { width, height } = c.canvas, small = width < 450;
  const { from, to, progress } = flockPhase(art, age);
  const source = formation(from), target = formation(to);
  c.clearRect(0, 0, width, height);
  c.save();
  const time = age % FORM_SECONDS;
  // Each form's current runs at the original speed through the handoff.
  // The arriving pose reaches phase zero just as it becomes the next source.
  const angle = TAU * (flowTime ?? time) / FLOW_SECONDS;
  const nextAngle = TAU * (flowTime ?? (time - FORM_SECONDS)) / FLOW_SECONDS;
  c.globalCompositeOperation = 'lighter';
  const sweep = time / HOLD_SECONDS * 1.35 - .18;
  const pulse = smooth(time / .32) * smooth((HOLD_SECONDS - time) / .32);
  for (let i = 0; i < COUNT; i++) {
    const { phase, depth, lag, dx, dy } = souls[i];
    const a = source[i], b = target[i];
    const start = a.x / 900;
    // Keep particle takeoff and landing inside the same local fades as the
    // filaments, even when the two animals have very different proportions.
    const leave = .5 * (a.sweep + FADE_WIDTH * .3 * lag);
    const land = .5 * (1 + b.sweep + FADE_WIDTH * (.7 + .3 * lag));
    const q = smooth((progress - leave) / (land - leave));
    const loose = 4 * q * (1 - q);
    const flying = smooth((progress - leave) / .10) * smooth((land - progress) / .10);
    const distance = (sweep - start - .04 * sin(a.y / 65)) / .12;
    const wave = Math.exp(-distance * distance) * pulse;
    const glint = pulse * (.5 + .5 * sin(time * 5 + phase)) ** 4;
    const ax = a.x + a.dx * cos(angle - a.delay);
    const ay = a.y + a.dy * sin(angle - a.delay);
    const bx = b.x + b.dx * cos(nextAngle - b.delay);
    const by = b.y + b.dy * sin(nextAngle - b.delay);
    let x = ax + (bx - ax) * q, y = ay + (by - ay) * q;
    const vx = dx + 24 * sin(phase + 4 * q);
    const vy = dy + 18 * cos(phase + 5 * q);
    x += vx * loose * Math.min(1, (vx < 0 ? x : 900 - x) / 260);
    y += vy * loose * Math.min(1, (vy < 0 ? y : 510 - y) / 197);
    // Each soul moves continuously from its own point on one curve to the next.
    const home = q < .5 ? a : b;
    const settled = strandOpacity(home.sweep, q < .5 ? progress * 2 : progress * 2 - 1, q >= .5);
    const theta = angle * (1 - q) + nextAngle * q;
    const shimmer = .95 + .05 * sin(2 * theta + phase) + .55 * wave + .22 * glint;
    const intensity = home.strength * shimmer * settled * (1 - flying) + flying * (.38 + .49 * depth);
    const drift = home.size === 3 ? 0 : 1.1;
    x += drift * cos(theta + phase);
    y += drift * sin(theta + phase);
    const size = flying > .5 ? (depth < .3 ? 0 : 1) : home.size;
    const dot = spark(size, small), r = (dot.width - 1) / 2;
    c.globalAlpha = Math.min(1, intensity * (small ? 1.22 : 1));
    c.drawImage(dot, x * width / 900 - .5 - r, y * height / 510 - .5 - r);
  }
  c.restore();
  return true;
}

let lastArt = '', lastTick = -1;
let frame: HTMLCanvasElement | undefined;
export function flockFrame(art: string, age: number): HTMLCanvasElement {
  if (!frame) {
    frame = document.createElement('canvas');
    frame.width = 216; frame.height = 124;
  }
  const tick = Math.floor(age * 24);
  if (art !== lastArt || tick !== lastTick) {
    const ready = paintFlock(frame.getContext('2d')!, art, tick / 24);
    lastArt = ready ? art : ''; lastTick = tick;
  }
  return frame;
}
