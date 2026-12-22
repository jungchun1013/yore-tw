import { expect, test, type Page } from '@playwright/test';

type Sprite = Phaser.GameObjects.Image;
type Cafe = {
  roamers: { mode: string; spot: string | null; sprite: Sprite; speed: number }[];
  lounge: { key: string; img: Sprite }[];
  props: Sprite[];
  display: { x: number; y: number; w: number };
  shelfLayer: Phaser.GameObjects.Container;
  children: Phaser.GameObjects.DisplayList;
};

async function openShop(page: Page, kitten: number, minutesAway = 0) {
  await page.addInitScript(({ kitten, minutesAway }) => {
    const beds = ['cushion', 'basket', 'cathouse', 'bed'];
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, macarons: 1e8, totalEarned: 1e8, allTimeEarned: 1e8,
      gens: { kitten }, lastTick: Date.now() - minutesAway * 60_000,
      furnitureOwned: beds, furnitureSlots: beds,
      tutorial: ['pat', 'hire', 'wake', 'pet', 'customer'],
    }));
  }, { kitten, minutesAway });
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.debug?.roamer());
}

test('returning after 30 minutes leaves a working shift and a few cats to wake', async ({ page }) => {
  await openShop(page, 12, 30);
  await page.locator('#btn-offline-claim').click();
  await page.waitForFunction(() => window.__mc!.ctrl.state.slack.nap > 0, null, { timeout: 2500 });
  const shift = await page.evaluate(() => {
    const { roamers, lounge, props } = window.__mc!.debug!.scene() as Cafe;
    const sleepers = roamers.filter(r => r.mode === 'nap');
    const settled = sleepers.every(({ spot, sprite }) => {
      const target = spot === 'oven' ? props[2] : lounge.find(item => item.key === spot)?.img;
      return target && Math.hypot(sprite.x - target.x, sprite.y - target.y) <=
        sprite.displayWidth * (spot === 'oven' ? 1.6 : 0.75);
    });
    return { total: roamers.length, spots: sleepers.map(r => r.spot), settled };
  });
  expect(shift.total).toBeGreaterThanOrEqual(10);
  expect(shift.spots.length).toBeGreaterThan(0);
  expect(shift.spots.length).toBeLessThanOrEqual(3);
  expect(new Set(shift.spots).size).toBe(shift.spots.length);
  expect(shift.settled).toBe(true);
  await page.waitForFunction(() => {
    const { roamers } = window.__mc!.debug!.scene() as Cafe;
    return roamers.every(r => r.sprite.visible && r.sprite.alpha > 0.9) &&
      roamers.some(r => r.mode === 'walk' || r.mode === 'work');
  }, null, { timeout: 5000 });
  const sideways = await page.evaluate(() => (window.__mc!.debug!.scene() as Cafe).roamers
    .filter(r => Math.abs(r.sprite.angle) >= 45).length);
  expect(sideways).toBeLessThanOrEqual(3);
  const napper = await page.evaluate(() => window.__mc!.debug!.napper()!);
  await page.locator('#game canvas').click({ position: { x: napper.x, y: napper.y } });
  await expect.poll(() => page.evaluate(() => window.__mc!.ctrl.state.slack.nap)).toBeLessThan(shift.spots.length);
});

test('a sleeping crew still delivers the new package before it appears beside the old one', async ({ page }) => {
  await openShop(page, 1);
  await page.evaluate(() => {
    const debug = window.__mc!.debug!;
    (debug.scene() as Cafe).roamers[0].speed = 300; // Shorten the walks, keeping the actual hand-off animation.
    if (!debug.social('nap')) throw new Error('Could not send the kitten to bed');
  });
  await page.waitForFunction(() => window.__mc!.ctrl.state.slack.nap === 1, null, { timeout: 6000 });
  const delivery = await page.evaluate(async () => {
    const { ctrl, debug } = window.__mc!;
    const { display, shelfLayer, children } = debug!.scene() as Cafe;
    if (!ctrl.buyUpgrade('equip_box_t1')) throw new Error('Packaging upgrade unavailable');
    let flying: Sprite | undefined;
    for (const end = performance.now() + 18_000; performance.now() < end;) {
      const boxes = (shelfLayer.list as Sprite[]).filter(item => item.texture.key.startsWith('gift_t'));
      const tiers = boxes.map(item => Number(item.texture.key[6]));
      if (tiers.length !== 1 || tiers[0] !== 0) {
        const landed = !!flying && !!boxes[1] && Math.hypot(flying.x - boxes[1].x, flying.y - boxes[1].y) < 1;
        return { tiers, landed };
      }
      // Only the hand-off passes above the display. Belt items travel farther right.
      flying ??= (children.list as Sprite[]).find(item => item.texture?.key?.startsWith('gift_t1_') &&
        item.x >= display.x && item.x <= display.x + display.w && item.y < display.y);
      await new Promise(requestAnimationFrame);
    }
    throw new Error('New package never reached the display');
  });
  expect(delivery).toEqual({ tiers: [0, 1], landed: true });
});
