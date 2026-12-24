import { test, expect } from '@playwright/test';
import { goArea, rebirth } from '../src/game/actions';
import { REBIRTH_HISTORY_LIMIT, recordEvent } from '../src/game/chronicle';
import { Game } from '../src/game/engine';
import { newSave, REBIRTH_AGE, SAVE_KEY } from '../src/game/state';

test('firsts keep their original place and age through repeated visits and rebirths', () => {
  const s = newSave('A', 'human', 15);
  const g = new Game(s);
  goArea(g, 'forest');
  expect(recordEvent(s, 'victory', 'direbear')).toBe(true);
  goArea(g, 'labyrinth');
  expect(recordEvent(s, 'victory', 'direbear')).toBe(false);
  goArea(g, 'forest');
  expect(s.chronicle.filter(e => e.kind === 'arrival' && e.key === 'forest')).toHaveLength(1);
  s.age = REBIRTH_AGE;
  expect(rebirth(g, 'elf', 12)).toBe(true);
  expect(s.chronicle).toContainEqual({ kind: 'victory', key: 'direbear', area: 'forest', age: 15, life: 0 });
  expect(s.chronicle).toContainEqual({ kind: 'rebirth', key: 'elf', area: 'meadow', age: 12, life: 1 });
  for (let i = 2; i <= 40; i++) {
    s.counters.rebirths = i;
    expect(recordEvent(s, 'rebirth', 'elf')).toBe(true);
    expect(recordEvent(s, 'rebirth', 'elf')).toBe(false);
    expect(recordEvent(s, 'victory', 'direbear')).toBe(false);
  }
  const lives = s.chronicle.filter(e => e.kind === 'rebirth');
  expect(lives).toHaveLength(REBIRTH_HISTORY_LIMIT);
  expect(lives[0].life).toBe(41 - REBIRTH_HISTORY_LIMIT);
  expect(s.chronicle.filter(e => e.kind === 'victory')).toHaveLength(1);
});

test('journal links firsts, keeps mist identities hidden, and distinguishes local bosses across lives', async ({ page }, info) => {
  const s = newSave('A', 'human', 15);
  s.visited = ['meadow', 'forest', 'labyrinth', 'ruins', 'nest'];
  s.fieldbook = { griffon: {fights: 3, dyes: ['blue']}, direbear: {fights: 4, dyes: []} };
  s.area = 'forest';
  recordEvent(s, 'arrival', 'forest');
  recordEvent(s, 'victory', 'direbear');
  s.area = 'ruins';
  recordEvent(s, 'arrival', 'ruins');
  recordEvent(s, 'victory', 'griffon');
  recordEvent(s, 'companion', 'griffon');
  s.area = 'meadow';
  s.counters.rebirths = 1;
  s.race = 'elf';
  s.age = 12;
  recordEvent(s, 'rebirth', 'elf');
  await page.addInitScript(({ key, save }) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem('yore.lang', 'zh');
    localStorage.setItem(key, JSON.stringify(save));
  }, { key: SAVE_KEY, save: s });
  await page.goto('/');
  await page.evaluate(() => { (window as any).__game.tick = () => {}; });
  await page.click('.side [data-k="journal"]');
  const book = page.locator('#view');
  const mode = (k: string) => book.locator(`[data-a="journalMode"][data-k="${k}"]`);
  const fits = () => book.evaluate(el => el.scrollWidth <= el.clientWidth + 1);
  await expect(mode('book')).toHaveAttribute('aria-pressed', 'true');
  await mode('history').click();
  await expect(book.locator('.journal-life')).toHaveText(['第 2 世', '第 1 世']);
  await expect(book).toContainText('初次擊敗 ？？？');
  await expect(book).not.toContainText('兇熊');
  await expect(book.locator('[data-k="direbear"]')).toHaveCount(0);
  expect(await fits()).toBe(true);
  if (process.env.JOURNAL_SHOTS) await page.locator('.side').screenshot({ path: process.env.JOURNAL_SHOTS + '/history-' + info.project.name + '.png' });
  await book.locator('.memory').filter({hasText: '獅鷲 加入同行'}).click();
  await expect(book.locator('.regions span')).toHaveText('天空遺跡');
  await expect(book.locator('.creature-clue')).toContainText('頭目');
  await expect(book.locator('.creature-clue')).toContainText('友善');
  await expect(book.locator('.specimen .mark-boss, .specimen .mark-pal')).toHaveCount(2);
  if (process.env.JOURNAL_SHOTS) await page.locator('.side').screenshot({ path: process.env.JOURNAL_SHOTS + '/griffon-' + info.project.name + '.png' });
  await book.locator('[data-k="nest"]').click();
  await book.locator('[data-k="griffon"]').click();
  await expect(book.locator('.creature-clue')).not.toContainText('頭目');
  await expect(book.locator('.creature-clue')).toContainText('友善');
  await expect(book.locator('.specimen .mark-boss')).toHaveCount(0);
  await mode('history').click();
  await book.locator('[data-k="forest"]').click();
  await expect(book.locator('.regions span')).toHaveText('低語森林');
  await book.locator('[data-k="direbear"]').click();
  await expect(book.locator('.creature-clue')).toHaveCount(0);
  await mode('notes').click();
  await expect(book).toContainText('未合的傷口');
  await expect(book).toContainText('兩行足跡');
  await expect(book).toContainText('自己的筆跡');
  expect(await fits()).toBe(true);
  if (process.env.JOURNAL_SHOTS) await page.locator('.side').screenshot({ path: process.env.JOURNAL_SHOTS + '/notes-' + info.project.name + '.png' });
  await page.evaluate(() => { localStorage.setItem('yore.lang', 'en'); });
  await page.reload();
  await page.click('.side [data-k="journal"]');
  await mode('history').click();
  await expect(book).toContainText('Griffon joined me');
  await expect(book).toContainText('First victory over ???');
  await expect(book).not.toContainText('Dire Bear');
  expect(await fits()).toBe(true);
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.tick = () => {};
    g.s.fieldbook.direbear.dyes.push('blue');
  });
  await expect(book.locator('.memory[data-k="direbear"]')).toContainText('First victory over Dire Bear');
  await mode('notes').click();
  await expect(book).toContainText('My own handwriting');
  expect(await fits()).toBe(true);

  // A live discovery can be read straight from the combat log.
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.s.area = 'mine';
    g.s.visited.push('mine');
    g.remember('arrival', 'mine');
    g.remember('victory', 'golem');
  });
  await page.click('[data-a="btab"][data-k="log"]');
  await page.locator('#log [data-k="history"]').first().click();
  await expect(mode('history')).toHaveAttribute('aria-pressed', 'true');
  await expect(book.locator('.memory.just-opened')).toContainText('First arrival');
});
