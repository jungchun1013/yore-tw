import { expect, test } from '@playwright/test';

type Helper = { spot: string | null; alertUntil: number; gen: string; sprite: Phaser.GameObjects.Image; mode: string; timer: number; napAcc: number };
type Sweet = { color: string; sprite: Phaser.GameObjects.Image; seg: number; t: number };
type Bakery = Phaser.Scene & {
  roamers: Helper[]; beltMacarons: Sweet[]; shelfLayer: Phaser.GameObjects.Container;
  counterSeat(i: number): { x: number; y: number }; wrapSpot(): { x: number; y: number };
  updateBelt(dt: number): void; petCat(cat: Helper): void; roamerScale(): number;
  eatOnce(cat: Helper, bite: number): void;
  floorRect(): { x1: number };
  crumbs: { sprite: Phaser.GameObjects.Image; floor: number }[];
  scatterCrumbs(sp: Phaser.GameObjects.Image, flavour: string, bite: number): void;
  updateCrumbs(dt: number): void;
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('meowcaron.save.v1', JSON.stringify({
    version: 1, gens: { kitten: 3 }, totalEarned: 82, allTimeEarned: 82, lastTick: Date.now(),
    tutorial: ['pat', 'earn', 'hire', 'pet', 'customer', 'wake'], sound: false,
  })));
  await page.goto('/');
  await page.waitForFunction(() => (window.__mc?.debug?.scene() as Bakery)?.roamers.length === 3);
});

test('all flavours leave the oven at counter scale and keep it on the tray', async ({ page }) => {
  const sizes = await page.evaluate(() => {
    const scene = window.__mc!.debug!.scene() as Bakery;
    const ref = scene.shelfLayer.list[0] as Phaser.GameObjects.Image;
    const tray = scene.shelfLayer.list.find(o => (o as Phaser.GameObjects.Image).texture.key.startsWith('gift_t0')) as Phaser.GameObjects.Image;
    const keys = ['pink','mint','lemon','sky','lavender','peach','rose','pistachio'];
    const items = keys.map(color => ({ sprite: scene.add.image(0,0,'ball_' + color), color, seg: 0, t: 1 }));
    scene.beltMacarons.push(...items);
    scene.updateBelt(0.001);
    const matches = items.every(({sprite,color}) => sprite.texture.key === 'mac_shelf_' + color &&
      sprite.displayWidth === ref.displayWidth && sprite.displayHeight === ref.displayHeight);
    items.forEach(m => { m.seg = 2; m.t = 0.99; });
    scene.updateBelt(0.001);
    return { matches, width: ref.displayWidth, tray: items.every(({sprite}) =>
      sprite.texture.key.startsWith('gift_t0') && sprite.displayWidth === tray.displayWidth && sprite.scaleX === ref.scaleX) };
  });
  expect(sizes.width).toBeGreaterThan(0);
  expect(sizes.matches).toBe(true);
  expect(sizes.tray).toBe(true);
});

test('both counter seats and the wrapper stay on duty and show a happy note when tapped', async ({ page }) => {
  const reactions = await page.evaluate(() => {
    const scene = window.__mc!.debug!.scene() as Bakery;
    const notes = () => scene.children.list.filter(obj => (obj as Phaser.GameObjects.Image).texture?.key === 'emote_note').length;
    return scene.roamers.map((cat, i) => {
      const p = i < 2 ? scene.counterSeat(i) : scene.wrapSpot();
      cat.sprite.setPosition(p.x, p.y);
      cat.mode = i < 2 ? 'rest' : 'work';
      cat.spot = i < 2 ? 'counter' + (i + 1) : null;
      cat.timer = 5;
      const {mode, spot, alertUntil} = cat;
      const before = notes();
      scene.petCat(cat);
      return cat.sprite.texture.key.endsWith('_happy') && notes() === before + 1 &&
        cat.mode === mode && cat.spot === spot && cat.alertUntil === alertUntil;
    });
  });
  expect(reactions).toEqual([true, true, true]);
  await page.waitForFunction(() => (window.__mc!.debug!.scene() as Bakery).roamers.every(c => c.sprite.texture.key.endsWith('_open')));
});

test('interrupting a break can lead to a pout, a double blink or a grin', async ({ page }) => {
  const faces = await page.evaluate(() => {
    const scene = window.__mc!.debug!.scene() as Bakery;
    const random = Math.random;
    try {
      return scene.roamers.map((cat, i) => {
        Math.random = () => [0.12, 0.47, 0.83][i];
        cat.mode = 'rest';
        scene.petCat(cat);
        return cat.sprite.texture.key;
      });
    } finally { Math.random = random; }
  });
  expect(faces).toEqual(['cat_kitten_sad','cat_kitten_open','cat_kitten_laugh']);
  await page.waitForFunction(() => (window.__mc!.debug!.scene() as Bakery).roamers.every(c => c.sprite.texture.key.endsWith('_open')));
});

test('three bites per stolen sweet, no extra bites after a tap', async ({ page }) => {
  for (const interrupt of [false, true]) {
    const bites = await page.evaluate(async stop => {
      const scene = window.__mc!.debug!.scene() as Bakery;
      const cat = scene.roamers[0], eat = scene.eatOnce;
      const calls: number[] = [];
      const s = scene.roamerScale();
      const sweet = { sprite: scene.add.image(0,0,'mac_shelf_pink'), color:'pink', seg:2, t:0.25 };
      scene.beltMacarons.push(sweet);
      scene.updateBelt(0);
      cat.sprite.setPosition(sweet.sprite.x - 8*s, sweet.sprite.y + 6*s);
      cat.mode = 'eat'; cat.timer = 5; cat.napAcc = 1;
      scene.eatOnce = (r,k = 0) => {
        eat.call(scene, r, k);
        if (r === cat) calls.push(k);
      };
      await new Promise<void>(resolve => scene.time.delayedCall(150, () => {
        if (stop) scene.petCat(cat);
        scene.time.delayedCall(620, () => resolve());
      }));
      scene.eatOnce = eat;
      return { calls, stolen: !scene.beltMacarons.includes(sweet), crumbs: scene.crumbs.length > 0 };
    }, interrupt);
    expect(bites).toEqual({calls:interrupt?[0]:[0,1,2],stolen:true,crumbs:true});
  }
});

test('the last bite sends the most chips past both cheeks, then they bounce and fade', async ({ page }) => {
  const result = await page.evaluate(() => {
    const scene = window.__mc!.debug!.scene() as Bakery;
    const s = scene.roamerScale(), sp = scene.roamers[0].sprite;
    sp.setPosition(scene.floorRect().x1, scene.scale.height * 0.55).setScale(s).setFlipX(true);
    const mouthX = sp.x + 2.5 * s, mouthY = sp.y - 8.5 * s;
    const bursts = [0, 1, 2].map(bite => {
      const before = scene.crumbs.length;
      scene.scatterCrumbs(sp, 'rose', bite);
      return scene.crumbs.length - before;
    });
    const chips = scene.crumbs.map(c => c.sprite);
    const start = chips.every(p => p.texture.key === 'mac_shelf_rose' && p.depth > sp.depth &&
      Math.abs(p.x - mouthX) <= s && p.y === mouthY);
    const parts = [...new Set(chips.map(p => p.frame.name))].sort();
    let left = false, right = false, arced = false, bounced = false, close = true;
    // Simulate at a fixed step so the test also sees short bounces on slow devices.
    for (let frame = 0; frame < 72; frame++) {
      scene.updateCrumbs(1 / 60);
      for (const { sprite: p, floor } of scene.crumbs) {
        // Use the 24 px cat's own grid, including the bounce and resting positions.
        close &&= Math.abs(p.x - mouthX) <= 15 * s && p.y >= mouthY - 1.5 * s && p.y <= sp.y + 4 * s;
        if (p.depth > sp.depth) {
          left ||= p.x < mouthX - 8 * s;
          right ||= p.x > mouthX + 8 * s;
          arced ||= p.y < mouthY - 0.5 * s;
        } else if (p.y < floor) bounced = true;
      }
    }
    const settled = scene.crumbs.length > 0 && scene.crumbs.every(c =>
      c.sprite.depth < sp.depth && c.sprite.y === c.floor && c.floor >= sp.y);
    for (let i = 0; i < 60; i++) scene.updateCrumbs(0.1);
    return { bursts, start, parts, left, right, arced, close, bounced, settled,
      cleaned: !scene.crumbs.length && chips.every(p => !p.active) };
  });
  expect(result).toEqual({
    bursts: [8, 10, 16], start: true, parts: ['cream', 'shard', 'shell', 'speck'],
    left: true, right: true, arced: true, close: true, bounced: true, settled: true, cleaned: true,
  });
});
