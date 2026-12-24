import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { newSave, SAVE_KEY, YEAR_SEC } from '../src/game/state';
import { parseBackup, stringifyBackup } from '../src/game/saveTransfer';

async function create(page: Page) {
  await page.goto('/');
  await page.click('#t-play');
  await page.click('.intro');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('#c-go')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.age-plan')).toContainText('140');
  for (const age of [14, 15, 16, 17]) await page.click(`[data-a=cAge][data-k="${age}"]`);
  await expect(page.locator('.age-plan')).toContainText('60');
  await page.fill('#c-name', '暮星');
  await page.click('#c-go');
}

async function readFile(page: Page, selector: string, text: string) {
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), page.click(selector)]);
  await picker.setFiles({ name: '奈落.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('dialog.backup-dialog')).toBeVisible();
}

async function exportFile(page: Page, selector: string) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  return readFileSync((await download.path())!, 'utf8');
}

test('exploration notes guide the first trip without a persistent tutorial on the game screen', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('yore.lang', 'zh'));
  await create(page);
  const openNotes = async () => {
    await page.click('.nav [data-k=journal]');
    await page.click('[data-a=journalMode][data-k=notes]');
  };
  const next = (k: string) => page.locator(`#view .journal-note [data-k="${k}"]`);
  await expect(page.locator('#journey, [data-a=foldJourney]')).toHaveCount(0);
  await expect(page.locator('.game')).not.toContainText('第一世');
  await openNotes();
  await expect(page.locator('#view')).toContainText('再過約 60 分鐘');
  await expect(next('skills')).toBeVisible();
  await page.reload();
  await openNotes();
  await next('skills').click();
  await expect(page.locator('#journey')).toHaveCount(0);
  await page.click('[data-a=learn][data-k=smash]');
  await openNotes();
  await expect(page.locator('#journey')).toContainText('低語森林');
  await next('bag').click();
  await expect(page.locator('.v-bag')).toBeVisible();
  await openNotes();
  await next('map').click();
  await expect(page.locator('#journey')).toHaveCount(0);
  await page.click('.node[data-k=forest]');
  await openNotes();
  await next('meadow').click();
  expect(await page.evaluate(() => (window as any).__game.s.area)).toBe('meadow');
  await page.click('.nav [data-k=bag]');
  // Only advance the simulation clock. The game still awards every birthday and encounter.
  await page.evaluate(seconds => (window as any).__game.fastForward(seconds), 3 * YEAR_SEC);
  await expect(page.locator('#rebirth-keep')).toBeVisible();
  await expect(page.locator('.side')).not.toContainText('轉生會保留');
  await page.click('.rebirth-button');
  await page.click('#rb-go');
  await expect(page.locator('#view .memory').first()).toContainText('轉生');
  await expect(page.locator('.journal-life')).toHaveText(['第 2 世', '第 1 世']);
  await expect(page.locator('#rebirth-keep')).toHaveCount(0);
  await page.click('[data-a=journalMode][data-k=notes]');
  await expect(page.locator('#journey')).toHaveCount(0);
  const saved = await page.evaluate(k => localStorage.getItem(k), SAVE_KEY);
  expect(parseBackup(saved!)?.counters.rebirths).toBe(1);
  await page.reload();
  await expect(page.locator('#sheet')).toBeVisible();
  await expect(page.locator('#journey')).toBeHidden();
  const s = await page.evaluate(() => (window as any).__game.s);
  expect(s.skills.smash).toBe(1);
  expect(s.visited).toContain('forest');
  expect(s.counters.rebirths).toBe(1);
});

test('a downloaded save can be previewed, cancelled or loaded without pagehide overwriting it', async ({ page }, info) => {
  if (info.project.name === 'desktop') await page.setViewportSize({ width: 1024, height: 740 });
  await create(page);
  const settings = page.locator('.nav [data-k=settings]');
  await settings.scrollIntoViewIfNeeded();
  await expect(settings).toBeInViewport({ ratio: 0.99 });
  await settings.click();
  const raw = await exportFile(page, '[data-a=exportSave]');
  expect(parseBackup(raw)?.name).toBe('暮星');
  await readFile(page, '[data-a=importSave]', raw.slice(0, -1));
  await expect(page.locator('#backup-confirm')).toHaveCount(0);
  await page.click('.backup-dialog .ghost');
  const backup = JSON.parse(raw);
  backup.name = '<b>晚星{1}';
  backup.lastSeen -= 2 * YEAR_SEC * 1000;
  await readFile(page, '[data-a=importSave]', JSON.stringify(backup));
  await expect(page.locator('.backup-summary')).toContainText(backup.name);
  await page.click('.backup-dialog .ghost');
  expect(await page.evaluate(() => (window as any).__game.s.name)).toBe('暮星');
  await readFile(page, '[data-a=importSave]', JSON.stringify(backup));
  await page.click('#backup-confirm');
  await expect(page.locator('#sheet')).toContainText(backup.name);
  expect(await page.evaluate(() => (window as any).__game.s.age)).toBe(19);
  await page.reload();
  await expect(page.locator('#sheet')).toContainText(backup.name);
  expect(await page.evaluate(() => (window as any).__game.s.age)).toBe(19);
});

test('storage blocked at the title still permits manual restore and export', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError'); };
  });
  await page.goto('/');
  await readFile(page, '#t-restore', stringifyBackup(newSave('月\t光', 'elf', 11)));
  await page.click('#backup-confirm');
  await expect(page.locator('#storage-warning')).toBeVisible();
  const raw = await exportFile(page, '#storage-warning button');
  expect(parseBackup(raw)?.name).toBe('月 光');
  await page.click('.nav [data-k=settings]');
  await readFile(page, '[data-a=importSave]', stringifyBackup(newSave('新', 'human', 14)));
  await page.click('#backup-confirm');
  await expect(page.locator('#backup-confirm')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__game.s.name)).toBe('月 光');
});
