import { expect, test } from '@playwright/test';

type Point = { x: number; y: number };
type Cat = {
  sprite: Phaser.GameObjects.Image; mode: string; spot: string | null;
  tx: number; ty: number; timer: number; speed: number;
};
type Cafe = Phaser.Scene & {
  roamers: Cat[]; seats: Phaser.GameObjects.Image[];
  counters: (Point & { w: number; h: number })[];
  counterSeat(i: number): Point; petCat(r: Cat): void;
  floorRect(): { x1: number }; randomFloorPoint(): Point; roamerScale(): number;
  setTarget(r: Cat, target: Point, mode: string): void; sendToEat(r: Cat): void;
  updateRoamers(dt: number, time: number): void;
  social: { a: Cat; b: Cat; started: boolean } | null;
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('meowcaron.save.v1', JSON.stringify({
    version: 1, gens: { kitten: 2 }, totalEarned: 82, allTimeEarned: 82, lastTick: Date.now(),
    tutorial: ['pat', 'earn', 'hire', 'pet', 'customer', 'wake'], sound: false,
  })));
  await page.goto('/');
  await page.waitForFunction(() => (window.__mc?.debug?.scene() as Cafe)?.roamers.length === 2);
});

test('neither cushion covers its cat as it jumps and lands', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const scene = window.__mc!.debug!.scene() as Cafe;
    const seats = scene.roamers.map((cat, i) => {
      const p = scene.counterSeat(i);
      cat.mode = 'rest'; cat.spot = 'counter' + (i + 1); cat.timer = 10;
      cat.sprite.setPosition(p.x, p.y);
      scene.petCat(cat);
      return { cat, p, cushion: scene.seats[i], jumped: false, inFront: true };
    });
    const sample = () => {
      for (const seat of seats) {
        const { sprite } = seat.cat;
        if (sprite.y < seat.cushion.depth) seat.jumped = true;
        if (sprite.depth !== seat.p.y || sprite.depth <= seat.cushion.depth) seat.inFront = false;
      }
    };
    scene.events.on('postupdate', sample);
    await new Promise<void>(resolve => scene.time.delayedCall(550, resolve));
    scene.events.off('postupdate', sample);
    return seats.map(({ cat, p, jumped, inFront }) => jumped && inFront && cat.sprite.y === p.y);
  });
  expect(result).toEqual([true, true]);
});

test('walks, turns and snack targets keep the whole frame clear after resizing', async ({ page }, info) => {
  const check = () => page.evaluate(() => {
    const scene = window.__mc!.debug!.scene() as Cafe;
    const r = scene.roamers[0], sp = r.sprite, belt = scene.counters[1];
    const s = scene.roamerScale(), y = belt.y + belt.h / 2;
    const limit = belt.x - sp.width * s / 2 - 2 * s;
    sp.setPosition(limit - 8 * s, y);
    r.speed = 40 * s;
    scene.setTarget(r, { x: belt.x + belt.w / 2, y }, 'idle');
    scene.updateRoamers(.1, scene.time.now);
    const walking = sp.flipX && r.mode === 'walk' && sp.x <= limit;
    scene.updateRoamers(.15, scene.time.now);
    const clear = r.mode === 'idle' && sp.x <= limit && scene.floorRect().x1 <= limit;
    scene.setTarget(r, { x: limit - 4 * s, y }, 'work');
    const turned = !sp.flipX;
    scene.sendToEat(r);
    r.speed = 10000;
    scene.updateRoamers(.1, scene.time.now);
    const eating = r.mode === 'eat' && sp.flipX && sp.x <= limit && sp.x >= limit - 1;
    return { walking, clear, turned, eating };
  });
  const pass = { walking: true, clear: true, turned: true, eating: true };
  expect(await check()).toEqual(pass);
  const width = await page.evaluate(() => (window.__mc!.debug!.scene() as Cafe).scale.width);
  await page.setViewportSize(info.project.name === 'mobile' ? { width: 320, height: 820 } : { width: 940, height: 750 });
  await page.waitForFunction(oldWidth => {
    const scene = window.__mc!.debug!.scene() as Cafe;
    return scene.scale.width !== oldWidth && scene.roamers.length === 2;
  }, width);
  expect(await check()).toEqual(pass);
});

for (const kind of ['cuddle', 'fight']) {
  test(kind + ' near the right run leaves room for both cats', async ({ page }) => {
    const result = await page.evaluate(async kind => {
      const debug = window.__mc!.debug!, scene = debug.scene() as Cafe;
      const belt = scene.counters[1], s = scene.roamerScale();
      const randomPoint = scene.randomFloorPoint;
      scene.randomFloorPoint = () => ({ x: scene.floorRect().x1, y: belt.y + belt.h / 2 });
      for (const cat of scene.roamers) { cat.mode = 'idle'; cat.speed = 10000; }
      try { debug.social(kind); } finally { scene.randomFloorPoint = randomPoint; }
      const pair = scene.social!;
      let clear = true;
      const sample = () => {
        if (pair.b.sprite.getBounds().right >= belt.x) clear = false;
      };
      scene.events.on('postupdate', sample);
      await new Promise<void>(resolve => scene.time.delayedCall(800, resolve));
      scene.events.off('postupdate', sample);
      return { clear, gap: (pair.b.tx - pair.a.tx) / s, started: pair.started };
    }, kind);
    expect(result).toEqual({ clear: true, gap: 18, started: true });
  });
}
