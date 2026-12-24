import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { RACES } from '../src/data/races';
import { CREATURE_DYES, creatureUrl } from '../src/data/creatures';
import { heroArtUrl } from '../src/ui/hero-art';
import { ART } from '../src/ui/sprites';

test('a single local file includes the full artwork, map and a resumable game offline', async ({ page }, info) => {
  // The browser can only see the exported file. The normal preview server
  // and its dist directory must not be needed to resolve any resources.
  const dir = info.outputPath('奈落魂迴 offline');
  execFileSync(process.execPath, [resolve(__dirname, '../scripts/build-offline.cjs'), dir]);
  const url = pathToFileURL(resolve(dir, 'Souls-in-Abyss.html')).href;
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const from = request.url();
    if (!from.startsWith('data:') && !from.startsWith('blob:') && from !== url) errors.push(from);
  });
  await page.context().setOffline(true);
  await page.goto(url);

  const assets = [
    ...Object.values(ART), './sprites/pal-shadow.png', './sprites/abyss-world-map.png',
    ...RACES.map(r => heroArtUrl(r.key)),
    ...Object.entries(CREATURE_DYES).flatMap(([art, dyes]) => dyes.map(dye => creatureUrl(art, dye))),
  ];
  await page.evaluate(async keys => {
    const images = (window as any).__ART_DATA;
    // Keep fewer than a screenful of requests in flight. Chromium drops
    // simultaneous blob loads when a single frame queues hundreds of them.
    for (let i = 0; i < keys.length; i += 16) {
      await Promise.all(keys.slice(i, i+16).map(async key => {
        if (!images[key]) throw new Error('Missing artwork: ' + key);
        const image = new Image();
        image.src = images[key];
        try { await image.decode(); } catch { throw new Error('Cannot decode ' + key); }
      }));
    }
    const fonts = await document.fonts.load('12px Cubic11', '奈落魂迴');
    if (!fonts.length) throw new Error('Missing pixel font');
  }, assets);
  await page.click('#t-play');
  await page.click('.intro');
  await page.click('[data-a="cRace"][data-k="human"]');
  await page.click('#c-go');
  await expect(page.locator('canvas.scene')).toBeVisible();
  await page.click('.nav [data-k="settings"]');
  await expect(page.locator('[data-a="report"]')).toHaveCount(0);
  await page.click('.nav [data-k="journal"]');
  await expect(page.locator('.habitat')).toHaveCSS('background-image', /blob:/);
  await page.click('.nav [data-k="map"]');
  const map = page.locator('.map-art');
  await expect(map).toHaveAttribute('src', /^blob:/);
  await expect(map).toHaveJSProperty('naturalWidth', 1024);
  await page.click('.node[data-k="forest"]');
  await page.waitForFunction(() => (window as any).__game.s.area === 'forest');
  await page.reload();
  await expect(page.locator('#sheet')).toBeVisible();
  expect(await page.evaluate(() => {
    const { race, area } = (window as any).__game.s;
    return { race, area };
  })).toEqual({ race: 'human', area: 'forest' });
  expect(errors).toEqual([]);
});
