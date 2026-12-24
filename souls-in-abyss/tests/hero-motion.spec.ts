import { expect, test } from '@playwright/test';
import { COMBAT_STEP, Game } from '../src/game/engine';
import { newSave } from '../src/game/state';
import { HeroMotion } from '../src/ui/hero-motion';
import { heroArtUrl } from '../src/ui/hero-art';

// Native grid. The last number in a check area is the green channel of its
// lightest allowed swatch: skin, beard and bone have different ceilings.
const portraits = {
  human: { count:83, eyes:[32,40,27,2,5], areas:[[18,27,7,10,177],[25,27,18,12,177],[10,72,10,8,177],[46,66,7,5,177]] },
  elf: { count:44, eyes:[33,42,32,2,5], areas:[[30,32,14,12,177],[21,77,7,7,177]] },
  dwarf: { count:43, eyes:[33,41,19,2,5], areas:[[32,19,13,6,172],[25,25,30,22,209],[4,66,12,8,172]] },
  giant: { count:138, eyes:[45,54,28,3,5], areas:[[41,21,17,20,177],[16,89,18,14,177],[70,89,10,13,177]] },
  undead: { count:129, eyes:[33,43,21,4,6], areas:[[32,20,16,14,209],[23,66,13,19,209],[50,70,8,12,209]] },
};

test('each race keeps its palette and outline, paired eyes and clean face and hands', async ({ page }) => {
  await page.goto('/');
  await page.click('#t-play');
  await page.click('.intro');
  for (const [race, {count, eyes, areas}] of Object.entries(portraits)) {
    await page.click(`[data-a="cRace"][data-k="${race}"]`);
    const figure = page.locator('.fig [data-portrait]');
    await expect(figure).toHaveAttribute('src', /^data:image\/png/);
    const result = await figure.evaluate(async (el: HTMLImageElement, {url, eyes, areas}) => {
      const src = new Image();
      src.src = url;
      await Promise.all([el.decode(), src.decode()]);
      const cv = document.createElement('canvas');
      cv.width = src.naturalWidth;
      cv.height = src.naturalHeight;
      const ctx = cv.getContext('2d')!;
      const pixels = (im: HTMLImageElement) => {
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.drawImage(im, 0, 0);
        return new Uint32Array(ctx.getImageData(0, 0, cv.width, cv.height).data.buffer);
      };
      const before = pixels(src), after = pixels(el);
      const silhouette: number[][] = [];
      let changes = 0;
      before.forEach((color, i) => {
        if (!!color !== !!after[i]) silhouette.push([i % cv.width, Math.floor(i / cv.width)]);
        else if (color !== after[i]) changes++;
      });
      const colors = (a: Uint32Array) => [...new Set(a)].sort().join();
      const [left, right, top, width, height] = eyes;
      const eye = (x: number) => ctx.getImageData(x, top, width, height).data;
      const a = eye(left), b = eye(right);
      const center = Math.floor(width/2);
      const paired = a.every((v,i) => v === b[i]) &&
        Array.from({length:height}, (_,y) => a[4*(y*width + center)+1]).every(g => g < 110);
      const glints: number[][] = [];
      for (const [x,y,w,h,maxGreen] of areas) {
        const pixels = ctx.getImageData(x,y,w,h).data;
        for (let i = 0; i < w*h; i++) {
          if (pixels[4*i+1] > maxGreen) glints.push([x + i%w, y + Math.floor(i/w)]);
        }
      }
      return { changes, silhouette, sameColors: colors(before) === colors(after), paired, glints };
    }, {url:heroArtUrl(race), eyes, areas});
    expect(result, race).toEqual({
      changes: count, sameColors: true, paired: true, glints: [],
      silhouette: race === 'dwarf' ? [[50,12],[51,12],[52,12],[53,12],[53,13]] : [],
    });
  }
});

test('counter guards first, a critical hit recoils, and neither leaks to the next encounter', () => {
  const motion = new HeroMotion();
  motion.event({ t:'hit', from:'mon', dmg:0, blocked:true });
  motion.event({ t:'hit', from:'hero', dmg:3, skill:'counter' });
  motion.update(.05);
  expect(motion.pose(1, 1)).toBe('guard');
  motion.update(.05);
  expect(motion.pose(1, 1)).toBe('strike');
  motion.event({ t:'hit', from:'hero', dmg:5, crit:true });
  motion.update(.05);
  expect(motion.recoil).toBeGreaterThan(0);
  motion.event({ t:'spawn' });
  expect(motion.recoil).toBe(0);
  expect(motion.pose(1, 1)).toBeUndefined();
});

test('hero wind-up follows attack speed and stops between encounters and while down', () => {
  const g = new Game(newSave('A', 'human', 13));
  g.mon.interval = 10;
  g.mon.hp = 0.01;
  g.d.interval = 1;
  g.tick(.85);
  expect(g.heroAttackIn).toBeCloseTo(.15);
  g.d.interval = .9;
  expect(g.heroAttackIn).toBeCloseTo(COMBAT_STEP);
  g.tick(COMBAT_STEP);
  expect(g.mon.hp).toBeLessThanOrEqual(0);
  expect(g.heroAttackIn).toBe(Infinity);
  g.tick(.7);
  expect(g.heroAttackIn).toBeCloseTo(g.d.interval);
  g.s.activePet = null;
  g.hp = .01;
  g.tick(g.monsterAttackIn + .001);
  expect(g.downFor).toBeGreaterThan(0);
  expect(g.heroAttackIn).toBe(Infinity);
});

for (const reduced of [false, true]) {
  test('human melee poses' + (reduced ? ' with reduced motion' : ''), async ({ page }) => {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.addInitScript(() => { Math.random = () => .01; }); // trigger learned defense and target an active pal
    await page.goto('/');
    await page.click('#t-play');
    await page.click('.intro');
    await page.click('[data-a="cRace"][data-k="human"]');
    const result = await page.evaluate(async () => {
      let frame: FrameRequestCallback;
      window.requestAnimationFrame = cb => { frame = cb; return 0; };
      const images: HTMLImageElement[] = [];
      window.Image = class extends window.Image {
        constructor() { super(); images.push(this); }
      };
      document.querySelector<HTMLButtonElement>('#c-go')!.click();
      const g: Game = (window as any).__game;
      const tick = g.tick.bind(g);
      g.tick = () => {};
      g.d.interval = 1; g.d.crit = 0;
      g.mon.interval = 4; g.mon.cp = 1; g.mon.hp = g.mon.maxHp = 10000;
      const hits: string[] = [];
      g.on(e => {
        if (e.t === 'hit') hits.push(e.target ?? (e.blocked ? 'guard' : e.crit ? 'crit' : e.from));
      });
      const c = document.querySelector<HTMLCanvasElement>('canvas.scene')!.getContext('2d')!;
      let now = performance.now();
      // Sample three beats apart at 90 BPM, below damage text and to the right of the pal.
      const pose = async (trigger?: () => void) => {
        for (let i = 0; i < 39; i++) frame(now += 50);
        trigger?.();
        frame(now += 50);
        await Promise.all(images.map(img => img.decode()));
        frame(now);
        return c.getImageData(112, 114, 112, 60).data;
      };
      const changed = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
        let count = 0;
        for (let i = 0; i < a.length; i += 4) {
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i+1] - b[i+1]) + Math.abs(a[i+2] - b[i+2]) > 12) count++;
        }
        return count;
      };
      const idle = await pose();
      const ready = await pose(() => tick(.9));
      const swing = await pose(() => tick(.1));
      const rested = await pose();
      const incoming = () => tick(g.monsterAttackIn + .001);
      g.d.interval = 100;
      const hurt = await pose(incoming);
      g.s.skills.defense = 1;
      const guard = await pose(incoming);
      g.befriend('owl', 'blue');
      g.d.interval = 100; g.mon.interval = 1;
      const pal = await pose(incoming);
      return {
        hits, recovery: changed(idle, rested), untouched: changed(idle, pal),
        windUp: changed(idle, ready), hit: changed(idle, swing), release: changed(ready, swing),
        hurt: changed(idle, hurt), block: changed(idle, guard), distinct: changed(hurt, guard),
      };
    });
    const { hits, recovery, untouched, ...actions } = result;
    expect(hits).toEqual(['hero', 'mon', 'guard', 'pet']);
    expect({ recovery, untouched }).toEqual({ recovery: 0, untouched: 0 });
    for (const [name, pixels] of Object.entries(actions)) {
      if (reduced) expect(pixels, name).toBe(0);
      else expect(pixels, name).toBeGreaterThan(30);
    }
  });
}
