import { test, expect } from '@playwright/test';

test('only a friendly monster can join you as a pal', async ({ page }) => {
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('yore.lang', 'zh'); });
  await page.goto('/'); await page.click('#t-play'); await page.click('.intro'); await page.click('#c-go');
  // No amount of rerolling the encounter replaces actually observing it.
  const locked = await page.evaluate(() => {
    const g = (window as any).__game;
    g.tick = () => {};
    g.s.fieldbook = { walkshroom: { fights: 2, dyes: ['sage'] } };
    for (let i = 0; i < 400; i++) {
      g.newMonster();
      if (g.mon.label) return false;
    }
    return true;
  });
  expect(locked).toBe(true);
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.s.fieldbook.walkshroom.fights++;
    g.s.palFilters.mode = 'all';
    for (let i = 0; i < 2000 && !g.mon.label; i++) g.newMonster();
  });
  await expect(page.locator('#m-label')).toHaveText('友善的');
  await expect(page.locator('#m-pal')).toBeVisible();
  await expect(page.locator('#m-boss')).toBeHidden();
  const first = await page.evaluate(() => {
    const g = (window as any).__game;
    // An overwhelming advantage and luck make the roll effectively certain.
    g.d.prim.luk = 4000; g.d.cp = 4 * g.mon.cp;
    const dye = g.mon.dye;
    g.damageMon(g.mon.hp, 'hero', false);
    return { dye, joined: g.s.pets[0]?.dye };
  });
  expect(first.joined).toBe(first.dye);
  const more = await page.evaluate(() => {
    const g = (window as any).__game;
    for (let i = 0; i < 2000 && g.s.pets.length < 2; i++) {
      g.newMonster();
      g.d.prim.luk = 4000; g.d.cp = 4 * g.mon.cp;
      g.tryBefriend();
    }
    return { pets: g.s.pets.map((p: any) => p.key), distinct: g.s.pets[0].uid !== g.s.pets[1]?.uid, active: g.s.activePet === g.s.pets[0].uid };
  });
  expect(more).toEqual({pets: ['owl','owl'], distinct: true, active: true});
  // the pals page lists them like the bag, with a count; the one along has no buttons, the other can be brought or parted with
  await page.click('.nav [data-k="pets"]');
  await expect(page.locator('#view .baghead')).toHaveText('已收留 2/20');
  await expect(page.locator('#view .item')).toHaveCount(2);
  await expect(page.locator('#view [data-a="pet"]')).toHaveCount(1);
  // parting asks once, and Back keeps the pal
  await page.click('#view [data-a="palPart"]');
  await expect(page.locator('#view [data-a="palPartYes"]')).toHaveCount(1);
  await page.click('#view [data-a="disarm"]');
  await expect(page.locator('#view .item')).toHaveCount(2);
  await page.click('#view [data-a="palPart"]'); await page.click('#view [data-a="palPartYes"]');
  await expect(page.locator('#view .item')).toHaveCount(1);
  await expect(page.locator('#view .baghead')).toHaveText('已收留 1/20');
  expect(await page.evaluate(() => { const g = (window as any).__game; return g.s.activePet === g.s.pets[0].uid; })).toBe(true);
  // with no room left, nothing spawns friendly and nothing joins
  const full = await page.evaluate(() => { const g = (window as any).__game;
    while (g.s.pets.length < 20) g.befriend('owl');
    let n = 0; for (let i = 0; i < 300; i++) { g.newMonster(); if (g.mon.label) n++; }
    g.befriend('owl'); return { n, len: g.s.pets.length }; });
  expect(full).toEqual({ n: 0, len: 20 });
});

test('an older save keeps its pals: each gets its own uid and the one along stays along', async ({ page }) => {
  // the second load starts from a v6 save (pals without uids, the active one named by its kind)
  await page.addInitScript(() => { const old = sessionStorage.getItem('v6');
    if (old) localStorage.setItem('soulsinabyss.save', old); else { localStorage.clear(); localStorage.setItem('yore.lang', 'zh'); } });
  await page.goto('/'); await page.click('#t-play'); await page.click('.intro'); await page.click('#c-go');
  await page.evaluate(() => { const g = (window as any).__game; g.befriend('owl'); g.befriend('bloom');
    const s = JSON.parse(JSON.stringify(g.s)); s.v = 6; s.pets.forEach((p: any) => delete p.uid); s.activePet = 'bloom';
    sessionStorage.setItem('v6', JSON.stringify(s)); });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!(window as any).__game)).toBe(true);
  const got = await page.evaluate(() => { const s = (window as any).__game.s;
    return { v: s.v, keys: s.pets.map((p: any) => p.key), uids: s.pets.map((p: any) => typeof p.uid), distinct: new Set(s.pets.map((p: any) => p.uid)).size,
      active: s.pets.find((p: any) => p.uid === s.activePet)?.key, fresh: s.nextUid > Math.max(...s.pets.map((p: any) => p.uid)) }; });
  expect(got).toEqual({ v: 10, keys: ['owl', 'bloom'], uids: ['number', 'number'], distinct: 2, active: 'bloom', fresh: true });
});
