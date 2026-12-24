import { layer, smooth, type Source } from './pixels';

// The rope arm from its socket to the wrist. Each row from y = 97 has
// [start, end) pairs, split where the lip of the bell shows through.
const armRows = [
  [66,73], [64,73], [64,73], [63,73], [62,73], [62,73], [61,73], [60,72],
  [31,34,59,71], [29,36,58,71], [28,37,56,70], [28,44,54,69], [28,47,51,68],
  [28,67], [28,65], [30,64], [31,63], [33,62], [34,62], [36,60], [38,56],
  [42,55], [42,53],
];

// The two fissures already in the casting, down the crown and across the mouth.
const cracks = [
  [[96,33], [102,39], [102,43], [96,49], [96,52], [89,60], [87,62]],
  [[89,60], [93,62], [98,69], [98,71], [89,80], [86,81], [78,88], [77,91]],
  [[108,92], [108,94], [103,100], [103,102], [98,108], [97,111], [99,114],
    [98,117], [94,121], [93,126]],
];

function separate(src: Source) {
  // Leave a transparent margin for rotation. The hand and mallet stay rigid.
  const shell = layer(132, 130), grip = layer(37, 130), arm = layer(76, 130);
  for (const c of [shell, grip, arm]) c.translate(1, 1);
  shell.drawImage(src, 35, 0, 95, 128, 35, 0, 95, 128);
  grip.drawImage(src, 0, 0, 35, 128, 0, 0, 35, 128);
  armRows.forEach((row, i) => {
    const y = 97 + i;
    for (let j = 0; j < row.length; j += 2) {
      const x = row[j], w = row[j + 1] - x;
      arm.drawImage(src, x, y, w, 1, x, y, w, 1);
      if (x < 35) grip.clearRect(x, y, w, 1);
      if (x >= 51) shell.drawImage(src, 75, y < 101 ? 98 : 104, 1, 1, x, y, w, 1);
    }
  });
  // Rebuild the occluded rim from its lower edge in the current area's light.
  [36,37,39,40,41,42,44,46,48,50,52,54,55,56].forEach((edge, i) => {
    const y = 106 + i;
    shell.clearRect(35, y, edge - 35, 1);
    if (y < 108) return;
    const inside = edge + 10;
    shell.drawImage(src, 55, 118, 13, 1, edge, y, 10, 1);
    if (inside < 67) shell.drawImage(src, 76, 110, 1, 1, inside, y, 67 - inside, 1);
  });
  // Round off the cuff under the fingers so the wrist can turn freely.
  arm.drawImage(src, 29, 109, 1, 1, 24, 106, 7, 5);
  arm.drawImage(src, 37, 110, 1, 1, 26, 106, 5, 2);

  const light = layer(132, 130);
  light.fillStyle = '#fff9e2';
  for (const path of cracks) {
    for (let i = 1; i < path.length; i++) {
      const [x0, y0] = path[i - 1], [x1, y1] = path[i];
      for (let y = y0; y <= y1; y++) {
        const x = Math.round(x0 + (x1 - x0) * (y - y0) / (y1 - y0));
        light.drawImage(src, 74, 58, 1, 1, x, y + 1, 4, 1);
        light.fillRect(x + 1, y + 1, 2, 1);
      }
    }
  }
  return { shell: shell.canvas, grip: grip.canvas, arm: arm.canvas, light: light.canvas };
}

const parts = new WeakMap<Source, ReturnType<typeof separate>>();
let frame: CanvasRenderingContext2D | undefined;

export function drawBell(c: CanvasRenderingContext2D, src: Source, age: number, attackAge: number, untilAttack: number): void {
  let bell = parts.get(src);
  if (!bell) { bell = separate(src); parts.set(src, bell); }

  // The arm leads the wind-up. The wrist catches up in the last part of
  // the arc, stays on the metal for a few frames, then bounces off.
  const t = untilAttack < .6 ? -untilAttack : attackAge;
  const lift = smooth((t + .6) / .4) * smooth((.57 - t) / .39);
  const strike = smooth((t + .175) / .19) * smooth((.21 - t) / .16);
  const swing = Math.max(0, Math.min(1, 1 + t / .15));
  const wrist = swing ** 2 * smooth((.18 - t) / .12);
  const sway = Math.sin(age * 3.7) * (1 - lift);
  const settle = smooth((t - .34) / .25) * smooth((.88 - t) / .29);
  const reach = 1 + .33 * (lift - strike);
  const arm = .70 * lift - .33 * strike - .045 * sway - .08 * settle;
  const grip = -.32 * lift + wrist - .055 * sway + .26 * settle;

  // The weight hangs from the top ring. Each swing back is smaller.
  const ring = t > 0 && t < 1.8 ? Math.sin(t * 10) * Math.exp(-2.8 * t) : 0;
  const tilt = .028 * sway + .09 * lift * smooth((.13 - t) / .13) - .30 * ring;
  const p = frame ??= layer(212, 178);
  p.clearRect(0, 0, 212, 178);
  p.save();
  p.translate(55 + 88, 35 + 15);
  p.rotate(tilt);
  p.translate(-88, -15);
  p.drawImage(bell.shell, -1, -1);
  if (attackAge < .29) {
    p.globalAlpha = smooth((.29 - attackAge) / .21);
    p.drawImage(bell.light, -1, -1);
    p.globalAlpha = 1;
  }

  p.translate(68, 102);
  p.rotate(arm);
  p.scale(reach, 1);
  p.drawImage(bell.arm, -69, -103);
  p.translate(-41, 5);
  p.scale(1 / reach, 1);
  p.rotate(grip - arm);
  p.drawImage(bell.grip, -28, -108);
  p.restore();
  c.drawImage(p.canvas, -55, -35);
}
