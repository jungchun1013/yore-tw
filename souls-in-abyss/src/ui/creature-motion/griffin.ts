import { layer, smooth, type Source } from './pixels';

// From the gap behind the mane to the two feathers resting on the back.
// Each strip ends at the given row (inclusive) and starts at x on the 138 × 124 art.
const edge = [
  [49, 58], [50, 57], [51, 56], [52, 54], [55, 51], [56, 50],
  [65, 49], [66, 50], [69, 51], [71, 52], [73, 54], [74, 55],
  [75, 56], [76, 57],
];

function split(src: Source) {
  const body = layer(138, 124), wing = layer(92, 81);
  body.drawImage(src, 0, 0);
  function move(x: number, y: number, width: number, height: number) {
    wing.drawImage(src, x, y, width, height, x - 48, y, width, height);
    body.clearRect(x, y, width, height);
  }
  let y = 5;
  for (const [end, x] of edge) {
    move(x, y, 138 - x, end - y + 1);
    y = end + 1;
  }
  move(59, 77, 7, 1);
  move(72, 77, 7, 1);
  move(62, 78, 3, 1);

  // Continue the hidden shoulder with the lit fur and outline from the back.
  body.globalCompositeOperation = 'destination-over';
  for (let x = 49; x <= 68; x++) {
    const top = 55 + Math.round((x - 49) * 1.09);
    body.drawImage(src, 70, 78, 1, 1, x, top, 1, 2);
    body.drawImage(src, 65, 78, 1, 1, x, top + 2, 1, 3);
    if (top < 74) body.drawImage(src, 59, 79, 1, 1, x, top + 5, 1, 74 - top);
  }
  return { body: body.canvas, wing: wing.canvas };
}

const parts = new WeakMap<Source, ReturnType<typeof split>>();

export function drawGriffin(c: CanvasRenderingContext2D, src: Source, age: number, attackAge: number, untilAttack: number): void {
  // The shoulder rises first. The long feathers trail it on the return stroke.
  const ready = smooth(age / .25);
  const lift = ready * Math.max(smooth((.56 - untilAttack) / .44), smooth((.41 - attackAge) / .34));
  const fan = ready * Math.max(smooth((.43 - untilAttack) / .4), smooth((.55 - attackAge) / .43));
  if (!lift && !fan) {
    c.drawImage(src, 0, 0);
    return;
  }
  let bird = parts.get(src);
  if (!bird) { bird = split(src); parts.set(src, bird); }
  c.drawImage(bird.body, 0, 0);
  c.save();
  c.translate(51, 63);
  c.transform(1 + .09 * fan - .1 * lift, -.44 * lift - .08 * fan, .06 * lift, 1 + .09 * fan, 0, -1.5 * fan);
  c.drawImage(bird.wing, -3, -63);
  c.restore();
}
