import type { STAR_FORMS } from '../data/creatures';
import { current, sweepDelay } from './star-current';
import { poses } from './star-strands';

export type Form = typeof STAR_FORMS[number];
type Light = ReturnType<typeof current> & {
  x: number; y: number; strength: number; sweep: number; size: number;
};

export const COUNT = 620;
const cache = new Map<Form, Light[]>();

export function randomSource(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Integrate arc length along each feather, limb or plume. Indexing by weighted
// length keeps even spacing through tight bends and thins out the trailing ends.
function measure(form: Form) {
  const samples: {x: number; y: number; mass: number}[] = [];
  const start = form === 'star-deer' ? 265 : 50;
  const reach = form === 'star-deer' ? 370 : 815;
  let mass = 0;
  for (const [density, x0, y0, ...path] of poses[form].strands) {
    let x = x0, y = y0;
    for (let i = 0; i < path.length; i += 6) {
      const ax = x, ay = y;
      const [bx, by, cx, cy, dx, dy] = path.slice(i, i + 6);
      for (let j = 1; j <= 96; j++) {
        const t = j / 96, u = 1 - t;
        const px = ax * u**3 + 3 * bx * u*u*t + 3 * cx * u*t*t + dx * t**3;
        const py = ay * u**3 + 3 * by * u*u*t + 3 * cy * u*t*t + dy * t**3;
        const front = Math.max(0, 1 - Math.max(0, px - start) / reach);
        mass += density * Math.hypot(px - x, py - y) * (.87 + .53 * front ** 1.6);
        x = px; y = py;
        samples.push({x, y, mass});
      }
    }
  }
  return {samples, mass};
}

export function formation(form: Form): Light[] {
  const cached = cache.get(form);
  if (cached) return cached;
  const lights: Light[] = [];
  const rand = randomSource(739);
  const {samples, mass} = measure(form);
  function add(x: number, y: number, strength: number, size: number) {
    lights.push({x, y, strength, size, sweep: sweepDelay(form, x, y), ...current(form, x, y)});
  }
  for (const [x, y] of poses[form].beacons) add(x, y, 1, 3);
  const n = COUNT - lights.length;
  let cursor = 0;
  for (let i = 0; i < n; i++) {
    const at = mass * (i + .31 + .38 * rand()) / n;
    while (samples[cursor].mass < at) cursor++;
    const {x, y} = samples[cursor];
    const stray = rand() < .06;
    const spread = stray ? 18 : 2.3;
    const size = rand();
    add(x + (rand() - rand()) * spread, y + (rand() - rand()) * spread,
      (.57 + .42 * rand()) * (stray ? .65 : 1), size < .24 ? 0 : size < .90 ? 1 : 2);
  }
  // Break the correspondence between consecutive curves during dispersal.
  // Permanent stars keep their identity across the four poses.
  const fixed = poses[form].beacons.length;
  for (let i = COUNT - 1; i > fixed; i--) {
    const j = fixed + Math.floor(rand() * (i + 1 - fixed));
    [lights[i], lights[j]] = [lights[j], lights[i]];
  }
  cache.set(form, lights);
  return lights;
}
