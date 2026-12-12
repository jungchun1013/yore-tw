import { test, expect } from '@playwright/test';
import { AREAS } from '../src/data/areas';
import { canHop, STAR_FORMS } from '../src/data/creatures';
import { petOf } from '../src/data/pets';
import { current, strandOpacity, sweepDelay } from '../src/ui/star-current';
import { makeMonster } from '../src/game/monsters';
import { COUNT, formation } from '../src/ui/star-paths';
import { flockPhase } from '../src/ui/star-flock';

test('suspended monsters and recruited spirits skip the ground beat', () => {
  for (const art of [...STAR_FORMS, 'beiming', 'flame-spirit', 'wisp', 'jelly',
    'faceless', 'bat', 'bell', 'book', 'gap', petOf('bloom')!.art]) {
    expect(canHop(art)).toBe(false);
  }
  for (const art of ['star-fallen', 'flower-deer', 'bear', 'antler-dragon',
    petOf('owl')!.art, petOf('griffy')!.art, petOf('mimipup')!.art]) {
    expect(canHop(art)).toBe(true);
  }
});

test('star currents trail the face and travel along the filaments', () => {
  for (const form of ['star-whale', 'star-fox', 'star-bird'] as const) {
    const face = current(form, 120, 185);
    const body = current(form, 400, 245);
    const tail = current(form, 820, 190);
    expect([face.dx, face.dy]).toEqual([0, 0]);
    expect(tail.dy).toBeGreaterThan(body.dy);
    expect(tail.delay).toBeGreaterThan(body.delay);
  }
  const eye = current('star-deer', 304, 165);
  expect([eye.dx, eye.dy]).toEqual([0, 0]);
  expect(current('star-deer', 430, 42).dx).toBeGreaterThan(0);
});

test('both transitions ease from the head through the torso to the tail', () => {
  for (const [form, nose, tail, y] of [
    ['star-whale', 24, 885, 195], ['star-deer', 265, 625, 165],
    ['star-fox', 70, 870, 235], ['star-bird', 45, 860, 190],
  ] as const) {
    const delay = (fraction: number) => sweepDelay(form, nose + fraction * (tail - nose), y);
    const middle = delay(.6) - delay(.4);
    expect(delay(.2) - delay(0)).toBeGreaterThan(middle);
    expect(delay(1) - delay(.8)).toBeGreaterThan(middle);
    for (const arriving of [false, true]) {
      const opacity = (x: number, t: number) => strandOpacity(delay(x), t, arriving);
      expect(opacity(.5, 0)).toBe(arriving ? 0 : 1);
      expect(opacity(0, .5)).toBe(arriving ? 1 : 0);
      expect(opacity(.5, .5)).toBeCloseTo(.5);
      expect(opacity(1, .5)).toBe(arriving ? 0 : 1);
      expect(opacity(1, 1)).toBe(arriving ? 1 : 0);
    }
  }
  expect(sweepDelay('star-fox', 40, 340)).toBeGreaterThan(sweepDelay('star-fox', 90, 235));
  expect(sweepDelay('star-deer', 310, 465)).toBeGreaterThan(sweepDelay('star-deer', 310, 165));
});

test('each starlit animal regroups in place and Beiming alone changes form', () => {
  for (const form of STAR_FORMS) {
    const homes = AREAS.filter(a => a.mons.some(m => m.art === form));
    expect(homes.map(a => a.key)).toEqual(['ruins', 'nest']);
    const monster = makeMonster(homes[0].mons.find(m => m.art === form)!, 60);
    expect(monster.name.zh).toMatch(/^星熠/);
    for (const time of [0, 4, 5.5, 9.5, 15, 21.9]) {
      expect(flockPhase(form, time)).toMatchObject({ from: form, to: form });
    }
    expect(flockPhase(form, 4).progress).toBeCloseTo(.5);
  }
  const homes = AREAS.filter(a => a.mons.some(m => m.art === 'beiming'));
  expect(homes.map(a => a.key)).toEqual(['abyss']);
  expect(makeMonster(homes[0].mons.find(m => m.art === 'beiming')!, 100).name.zh).toBe('北冥');
  STAR_FORMS.forEach((form, i) => {
    const step = 5.5 * i;
    expect(flockPhase('beiming', step)).toMatchObject({ from: form, progress: 0 });
    for (const [index, elapsed] of [2.5, 3.25, 4, 4.75].entries()) {
      expect(flockPhase('beiming', step + elapsed).progress).toBeCloseTo(index / 4);
    }
    expect(flockPhase('beiming', step + 4).to).toBe(flockPhase('beiming', step + 5.5).from);
  });
  expect(flockPhase('beiming', 22)).toEqual(flockPhase('beiming', 0));
});

test('all four shapes are independent constellations with one destination per soul', () => {
  for (const form of STAR_FORMS) {
    const stars = formation(form);
    expect(stars).toHaveLength(COUNT);
    expect(stars.every(p => p.x - p.dx > 0 && p.x + p.dx < 900 &&
      p.y - Math.abs(p.dy) > 0 && p.y + Math.abs(p.dy) < 510)).toBe(true);
    expect(stars.filter(p => p.size === 3).length).toBeGreaterThanOrEqual(3);
    expect(stars.some(p => p.sweep < .1)).toBe(true);
    expect(stars.some(p => p.sweep > .57)).toBe(true);
  }
});
