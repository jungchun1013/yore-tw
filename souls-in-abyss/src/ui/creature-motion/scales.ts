import { layer, smooth, type Source } from './pixels';

// All ten dyes have the same 148 × 144 silhouette. Keep the cap, pillar
// and blue bearing fixed, with the beam turning behind the bearing.
function separate(src: Source) {
  const post = layer(148, 144), arm = layer(148, 62), pin = layer(148, 50);
  const loaded = layer(53, 92), empty = layer(56, 123);
  function copy(to: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    to.drawImage(src, x, y, w, h, x, y, w, h);
  }
  copy(post, 60, 0, 30, 21);
  copy(post, 64, 21, 20, 4);
  copy(post, 66, 25, 14, 1);
  copy(post, 66, 26, 12, 22);
  copy(post, 64, 48, 16, 2);
  copy(post, 62, 50, 20, 1);
  copy(post, 54, 51, 35, 41);
  copy(post, 0, 92, 90, 20);
  copy(post, 0, 112, 95, 8);
  copy(post, 0, 120, 107, 3);
  copy(post, 0, 123, 148, 21);
  copy(pin, 69, 29, 7, 1);
  copy(pin, 65, 30, 13, 1);
  copy(pin, 63, 31, 17, 2);
  copy(pin, 61, 33, 20, 2);
  copy(pin, 60, 35, 22, 8);
  copy(pin, 61, 43, 19, 2);
  copy(pin, 62, 45, 18, 1);
  copy(pin, 63, 46, 16, 1);
  copy(pin, 64, 47, 15, 2);

  arm.drawImage(src, 64, 29, 1, 1, 60, 30, 22, 11);
  arm.drawImage(src, 64, 29, 1, 1, 72, 40, 12, 8);
  copy(arm, 0, 7, 60, 14);
  copy(arm, 0, 21, 64, 4);
  copy(arm, 0, 25, 66, 8);
  copy(arm, 30, 33, 32, 1);
  copy(arm, 40, 34, 21, 8);
  copy(arm, 78, 26, 60, 5);
  copy(arm, 80, 31, 58, 13);
  copy(arm, 79, 44, 59, 6);
  copy(arm, 82, 50, 56, 1);
  copy(arm, 90, 51, 48, 9);
  // Continue the dark brass outline behind the two moving suspension rings.
  arm.drawImage(src, 64, 29, 1, 1, 21, 29, 6, 4);
  arm.drawImage(src, 64, 29, 1, 1, 114, 57, 7, 3);
  copy(loaded, 21, 29, 6, 2);
  copy(loaded, 20, 31, 11, 2);
  copy(loaded, 19, 33, 12, 1);
  copy(loaded, 0, 34, 40, 8);
  copy(loaded, 0, 42, 53, 50);
  empty.translate(-92, 0);
  copy(empty, 114, 57, 7, 3);
  copy(empty, 92, 60, 56, 54);
  copy(empty, 98, 114, 50, 9);
  return { post: post.canvas, arm: arm.canvas, pin: pin.canvas, loaded: loaded.canvas, empty: empty.canvas };
}

const parts = new WeakMap<Source, ReturnType<typeof separate>>();
let pose: CanvasRenderingContext2D | undefined;

export function drawScales(c: CanvasRenderingContext2D, src: Source, age: number, attackAge: number, untilAttack: number): void {
  let scales = parts.get(src);
  if (!scales) { scales = separate(src); parts.set(src, scales); }

  // In the source the empty pan is already 31 pixels lower. Swing back
  // through level (-.32 radians) and let the stone pull down the left arm.
  const first = attackAge === Infinity;
  const t = first ? age : attackAge;
  const load = first ? smooth(t / .13) : smooth((t - .71) / .66);
  const bounce = first ? 0 : smooth((t - 1.37) / .16) * smooth((1.72 - t) / .19);
  const settle = first ? 0 : .16 - .24 * smooth((t - .03) / .14)
    + .12 * smooth((t - .17) / .17) - .04 * smooth((t - .34) / .2);
  const lift = first ? smooth((.32 - untilAttack) / .11) : smooth((.73 - untilAttack) / .32);
  const fall = Math.max(0, 1 - untilAttack / (first ? .14 : .21)) ** 2;
  const weighted = first ? -.32 - .28 * load : settle - .60 * load + .05 * bounce;
  const angle = weighted * (1 - lift) - .32 * lift + .48 * fall;

  // Quantise the pivots and let the pan rims lag the beam. Only the upper
  // links shear, leaving the stone and both bowls on the native pixel grid.
  const recoil = Math.max(0, t - .04);
  const swing = first ? fall : fall + Math.cos(recoil * 14) * Math.exp(-recoil * 4);
  const sin = Math.sin(angle), cos = Math.cos(angle) - 1;
  const p = pose ??= layer(180, 164);
  p.clearRect(0, 0, 180, 164);
  p.save();
  p.translate(16, 20);
  p.drawImage(scales.post, 0, 0);
  p.save();
  p.translate(71, 38);
  p.rotate(angle);
  p.drawImage(scales.arm, -71, -38);
  p.restore();
  p.drawImage(scales.pin, 0, 0);
  function hang(pan: HTMLCanvasElement, x: number, y: number, offset: number, rim: number, lag: number) {
    const arc = x * cos - y * sin;
    const dx = offset + Math.round(arc);
    const dy = Math.round(x * sin + y * cos);
    const panX = offset + Math.round(arc + lag);
    const top = y + 38;
    p.save();
    p.translate(dx, dy + top);
    p.transform(1, 0, (panX - dx) / (rim - top), 1, 0, 0);
    p.drawImage(pan, 0, 0, pan.width, rim, 0, -top, pan.width, rim);
    p.restore();
    p.drawImage(pan, 0, rim, pan.width, pan.height - rim, panX, dy + rim, pan.width, pan.height - rim);
  }
  hang(scales.loaded, -46, -7, 0, 55, -2 * swing - 2 * load * (1 - lift));
  hang(scales.empty, 47, 21, 92, 99, 7 * swing);
  p.restore();
  c.drawImage(p.canvas, -16, -20);
}
