// Keep the mist and just the latest pose at logical battle resolution.
const FPS = 16, PERIOD = 8;
interface FogLayer {
  mist: HTMLCanvasElement;
  arms?: CanvasRenderingContext2D;
  frame?: number;
}
const layers = new Map<number, FogLayer>();
function surface(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 188; cv.height = 128;
  return cv;
}

function paintMist(level: number): HTMLCanvasElement {
  const cv = surface(), c = cv.getContext('2d')!;
  const depth = level / 4;
  const mist = c.createImageData(cv.width, cv.height);
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const edge = 77 - depth * 72 + 10 * Math.sin(y * .09) + 4 * Math.sin(y * .34 + x * .1);
    const curl = Math.cos(x * .11 + 2 * Math.sin(y * .13)) + Math.sin(x * .07 - y * .26);
    const d = Math.min(1, Math.max(0, (x - edge + curl * 5) / 74));
    const a = Math.min(.94, (.39 + .54 * depth + curl * .085) * d);
    mist.data.set([29, 19, 46, Math.floor(18 * a) * 14], (y * cv.width + x) * 4);
  }
  c.putImageData(mist, 0, 0);
  return cv;
}

function pose(c: CanvasRenderingContext2D, heavy: boolean, time: number | null): void {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  const cycle = time === null ? 0 : time * 2 * Math.PI / PERIOD;
  const arm = (near: boolean, width: number, phase: number, speed: number, points: Stroke) => {
    const angle = time === null ? null : cycle * speed + phase + .32 * Math.sin(cycle + phase);
    tendril(c, near, width, points, angle);
  };
  // Each stroke travels left from a broad root, with an open, tapering tip.
  // Coordinates run from the root through two joined cubic curves.
  // Foreground + background: 3 + 2 at 10×, 4 + 3 at 20×.
  // Draw the far arms first. Offset the near ones by one logical pixel.
  arm(false, heavy ? 21 : 17, .7, 2, [200, 34, 160, 30, 159, 68, 122, 62, 100, 58, 95, 44, heavy ? 62 : 80, 51]);
  arm(false, heavy ? 19 : 16, 3.9, 3, [195, 17, 167, 0, 151, 7, 137, 20, 126, 30, 121, 44, heavy ? 85 : 105, 44]);
  if (heavy) arm(false, 23, 2.6, 2, [198, 136, 159, 108, 148, 121, 121, 117, 96, 113, 82, 95, 66, 109]);
  c.save();
  c.translate(-1, 0);
  arm(true, heavy ? 26 : 22, 1.9, 2, [198, 0, 170, 42, 151, 44, 119, 28, 92, 14, 71, 12, heavy ? 27 : 56, heavy ? 24 : 43]);
  arm(true, heavy ? 29 : 24, 4.7, 2, [201, 109, 155, 47, 137, 87, 104, 94, 68, 102, 71, 65, heavy ? 16 : 42, heavy ? 63 : 68]);
  arm(true, heavy ? 21 : 18, 1.1, 3, [197, 73, 165, 76, 157, 109, 135, 109, 118, 109, 112, 99, heavy ? 83 : 102, 102]);
  if (heavy) arm(true, 21, 5.8, 3, [195, 50, 153, 87, 126, 68, 97, 54, 81, 46, 73, 39, 52, 49]);
  c.restore();
}

type Stroke = [number, number, number, number, number, number, number,
               number, number, number, number, number, number, number];

function tendril(c: CanvasRenderingContext2D, near: boolean, width: number, points: Stroke, angle: number | null): void {
  const reach = (points[0] - points[12]) / 160;
  const body = new Path2D(), rim = new Path2D();
  for (let step = 0; step <= 400; step++) {
    const t = step / 400;
    // The second curve reuses the last point of the first.
    const start = t < .5 ? 0 : 6;
    const v = t < .5 ? t * 2 : t * 2 - 1, u = 1 - v;
    const coord = (i: number) => points[i] * u**3 + 3 * points[i+2] * v*u*u +
      3 * points[i+4] * v*v*u + points[i+6] * v**3;
    // A travelling bend starts at the anchored root. Longer arms flex further
    // and their tips trail behind the stem, following a small elliptical arc.
    const wave = (angle ?? 0) - t * (4 + 3 * reach);
    const flex = angle === null ? 0 : Math.max(0, t - .13) * reach * (near ? 11 : 9);
    const x = Math.round(coord(start) + flex * t * .72 * Math.cos(wave));
    const y = Math.round(coord(start + 1) + flex * Math.sin(wave));
    const w = Math.max(1, Math.round(width * (1 - t)**1.32));
    const top = y - Math.floor(w / 2);
    body.rect(x, top, 1, w);
    if (w > 4 && step % 90 < 58) rim.rect(x, top + 1, 1, 1);
  }
  c.fillStyle = near ? 'rgba(7,7,15,.78)' : 'rgba(22,20,34,.68)';
  c.fill(body);
  c.fillStyle = 'rgba(106,99,137,.23)';
  c.fill(rim);
}

export function drawFog(c: CanvasRenderingContext2D, level: number, time: number | null): void {
  if (!level) return;
  let layer = layers.get(level);
  if (!layer) {
    layer = { mist: paintMist(level), arms: level >= 3 ? surface().getContext('2d')! : undefined };
    layers.set(level, layer);
  }
  const drift = Math.sin((time ?? 0) * (level < 3 ? .8 : 2 * Math.PI / PERIOD));
  c.drawImage(layer.mist, 136, -4 + Math.round(drift * 3));
  if (!layer.arms) return;
  const frame = time === null ? -1 : Math.floor(time * FPS) % (PERIOD * FPS);
  if (layer.frame !== frame) {
    pose(layer.arms, level === 4, frame === -1 ? null : frame / FPS);
    layer.frame = frame;
  }
  c.drawImage(layer.arms.canvas, 136, -4);
}
