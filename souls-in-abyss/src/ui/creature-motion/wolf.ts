import type { BattleMotion } from '../motion';
import { layer, smooth, type Source } from './pixels';

// Separate the jaw at the ruff and trace the tail along the haunch.
// The few pixels under the two joints are sampled from the same lit coat.
function split(src: Source) {
  const body = layer(96, 90), tail = layer(96, 60), head = layer(42, 36);
  body.drawImage(src, 0, 0);
  head.drawImage(src, 0, 0, 42, 29, 0, 0, 42, 29);
  head.drawImage(src, 14, 29, 19, 7, 14, 29, 19, 7);
  body.clearRect(0, 0, 42, 29);
  body.drawImage(src, 13, 31, 20, 1, 13, 26, 20, 3);
  for (const [x, y, h] of [[56, 0, 37], [64, 37, 5], [66, 42, 2], [68, 44, 13], [69, 57, 3]]) {
    tail.drawImage(src, x, y, 96 - x, h, x, y, 96 - x, h);
    body.clearRect(x, y, 96 - x, h);
  }
  body.drawImage(src, 17, 0, 1, 1, 67, 45, 1, 11);
  return { body: body.canvas, tail: tail.canvas, head: head.canvas };
}

const parts = new WeakMap<Source, ReturnType<typeof split>>();
let frame: CanvasRenderingContext2D | undefined;
const floor = 88;

// Ink follows the leading paw. A strike during the dive ripples out to the
// left without interrupting the tail or restarting the animal's descent.
function pool(c: CanvasRenderingContext2D, src: Source, t: number, depth: number, rise: number, strike: number) {
  const spread = smooth((t - .06) / .32) * (1 - rise);
  const center = Math.round(22 * smooth((t - .08) / .35) + 21 * smooth((t - .98) / .4));
  const radius = Math.round(55 * spread + 8 * depth);
  if (radius < 1) return;
  const reach = Math.round(32 * strike * depth);
  c.globalAlpha = Math.min(1, spread * 3);
  for (let y = -5; y <= 5; y++) {
    const r = Math.round(radius * (1 - y * y / 29));
    const current = Math.round(6 * Math.sin(t * 7 + y * .83));
    const edge = Math.max(0, reach - Math.abs(y) * 10);
    c.fillStyle = Math.abs(y) >= 4 ? '#43384e' : '#2e293c';
    c.fillRect(center - r + current - edge, floor + y, 2 * r + edge, 1);
  }
  for (let i = 0; i < 7; i++) {
    const u = (t * .94 + i * .37) % 1;
    const x = center + Math.round(radius * (.96 - 2 * u));
    const y = floor + (i % 2 ? 1 : -1) * (2 + i % 5);
    const w = Math.round((4 + (i * 7) % 19) * spread * Math.sin(u * Math.PI));
    if (w) c.drawImage(src, 17, 1, 1, 1, x, y, w, 1);
  }
  c.globalAlpha = 1;
}

// The four paws keep their original size and stay planted during a breath.
// The lower legs flex at the hocks, with the front pair reaching first.
// The front paws extend a couple of columns left of their shins.
// Each row gives shin bounds, paw bounds and forward reach.
const legs = [[7, 24, 7, 22, -6], [24, 40, 22, 40, -2], [40, 59, 40, 59, 3], [59, 78, 59, 78, 5]];
function feet(c: CanvasRenderingContext2D, body: HTMLCanvasElement, slope: number, offset: number, leap: number, step: number) {
  for (let i = 0; i < legs.length; i++) {
    const [x, end, paw, edge, forward] = legs[i], w = end - x;
    const knee = 68 + Math.round(offset + (x + w / 2) * slope);
    const back = (i === 0 || i === 3 ? 1 : -1) * step;
    const reach = Math.round(forward * leap + 3 * back);
    const ankle = 79 - Math.round((i % 2 ? 2 : 4) * leap + Math.max(0, 3 * back));
    c.save();
    c.translate(x, knee);
    c.transform(1, 0, reach / (ankle - knee), 1, 0, 0);
    c.drawImage(body, x, 68, w, 11, 0, 0, w, ankle - knee);
    c.restore();
    c.drawImage(body, paw, 79, edge - paw, 11, paw + reach, ankle, edge - paw, 11);
  }
}

export function drawWolf(c: CanvasRenderingContext2D, src: Source, m: BattleMotion, untilAttack: number, hop: number) {
  let wolf = parts.get(src);
  if (!wolf) { wolf = split(src); parts.set(src, wolf); }
  const t = m.wolfDiveAge, age = m.spawnAge, hit = m.attackAge;
  const extra = m.wolfPeek;
  const plunge = smooth((t - .18) / .59);
  // Keep the tail fully above the shadow for one slow swish. On a feint
  // it ducks back under, then leads the body out before the next pounce.
  const tailStart = extra ? 1.16 : 1.23;
  const holdEnd = tailStart + .27 + .60;
  const bodyStart = extra ? holdEnd + .62 : holdEnd;
  const rise = smooth((t - bodyStart) / (extra ? .5 : .69));
  const depth = plunge - rise;
  // All dives leave the tail up after the ears sink. It reappears before
  // the ears, occasionally feinting once before the real ascent.
  const dip = smooth((t - .78) / .32);
  const lift = smooth((t - tailStart) / .27);
  const tease = extra ? lift * (1 - smooth((t - holdEnd) / .25)) : 0;
  const tailUp = extra ? smooth((t - holdEnd - .32) / .25) : lift;
  const tailDepth = dip - tease - tailUp;
  const exposed = 1 - depth;

  // Load the shoulders, spring from the hind legs, then settle back onto
  // the paws. The chest keeps breathing between attacks, with a delayed nod.
  const wind = smooth((.17 - untilAttack) / .17);
  const brace = smooth((.32 - untilAttack) / .18) * (1 - wind) * exposed;
  const strike = Math.max(wind, 1 - smooth((hit - .08) / .5));
  const leap = (wind || smooth((.27 - hit) / .27)) * exposed;
  const breath = age * Math.PI * 2 / 2.4;
  const settle = smooth((hit - .18) / .14) * smooth((.58 - hit) / .26);
  const fore = (1.6 * Math.sin(breath) - .45 * hop + 4 * brace + 2.5 * settle - 2 * leap) * exposed;
  const hind = (.65 * Math.sin(breath - .6) + 2.5 * brace - .7 * hop) * exposed;
  const slope = (hind - fore) / 42, offset = fore - 21 * slope;
  const diving = smooth((t - .16) / .34) * smooth((.78 - t) / .25);
  const nod = .065 * Math.sin(breath - .7) - .20 * brace - .18 * strike - .48 * diving;
  const forward = t < 1.15 ? 1 - smooth((t - 1.1) / .05) : strike * exposed;
  const x = Math.round(3 * brace - 24 * forward);
  const y = Math.round(94 * depth - 4 * leap);
  const step = t > hit && hit < .62 ? exposed * Math.sin(2 * Math.PI * smooth((hit - .14) / .48)) : 0;
  const p = frame ??= layer(192, 112);
  p.clearRect(0, 0, 192, 112);
  p.save(); p.translate(52, 12);
  if (depth || t < .18) pool(p, src, t, depth, rise, strike);
  p.save();
  p.beginPath(); p.rect(-52, -12, 192, 102); p.clip();

  // The tail stays attached to the hip on land and pivots at the waterline
  // while the body is below. The tip travels in a slower arc than the chest.
  const flick = smooth((t - tailStart - .18) / .37) - smooth((t - holdEnd + .27) / .37);
  const sway = .16 * Math.sin(breath * 1.5 - .75) + .06 * Math.sin(breath * 3);
  const hip = y + 48 + offset + 66 * slope;
  p.save();
  p.translate(x + 66 - Math.round(25 * tease), Math.min(floor + 3, hip) + Math.round(45 * tailDepth));
  p.rotate(sway + .22 * diving + .19 * leap - .46 * flick);
  p.drawImage(wolf.tail, -66, -48);
  p.restore();

  p.translate(x, y);
  feet(p, wolf.body, slope, offset, leap, step);
  p.transform(1, slope, 0, 1, 0, offset);
  p.drawImage(wolf.body, 0, 0, 96, 69, 0, 0, 96, 69);
  p.translate(22, 29); p.rotate(nod); p.drawImage(wolf.head, -22, -29);
  p.restore();
  if (depth > 0) {
    p.globalCompositeOperation = 'source-atop';
    p.fillStyle = '#2e293c';
    for (let i = 0; i < 5; i++) {
      p.globalAlpha = (1 - i / 5) * smooth(depth * 6);
      p.fillRect(-50, floor - 2 * i, 175, 2);
    }
  }
  p.restore();
  c.drawImage(p.canvas, -52, -12);
}
