/** A split thread of light. Draw at physical resolution, with the tail lagging the core. */
function frame(i: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 24; cv.height = 42;
  const c = cv.getContext('2d')!;
  const phase = i * Math.PI / 4;
  const ribbon = (x: number, y: number, radius: number, color: string, alpha: number) => {
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.fillRect(Math.round(x) - radius, y, 2 * radius + 1, 1);
  };
  for (let y = 0; y < 41; y++) {
    const x = 12 + Math.sin(phase - y * .19) * (1 + Math.abs(y - 14) * .16);
    const pulse = Math.max(0, 1 - Math.abs(y - 14) / (y < 14 ? 14 : 24));
    const r = Math.floor(3.7 * pulse ** 1.45);
    ribbon(x, y, r + 4, '#7496ad', pulse * .16);
    ribbon(x, y, r + 2, '#94b6d5', pulse * .34);
    ribbon(x, y, r, '#94b6d5', .25 + pulse * .75);
    if (y > 5 && y < 30) ribbon(x, y, Math.max(0, r - 1), '#b5d5d9', Math.min(1, pulse * 1.6));
    if (y >= 10 && y <= 21) ribbon(x, y, 0, '#c7e2dc', 1);
    if (y > 10 && y < 35) {
      const t = (y - 10) / 25;
      ribbon(x - 7 * Math.sin(t * Math.PI), y, 0, '#94b6d5', .8 - t * .55);
    }
  }
  return cv;
}

let frames: HTMLCanvasElement[] | undefined;
export function drawSoul(c: CanvasRenderingContext2D, x: number, y: number, age: number, still: boolean, returning: boolean): void {
  frames ??= Array.from({length: 8}, (_,i) => frame(i));
  c.save();
  c.translate(x, y); c.scale(.5, .5);
  const drift = still ? 0 : Math.round(Math.sin(age * 3.4) * 3);
  c.drawImage(frames[still ? 0 : Math.floor(age * 8) % frames.length], drift - 12, -14);
  const fade = c.globalAlpha;
  if (!still) for (let k = 0; k < 6; k++) {
    const t = (age * .84 + k / 6) % 1;
    c.fillStyle = '#b5d5d9';
    c.globalAlpha = fade * (1 - t);
    c.fillRect(Math.round(9 * Math.sin(k * 4.1 + age * 2)), Math.round(returning ? -6 - t * 27 : 8 + t * 30), 1, 3);
  }
  c.restore();
}
