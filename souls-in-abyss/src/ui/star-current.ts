import type { Form } from './star-paths';

function ramp(v: number) {
  const u = Math.min(1, Math.max(0, v));
  return u * u * (3 - 2 * u);
}

// Time along a head-to-tail sweep. Measure from the muzzle so forward paws,
// lower fins and tall antlers follow their roots instead of a vertical wipe.
const bounds: Record<Form, [noseX: number, noseY: number, tailX: number]> = {
  'star-whale': [24, 195, 885],
  'star-bird': [45, 190, 860],
  'star-deer': [265, 165, 625],
  'star-fox': [70, 235, 870],
};

export const FADE_WIDTH = .26;
export function sweepDelay(form: Form, x: number, y: number): number {
  const [nose, level, tail] = bounds[form];
  const along = (x - nose) / (tail - nose);
  const reach = Math.abs(y - level);
  let distance = along + reach * .0007 * (1 - along);
  if (form === 'star-deer') {
    const antlers = ramp((155 - y) / 90);
    const legs = ramp((y - 285) / 150);
    distance = distance * (1 - .54 * antlers) + .16 * legs * (1 - along);
  } else if (form === 'star-fox') {
    distance += .22 * ramp((y - 260) / 100) * (1 - along);
  }
  // Invert a cosine ease once at load time. Equal lengths take longer at
  // both ends, with an overlapping fade for the individual strands.
  const u = Math.max(0, Math.min(1, distance));
  return (1 - FADE_WIDTH) * Math.acos(1 - 2 * u) / Math.PI;
}

export function strandOpacity(delay: number, progress: number, arriving: boolean) {
  const passed = ramp((progress - delay) / FADE_WIDTH);
  return arriving ? passed : 1 - passed;
}

// Each light travels on its own short arc. Delay increases along the strands,
// with separate currents for the flukes, feather tips, antlers and trailing legs.
// Distances are in the 900 × 510 reference space. The face stays anchored.
export function current(form: Form, x: number, y: number) {
  const tail = ramp((x - 430) / 410);
  const body = ramp((x - 150) / 300);
  let dx = 0, dy = 0, delay = 0;
  switch (form) {
    case 'star-whale': {
      const fin = ramp((y - 290) / 150);
      dx = 13 * fin + 3 * tail;
      dy = body * 9 + tail * 25 - 5 * fin;
      delay = x * .010 + (y - 210) * .004 + fin * .8;
      break;
    }
    case 'star-fox': {
      const paws = ramp((y - 285) / 110);
      dx = 7 * paws + 5 * tail;
      dy = body * 10 + tail * 23 + 4 * paws;
      delay = x * .013 + (y - 240) * (.004 + tail * .005);
      break;
    }
    case 'star-bird': {
      const feathers = ramp((220 - y) / 180) * ramp((x - 200) / 180);
      dx = 10 * feathers;
      dy = body * 6 + feathers * 13 + tail * 18;
      delay = .012 * x + .008 * (y - 200);
      break;
    }
    case 'star-deer': {
      const antler = ramp((155 - y) / 120);
      const leg = ramp((y - 305) / 170);
      dx = 12 * antler + 9 * leg;
      dy = 11 * ramp((x - 322) / 220) * (1 - antler) * (1 - leg);
      delay = (x - 320) * .018 + Math.abs(y - 200) * .013;
      break;
    }
  }
  return { dx, dy, delay };
}
