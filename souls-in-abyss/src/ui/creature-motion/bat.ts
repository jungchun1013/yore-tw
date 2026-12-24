import { layer, smooth, type Source } from './pixels';

// Inner edges of the folded wings, traced on the shared 56 × 76 silhouette.
// Each row gives the last y, left wing end (exclusive), right wing start.
const folds = [
  [16, 23, 23], [21, 24, 24], [22, 25, 25], [25, 26, 26], [29, 27, 27],
  [36, 28, 28], [44, 27, 27], [46, 26, 26], [47, 24, 34], [48, 23, 36],
  [49, 23, 37], [50, 21, 38], [51, 20, 39], [52, 18, 40], [53, 17, 40],
  [54, 16, 40], [55, 15, 40], [57, 14, 40], [58, 13, 40], [62, 12, 40],
  [65, 11, 40], [69, 10, 40], [75, 9, 40],
];

function separate(src: Source) {
  // Transparent padding keeps the browser from softening the rotated image edges.
  const body = layer(56, 80), left = layer(58, 76), right = layer(58, 76);
  body.translate(0, 2);
  left.translate(1, 0);
  right.translate(1, 0);
  body.drawImage(src, 0, 0, 56, 13, 0, 0, 56, 13);
  // Hidden torso. Extend the stone ridges from the heels, tapering into the dark ruff.
  body.drawImage(src, 10, 13, 28, 12, 14, 13, 20, 16);
  for (let x = 13; x <= 35; x++) {
    const offset = Math.abs(x - 24);
    const top = 24 + Math.max(0, offset - 7);
    const hem = 47 - Math.round(offset * .6);
    const bottom = 58 - Math.max(0, (offset - 7) * 2);
    body.drawImage(src, 20, 58, 1, 1, x, top, 1, bottom - top);
    if (offset >= 11) continue;
    body.drawImage(src, 23, 63, 1, 1, x, top, 1, bottom - top - 1);
    body.drawImage(src, 33, 51, 1, 1, x, top, 1, hem - top + 4);
    body.drawImage(src, x, 17, 1, 10, x, top, 1, hem - top);
  }

  // Preserve the face and ears between the folded wings.
  let y = 13;
  for (const [end, l, r] of folds) {
    const h = end - y + 1;
    left.drawImage(src, 0, y, l, h, 0, y, l, h);
    right.drawImage(src, r, y, 56 - r, h, r, y, 56 - r, h);
    if (r > l) body.drawImage(src, l, y, r - l, h, l, y, r - l, h);
    y += h;
  }

  // As the near wing rolls over, its underside shows the same membrane as the far wing.
  const open = layer(58, 76);
  open.translate(1, 0);
  for (let row = 44; row <= 57; row++) {
    const x = Math.round(26 + (row - 44) ** 2 / 10);
    open.drawImage(src, 45, 56, 1, 1, x - 1, row, 1, 1);
    open.drawImage(src, 47, 55, 1, 1, x, row, 45 - x, 1);
    if (row < 54) open.drawImage(src, 45, 50, 1, 1, x + 2, row, 42 - x, 1);
  }
  open.drawImage(right.canvas, -1, 0);

  // Eyes catch the light just before pushing off. Sample the original colours after map lighting.
  const shut = layer(56, 76), slit = layer(56, 76);
  shut.drawImage(src, 0, 0);
  slit.drawImage(src, 0, 0);
  for (const x of [21, 27]) {
    shut.drawImage(src, 23, 63, 1, 1, x, 61, 2, 4);
    shut.drawImage(src, 20, 58, 1, 1, x - 1, 63, 4, 1);
    slit.drawImage(src, 23, 63, 1, 1, x, 61, 2, 2);
    slit.drawImage(src, 20, 58, 1, 1, x - 1, 62, 4, 1);
    body.drawImage(src, 21, 55, 1, 1, x, 61, 2, 3);
    body.drawImage(src, 21, 55, 1, 1, x - 1, 62, 1, 2);
  }
  return {
    body: body.canvas, left: left.canvas, right: right.canvas, open: open.canvas,
    shut: shut.canvas, slit: slit.canvas,
  };
}

const parts = new WeakMap<Source, ReturnType<typeof separate>>();
let pose: CanvasRenderingContext2D | undefined;
let torso: CanvasRenderingContext2D | undefined;

export function drawBat(c: CanvasRenderingContext2D, src: Source, age: number, attackAge: number): void {
  let bat = parts.get(src);
  if (!bat) { bat = separate(src); parts.set(src, bat); }

  const t = attackAge;
  if (t >= .72) {
    // The first peek follows spawn. Later peeks follow the stone bat's 1.4-second attack cadence.
    const peek = t === Infinity ? age - .16 : Math.max(.80 - t, t - 1.24);
    c.drawImage(peek < 0 ? bat.shut : peek < .05 ? bat.slit : src, 0, 0);
    return;
  }
  const spread = smooth((t - .05) / .13) * smooth((.72 - t) / .19);
  const dip = smooth((t - .16) / .11) * smooth((.53 - t) / .24);
  const lift = spread * (1 - dip);
  const turn = .56 * dip;
  const downstroke = smooth((t - .29) / .12) * smooth((.56 - t) / .15);
  const angle = spread * 1.48 + .22 * dip - .62 * downstroke;

  // Tuck the feet on the pixel grid before banking to keep the waist seam opaque.
  const tuck = Math.round(spread * 17);
  const core = torso ??= layer(56, 80);
  core.clearRect(0, 0, 56, 80);
  core.drawImage(bat.body, 0, 0, 56, 39, 0, tuck, 56, 39 - tuck);
  core.drawImage(bat.body, 0, 39, 56, 41, 0, 39, 56, 41);

  // Bank around the eyes. Composite before fading so hit flashes affect the joints evenly.
  const padX = 60, padY = 16;
  const p = pose ??= layer(160, 104);
  p.clearRect(0, 0, 160, 104);
  p.save();
  p.translate(padX + 25 - Math.round(28 * dip), padY + 62 - Math.round(9 * lift));
  p.rotate(turn);
  p.translate(-25, -62);
  p.drawImage(core.canvas, 0, -2);
  for (const dir of [-1, 1]) {
    p.save();
    p.translate(24, 13 + 32 * spread);
    p.rotate(dir * -angle);
    if (spread > .45) {
      p.scale(dir, 1);
      p.drawImage(bat.open, -25, -13);
    } else p.drawImage(dir < 0 ? bat.left : bat.right, -25, -13);
    p.restore();
  }
  p.restore();
  c.drawImage(p.canvas, -padX, -padY + Math.round(29 * dip));
}
