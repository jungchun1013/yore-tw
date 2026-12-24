import { layer, smooth, type Source } from './pixels';

// Follow the edge of the heart-shaped facial disc, from the base of
// the plumes at y = 18 to the point of the chin. Right ends are exclusive.
const faceRows = [
  [0,41], [0,41], [0,42], [0,42], [0,42], [0,43], [0,43], [0,42],
  [0,42], [0,41], [0,41], [0,40], [5,40], [6,39], [7,38], [8,37],
  [8,35], [10,33], [12,32], [13,26], [14,25], [15,24], [16,23], [17,22], [18,21],
];

function separate(src: Source) {
  const body = layer(68, 64), head = layer(60, 45);
  head.translate(1, 1);
  head.drawImage(src, 0, 0, 58, 18, 0, 0, 58, 18);
  body.drawImage(src, 0, 18, 68, 46, 0, 18, 68, 46);
  faceRows.forEach(([a, b], i) => {
    const y = 18 + i;
    head.drawImage(src, a, y, b - a, 1, a, y, b - a, 1);
    body.clearRect(a, y, b - a, 1);
    // Continue the neck beneath the lifted chin, keeping this dye's feathers.
    const x = Math.max(a, 7 + Math.max(0, 29 - y));
    body.drawImage(src, 24, 39 + i % 6, 10, 1, x, y, b - x, 1);
  });
  body.drawImage(src, 5, 30, 1, 1, 5, 30, 2, 2);

  function eyes(pose: 'look' | 'half' | 'slit') {
    const cel = layer(60, 45);
    cel.drawImage(head.canvas, 0, 0);
    cel.translate(1, 1);
    for (const x of [12, 28]) {
      // Face, eye white and pupil all come from the same lit sprite.
      cel.drawImage(src, 18, 22, 1, 1, x - 2, 19, x === 12 ? 6 : 8, 10);
      if (x === 12) cel.drawImage(src, 18, 22, 1, 1, 16, 20, 1, 5);
      if (pose === 'look') {
        cel.drawImage(src, 14, 20, 1, 1, x - 1, 21, 5, 7);
        cel.drawImage(src, x, 21, 4, 7, x - 1, 20, 4, 7);
      } else if (pose === 'half') {
        cel.drawImage(src, x, 21, 4, 7, x, 23, 4, 4);
      } else {
        const slope = x === 12 ? 1 : -1;
        cel.drawImage(src, 13, 24, 1, 1, x - 3, 24 - slope, 3, 2);
        cel.drawImage(src, 13, 24, 1, 1, x - 1, 24, 3, 2);
        cel.drawImage(src, 13, 24, 1, 1, x + 1, 24 + slope, 3, 2);
      }
    }
    return cel.canvas;
  }
  return { body: body.canvas, head: head.canvas, look: eyes('look'), half: eyes('half'), slit: eyes('slit') };
}

const parts = new WeakMap<Source, ReturnType<typeof separate>>();

export function drawOwl(c: CanvasRenderingContext2D, src: Source, age: number, attackAge: number, untilAttack: number): void {
  // Turn up toward the owner about once every three attacks. The eyes lead.
  const t = age % 6.6;
  const rest = smooth((untilAttack - .32) / .25) * smooth((attackAge - .15) / .22);
  const glance = smooth((t - .4) / .25) * smooth((1.53 - t) / .32) * rest;
  const look = t > .33 && t < 1.36 && rest > .4;
  const squint = smooth((.32 - untilAttack) / .11) * smooth(untilAttack / .08);
  if (!look && !glance && !squint) { c.drawImage(src, 0, 0); return; }

  let owl = parts.get(src);
  if (!owl) { owl = separate(src); parts.set(src, owl); }
  const face = squint > .6 ? owl.slit : squint > .15 ? owl.half : look ? owl.look : owl.head;
  c.drawImage(owl.body, 0, 0);
  c.save();
  c.translate(21 - Math.round(2 * glance), 24 + Math.round(2 * squint - 2 * glance));
  c.rotate(.29 * glance);
  c.drawImage(face, -22, -25);
  c.restore();
}
