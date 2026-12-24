import { layer, smooth, type Source } from './pixels';

// Follow the bent seam between the stone leaves, in native 35 × 128 coordinates.
const spine = [[0, 20], [23, 16], [38, 16], [49, 17], [61, 16], [69, 15], [86, 16], [97, 17], [127, 15]];
const seam = Array.from({ length: 128 }, (_, y) => {
  const i = spine.findIndex(([end]) => end >= y);
  if (!i) return spine[0][1];
  const [a, x] = spine[i - 1], [b, z] = spine[i];
  return Math.round(x + (z - x) * (y - a) / (b - a));
});

function rise(t: number, from: number, to: number) {
  return smooth((t - from) / (to - from));
}

// Reveal the two edges from the middle out. Slide the leaves over the gold
// slit instead of squeezing the source pixels. Cache at most 20 small cels.
const leaves = new WeakMap<Source, HTMLCanvasElement[]>();
function open(src: Source, step: number): Source {
  if (step === 20) return src;
  let frames = leaves.get(src);
  if (!frames) leaves.set(src, frames = []);
  if (frames[step]) return frames[step];
  const c = layer(src.width, src.height);
  frames[step] = c.canvas;
  const spread = rise(step, 0, 14), part = rise(step, 5, 20);
  for (let y = 0; y < seam.length; y++) {
    const x = seam[y], distance = Math.abs(y - 62);
    const width = Math.round(spread * (24 - distance * .24));
    const slide = Math.round(5 * (1 - part) * (1 - rise(distance, 2, 32)));
    if (width > 0) {
      const left = Math.min(x - slide, width), right = Math.min(src.width - x - slide - 1, width);
      c.drawImage(src, x - left - slide, y, left, 1, x - left, y, left, 1);
      c.drawImage(src, x + slide + 1, y, right, 1, x + 1, y, right, 1);
    }
    if (distance < 34 || (width === 0 && distance < 54)) {
      c.fillStyle = distance < 21 ? '#f4e7d5' : distance < 34 ? '#cdb99f' : '#897391';
      c.fillRect(x, y, 1, 1);
    } else if (width > 0) c.drawImage(src, x, y, 1, 1, x, y, 1, 1);
  }
  return c.canvas;
}

// A pointed eyelid, with its outer corner one pixel higher on the right.
const eye = [
  '      dddd', '    ddaaad', '  ddaaggad', ' daaggggad', 'daggggggad',
  'dagggggad ', 'dagggaad  ', 'daaaddd   ', 'dddd      ',
];
const ink: Record<string, string> = { d: '#705366', a: '#b28056', g: '#eace93' };

export function drawGap(c: CanvasRenderingContext2D, src: Source, age: number, attackAge: number): void {
  const t = age % 4.4;
  const aperture = rise(t, .22, 1.04) * (1 - rise(t, 3.05, 4));
  c.drawImage(open(src, Math.round(20 * aperture)), 0, 0);
  const lid = Math.round(4 * rise(t, .81, 1.16) * (1 - rise(t, 2.86, 3.18)));
  if (lid) {
    const gaze = Math.round(2 - 4 * rise(t, 1.27, 2.01) + 2 * rise(t, 2.64, 3.05));
    for (let row = 4 - lid; row <= 4 + lid; row++) {
      for (let col = 0; col < eye[row].length; col++) {
        const pixel = eye[row][col];
        if (pixel === ' ') continue;
        const dx = col - 4 - gaze;
        const pupil = pixel !== 'd' && (dx === 0 || dx === 1) && Math.abs(row - 4) < 3;
        c.fillStyle = pupil ? (dx === 0 && row === 3 ? '#fff6df' : '#40364e') : ink[pixel];
        c.fillRect(11 + col, 57 + row, 1, 1);
      }
    }
  }
  // An attack travels along the crack. The wall itself stays put.
  if (attackAge < .32) {
    const reach = Math.round(47 * rise(attackAge, 0, .32));
    c.save(); c.globalAlpha *= 1 - rise(attackAge, .08, .32);
    c.fillStyle = '#fff3d7';
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const y = 61 + direction * (5 + reach + i);
        c.fillRect(seam[y], y, i < 3 ? 2 : 1, 1);
      }
    }
    c.restore();
  }
}
