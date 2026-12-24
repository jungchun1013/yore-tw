import { layer, smooth, type Source } from './pixels';

// The sediment and its glints in the original bell, [left, right) spans from y = 18.
const sediment = [
  [45,49], [44,50], [40,51], [39,53], [39,54], [39,56], [38,56], [37,57],
  [36,57], [36,55], [17,24,35,55], [16,28,34,58], [15,29,33,59], [15,30,31,59],
  [15,60], [15,59], [14,59], [14,58], [14,58], [15,57],
  [16,55], [21,54], [22,47,50,52], [23,32,33,46], [28,31,35,44], [37,39],
];

function separate(src: Source) {
  const bell = layer(74, 64), silt = layer(74, 64);
  bell.drawImage(src, 0, 0);
  sediment.forEach((row, i) => {
    const y = 18 + i;
    for (let j = 0; j < row.length; j += 2) {
      const x = row[j], width = row[j + 1] - x;
      silt.drawImage(src, x, y, width, 1, x, y, width, 1);
      // Continue the translucent glass behind the silt with this area's tint.
      bell.clearRect(x, y, width, 1);
      bell.drawImage(src, 33, y > 41 ? 45 : 23, 1, 1, x, y, width, 1);
    }
  });
  return { bell: bell.canvas, silt: silt.canvas };
}

const layers = new WeakMap<Source, ReturnType<typeof separate>>();
let frame: CanvasRenderingContext2D | undefined;

function wisps(p: CanvasRenderingContext2D, src: Source, t: number) {
  const fan = 1 - (1 - t) ** 3;
  const opacity = Math.min(1, t * 5) * smooth((1 - t) * 1.7);
  for (const side of [-1, 0, 1]) {
    const height = Math.round(12 + fan * (side === 0 ? 11 : 6 + side * 2));
    const bottom = 39 - Math.round((side === 0 ? 10 : 6 + side * 2) * t);
    for (let i = 0; i < height; i++) {
      const u = i / height;
      const curl = Math.sin(8 * u - t * 4 + side * 1.6);
      const mid = 37 + side * (7 + (7 + u * 4) * fan) + curl * (1 + 1.5 * fan);
      const width = Math.round((7 - 3 * fan + curl) * Math.sin(.65 + 2.4 * u));
      if (!width) continue;
      const x = Math.round(mid - width / 2), y = bottom - i;
      p.globalAlpha = opacity * .5;
      p.drawImage(src, 52, 34, 1, 1, x - 1, y, width + 2, 1);
      p.globalAlpha = opacity;
      p.drawImage(src, 48, 25, 1, 1, x, y, width, 1);
      if (curl < 0) p.drawImage(src, 18, 59, 1, 1, x, y, 1, 1);
    }
  }
}

export function drawJelly(c: CanvasRenderingContext2D, src: Source, age: number, hurtAge: number): void {
  let jelly = layers.get(src);
  if (!jelly) { jelly = separate(src); layers.set(src, jelly); }
  const p = frame ??= layer(74, 64);
  p.clearRect(0, 0, 74, 64);
  p.drawImage(jelly.bell, 0, 0, 74, 54, 0, 0, 74, 54);

  // The rim stays anchored while the tips trail the current.
  const phase = age * Math.PI / 1.7;
  for (let i = 0; i < 10; i += 2) {
    const sway = Math.round((i + 1) * .22 * Math.sin(phase * 2 - i * .11));
    p.drawImage(src, 0, 54 + i, 74, 2, sway, 54 + i, 74, 2);
  }

  const scatter = smooth(hurtAge / .15) * smooth((.94 - hurtAge) / .64);
  const gather = (1 - Math.cos(phase)) * .5 * (1 - scatter);
  const width = 46 - 2 * Math.round(10 * gather);
  const rise = Math.round(4 * gather);
  p.globalAlpha = (1 - scatter) * (.8 + .2 * gather);
  for (let y = 18; y < 44; y++) {
    const roll = Math.round(gather * 3 * Math.sin(phase + y * .29));
    p.drawImage(jelly.silt, 14, y, 46, 1, 37 - width / 2 + roll, y - rise, width, 1);
  }
  if (hurtAge < .76) wisps(p, src, hurtAge / .76);
  p.globalAlpha = 1;
  // Two highlights sit on the front surface of the bell.
  p.clearRect(17, 18, 8, 8);
  p.drawImage(src, 17, 18, 8, 8, 17, 18, 8, 8);
  p.clearRect(29, 23, 4, 5);
  p.drawImage(src, 29, 23, 4, 5, 29, 23, 4, 5);
  c.drawImage(p.canvas, 0, 0);
}
