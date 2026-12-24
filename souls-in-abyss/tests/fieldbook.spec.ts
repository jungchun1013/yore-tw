import { test, expect } from '@playwright/test';
import { MON, AREAS } from '../src/data/areas';
import { OBSERVATIONS } from '../src/data/observations';
import { newSave } from '../src/game/state';
import { recordSighting } from '../src/game/fieldbook';
import { Game } from '../src/game/engine';
import { mulberry32, setRandom } from '../src/core/rng';

test('every reachable species has a page in both languages', () => {
  const keys = [...new Set(AREAS.flatMap(a => a.mons.map(d => d.key)))].sort();
  expect(keys).toEqual(MON.map(d => d.key).sort());
  expect(Object.keys(OBSERVATIONS).sort()).toEqual(keys);
});

test('a sighting is immediate, a fight needs an outcome, and fog cannot erase discoveries', () => {
  setRandom(mulberry32(417));
  try {
    const g = new Game(newSave('A', 'human', 15));
    g.s.area = 'abyss';
    g.newMonster();
    const record = g.s.fieldbook[g.mon.def.key];
    expect(record).toEqual({ fights: 0, dyes: [] });
    g.d.cp = g.mon.cp;
    g.tick(.05);
    expect(record.dyes).toEqual([g.mon.dye]);
    g.d.cp = 1;
    g.hp = 1;
    g.mon.atk = 1000000;
    g.tick(g.mon.interval);
    expect(g.s.counters.deaths).toBe(1);
    expect(record.fights).toBe(1);
    expect(record.dyes).toEqual([g.mon.dye]);
    g.fastForward(30);
    expect(Object.values(g.s.fieldbook).reduce((sum, r) => sum + r.fights, 0)).toBe(g.s.counters.kills + g.s.counters.deaths);
  } finally { setRandom(Math.random); }
});

test('only completed battles add notes at 1, 3 and 10, even across repeated encounters', () => {
  const g = new Game(newSave('A', 'human', 15));
  const book = {};
  const unlocked = [];
  for (let i = 1; i <= 12; i++) {
    expect(recordSighting(book, g.mon, false, false).discovered).toBe(i === 1);
    if (recordSighting(book, g.mon, false, true).newNote) unlocked.push(i);
  }
  expect(unlocked).toEqual([1, 3, 10]);
});

test('journal in game: unknown places, silhouettes, noise, field notes, variants and persistence', async ({page}, info) => {
  await page.addInitScript(() => localStorage.setItem('yore.lang', 'zh'));
  await page.goto('/'); await page.click('#t-play'); await page.click('.intro'); await page.click('#c-go');
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.tick = () => {};
    g.s.fieldbook = { hornrabbit: { fights: 3, dyes: ['blue', 'rose'] }, walkshroom: { fights: 2, dyes: [] } };
  });
  const book = page.locator('#view');
  await page.click('.side [data-k="journal"]');
  await book.locator('[data-k="forest"]').click();
  await expect(book.locator('.regions span')).toHaveText('？？？');
  await expect(book.locator('.habitat, img, .silhouette')).toHaveCount(0);
  await book.locator('[data-k="meadow"]').click();
  await expect(book.locator('.habitat .silhouette')).toHaveCount(1);
  await expect(book.locator('.habitat .silhouette')).toHaveCSS('background-color', 'rgb(46, 46, 46)');
  await expect(book.locator('.portraits .silhouette').first()).toHaveCSS('background-color', 'rgb(46, 46, 46)');
  await expect(book.locator('.habitat .interference')).toHaveCount(0);
  if (process.env.JOURNAL_SHOTS && info.project.name === 'desktop')
    await page.locator('.side').screenshot({path:process.env.JOURNAL_SHOTS + '/journal-silhouette.png'});
  await book.locator('[data-k="walkshroom"]').click();
  await expect(book.locator('.habitat .interference')).toHaveCount(1);
  await expect(book.locator('.habitat .interference')).toHaveCSS('background-color', 'rgb(46, 46, 46)');
  const mask = await book.locator('.habitat .interference').evaluate(el => getComputedStyle(el).maskImage);
  expect(mask).toContain('/sprites/field/mon/owl/');
  expect(mask).not.toContain('/assets/sprites/');
  if (process.env.JOURNAL_SHOTS && info.project.name === 'desktop')
    await page.locator('.side').screenshot({path:process.env.JOURNAL_SHOTS + '/journal-mist.png'});
  await expect(book.locator('.specimen span')).toHaveText('？？？');
  await expect(book.locator('.habitat')).toHaveCSS('animation-name', 'none');
  await expect(book.locator('.observation')).toHaveCount(0);
  await book.locator('[data-k="hornrabbit"]').click();
  await expect(book.locator('.observation')).toHaveCount(3);
  await expect(book.locator('.unwritten')).toHaveCount(1);
  await book.locator('[data-k="rose"]').click();
  await expect(book.locator('.habitat img')).toHaveAttribute('src', /rose.png$/);
  await book.locator('img').evaluateAll(els => Promise.all(els.map(el => (el as HTMLImageElement).decode())));
  expect(await book.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  if (process.env.JOURNAL_SHOTS) await page.screenshot({path:process.env.JOURNAL_SHOTS + '/journal-' + info.project.name + '.png',fullPage:true});
  await page.reload();
  await expect.poll(() => page.evaluate(() => (window as any).__game?.s.fieldbook.hornrabbit.fights)).toBe(3);
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.tick = () => {};
    g.s.area = 'abyss'; g.s.visited.push('abyss'); g.newMonster();
  });
  await page.click('[data-a="btab"][data-k="log"]');
  await page.locator('#log [data-a="entry"][data-area="abyss"]').last().click();
  await expect(book.locator('.regions span')).toHaveText('深淵迴廊');
  await expect(book.locator('.habitat .interference')).toHaveCount(1);
});
