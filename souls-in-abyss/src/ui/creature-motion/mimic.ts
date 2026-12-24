import { layer, smooth, type Source } from './pixels';

// The tongue crosses the rim and the left edge of the lock, [left, right)
// in the shared 83 × 68 drawing, starting at y = 34.
const tongue = [
  [19,32], [17,33], [16,34], [14,35], [14,34], [13,32], [13,31],
  [12,30], [12,30], [12,30], [12,30], [12,28], [12,28], [12,27],
  [12,26], [14,25], [15,24], [14,23], [14,23],
];

function separate(src: Source) {
  const mouth = layer(66, 14), chest = layer(83, 30), tip = layer(24, 19), tail = layer(24, 32);
  mouth.drawImage(src, 0, 24, 66, 10, 0, 0, 66, 10);
  mouth.drawImage(src, 0, 34, 64, 4, 0, 10, 64, 4);
  chest.drawImage(src, 0, 38, 64, 11, 0, 0, 64, 11);
  chest.drawImage(src, 0, 49, 66, 2, 0, 11, 66, 2);
  chest.drawImage(src, 0, 51, 83, 17, 0, 13, 83, 17);

  // Reflect the exposed brass and planks into the space under the tongue.
  chest.translate(59, 0);
  chest.scale(-1, 1);
  tongue.forEach(([l, r], row) => {
    const y = row + 34, w = r - l;
    tip.drawImage(src, l, y, w, 1, l - 11, row, w, 1);
    if (y < 38) mouth.drawImage(src, 40, 30, 1, 1, l, y - 24, w, 1);
    else if (y < 45) chest.drawImage(src, 37, y, 1, 1, 59 - r, y - 38, w, 1);
    else {
      const wood = Math.max(0, 14 - l);
      if (wood) chest.drawImage(src, 43, y, 1, 1, 45, y - 38, wood, 1);
      chest.drawImage(src, 59 - r, y, w - wood, 1, 59 - r, y - 38, w - wood, 1);
    }
  });

  // Extend the fur a few pixels behind the right corner of the chest.
  tail.drawImage(src, 64, 38, 2, 10, 1, 17, 3, 10);
  tail.drawImage(src, 66, 23, 17, 11, 6, 2, 17, 11);
  tail.drawImage(src, 64, 34, 19, 15, 4, 13, 19, 15);
  tail.drawImage(src, 66, 49, 17, 2, 6, 28, 17, 2);
  return { mouth: mouth.canvas, chest: chest.canvas, tip: tip.canvas, tail: tail.canvas };
}

const parts = new WeakMap<Source, ReturnType<typeof separate>>();

export function drawMimic(c: CanvasRenderingContext2D, src: Source, age: number, attackAge: number, untilAttack: number): void {
  const t = Math.min(age, attackAge);
  const ready = smooth((.28 - untilAttack) / .18) * smooth(untilAttack / .10);
  if (t >= 1.65 && !ready) { c.drawImage(src, 0, 0); return; }
  let pup = parts.get(src);
  if (!pup) { pup = separate(src); parts.set(src, pup); }

  // Tuck the tongue before the lid snaps shut, then give the tail two beats.
  const shut = smooth((t - .17) / .15) * smooth((1.33 - t) / .22);
  const wag = smooth((t - .35) / .15) * smooth((.69 - t) / .19)
    + .92 * smooth((t - .70) / .14) * smooth((1.05 - t) / .21);
  c.save();
  c.translate(63, 44);
  c.rotate(wag * 1.28);
  c.drawImage(pup.tail, -3, -23);
  c.restore();

  // The eyes emerge first. The lid lifts past its stop, the tongue follows,
  // and both settle while the paws stay planted.
  const pop = smooth((t - 1.23) / .13) * smooth((1.56 - t) / .20);
  const drop = Math.round(14 * shut - 5 * pop - 3 * ready);
  c.drawImage(src, 0, 0, 66, 24, 0, drop, 66, 24);
  if (drop < 14) c.drawImage(pup.mouth, 0, 24 + drop, 66, 14 - drop);
  c.drawImage(pup.chest, 0, 38);
  const out = 1 - smooth((t - .06) / .15) * smooth((1.47 - t) / .21);
  const flop = smooth((t - 1.35) / .12) * smooth((1.65 - t) / .18);
  const h = Math.round(19 * out + 4 * flop);
  if (h) {
    const tuck = Math.round(5 * (1 - out));
    const y = 37 - Math.round((3 - drop * .28) * out);
    c.drawImage(pup.tip, 11 + 2 * tuck, y, 24 - 2 * tuck, h);
  }
}
