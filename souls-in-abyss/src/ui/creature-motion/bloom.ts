import { layer, smooth, type Source } from './pixels';

// The two flowers share a crown with the leaves. Cut only the petal pixels
// so that the green hood, gold trim and eyes stay still as the petals open.
function blossoms(src: Source) {
  const petals = layer(68, 19);
  const rows = [
    [24,28], [23,29], [22,30], [16,30,36,39], [15,30,33,40],
    [15,30,31,41], [14,29,30,44], [14,30,30,45], [15,30,30,45],
    [15,29,31,45], [15,27,32,44], [15,26,32,43], [15,26,32,43],
    [16,19,21,26,33,37,38,43], [22,25,34,36,39,42],
  ];
  rows.forEach((row, n) => {
    for (let j = 0; j < row.length; j += 2) {
      const x = row[j], w = row[j + 1] - x;
      petals.drawImage(src, x, n + 2, w, 1, x, n + 2, w, 1);
    }
  });
  return petals.canvas;
}

const flowers = new WeakMap<Source, HTMLCanvasElement>();
export function drawBloom(c: CanvasRenderingContext2D, src: Source, heal: number) {
  c.drawImage(src, 0, 0);
  if (heal >= .92) return;
  let petals = flowers.get(src);
  if (!petals) { petals = blossoms(src); flowers.set(src, petals); }
  // The far flower opens a little later. Keep both centres above the brow.
  for (const x of [22, 37]) {
    const t = heal - (x === 22 ? 0 : .08);
    const open = smooth(t / .23) * smooth((.84 - t) / .4);
    const dx = Math.round(open * (x === 22 ? -3 : 3)), dy = -Math.round(open * 3);
    for (const side of [-1, 1]) for (const top of [-1, 1]) {
      const sx = x + (side === 1 ? 0 : -7), sy = top === 1 ? 10 : 2;
      c.drawImage(petals, sx, sy, 7, 8, sx + dx + Math.round(2 * open) * side, sy + dy + Math.round(2 * open) * top, 7, 8);
    }
    c.drawImage(petals, x - 7, 2, 14, 16, x - 7 + dx, 2 + dy, 14, 16);
    c.fillStyle = '#fff1bd';
    const r = Math.round(3 * open);
    if (r) {
      c.fillRect(x + dx - r, 9 + dy, 2 * r, 2);
      c.fillRect(x + dx - 1, 10 + dy - r, 2, 2 * r);
    }
  }
}

// One seed of light and a short, stepped trail. Self healing arcs back towards
// the spirit's face. Round the path on the battle strip's 2× pixel grid.
export function drawDew(c: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, age: number, bend = 0) {
  if (age < .2 || age > .98) return;
  c.save(); c.scale(.5, .5);
  for (let i = 4; i >= 0; i--) {
    const t = (age - .2 - .037 * i) / .62;
    if (t < 0 || t > 1) continue;
    const u = smooth(t), arc = 4 * t * (1 - t);
    const px = Math.round(2 * (x + (tx - x) * u + bend * arc));
    const py = Math.round(2 * (y + (ty - y) * u - 13 * arc));
    c.globalAlpha = smooth(t / .12) * (1 - smooth((t - .78) / .22)) * (1 - i * .18);
    c.fillStyle = i ? '#ade4c7' : '#fff1bd';
    if (!i) {
      c.fillRect(px - 1, py - 4, 2, 8);
      c.fillRect(px - 4, py - 1, 8, 2);
    } else c.fillRect(px - 1, py - 1, 2, 2);
  }
  c.restore();
}
