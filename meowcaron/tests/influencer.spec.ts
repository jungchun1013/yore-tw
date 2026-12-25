import { expect, test, type Page } from '@playwright/test';

const lesson = '.coach[data-step="influencer"]';
const completed = ['pat', 'earn', 'hire', 'customer', 'wake', 'pet'];

async function openShop(page: Page, overrides: Record<string, unknown> = {}) {
  await page.addInitScript(save => {
    if (sessionStorage.getItem('mc-seeded')) return;
    sessionStorage.setItem('mc-seeded', '1');
    localStorage.setItem('meowcaron.lang', 'en');
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({ ...save, version: 1, lastTick: Date.now() }));
  }, {
    tutorial: completed, gens: { kitten: 1 }, macarons: 20_000_000,
    totalEarned: 20_000_000, allTimeEarned: 20_000_000, sound: false, ...overrides,
  });
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.hero);
}

async function checkPlacement(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const badge = document.querySelector('#gram-badge')!.getBoundingClientRect();
    const light = document.querySelector('.coach-light')!.getBoundingClientRect();
    const hint = document.querySelector('.coach-bubble')!.getBoundingClientRect();
    return Math.abs(light.left + 7 - badge.left) < 1 && Math.abs(light.top + 7 - badge.top) < 1 &&
      Math.abs(light.width - badge.width - 14) < 1 && Math.abs(light.height - badge.height - 14) < 1 &&
      hint.left >= 0 && hint.right <= innerWidth && hint.top >= 0 && hint.bottom <= innerHeight &&
      (hint.top >= light.bottom || hint.bottom <= light.top);
  })).toBe(true);
}

test('first hire unlocks a bilingual IG hint and tapping the follower count completes it', async ({ page }, info) => {
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 320, height: 568 });
  await openShop(page);
  const hire = page.locator('[data-buy="influencer"]');
  const coach = page.locator(lesson);
  const badge = page.locator('#gram-badge');
  // Revealing the row alone does not open the feed.
  await expect(hire).toBeEnabled();
  await expect(badge).toBeHidden();
  await expect(coach).toHaveCount(0);
  await hire.click();
  await expect(badge).toBeVisible();
  await expect(coach).toContainText('Tap the top-right camera to open Meowstagram.');
  await expect(coach.locator('button')).toHaveCount(0);
  await expect(coach).toContainText('1 min');
  await expect(coach).toContainText('4 h');
  await checkPlacement(page);
  await page.evaluate(() => window.__mc!.i18n.setLang('zh'));
  await expect(coach).toContainText('點右上角的相機看店家 IG');
  await expect(coach).toContainText('摸摸發光的網紅貓');
  await expect(coach).toContainText('粉絲越多');
  await expect(coach.locator('button')).toHaveCount(0);
  await checkPlacement(page);
  await badge.click();
  await expect(page.locator('.feed-head')).toContainText('meowcaron.official');
  await expect(coach).toHaveCount(0);
  await page.locator('#feed-close').click();
  await page.reload();
  await expect(badge).toBeVisible();
  await hire.click();
  expect(await page.evaluate(() => window.__mc!.ctrl.state.tutorial.filter(id => id === 'influencer'))).toHaveLength(1);
  await expect(coach).toHaveCount(0);
});

test('a bulk hire waits behind a modal and only the highlighted camera completes the lesson', async ({ page }) => {
  await openShop(page);
  await page.locator('#btn-settings').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => window.__mc!.ctrl.buyGen('influencer', 2))).toBe(true);
  await expect(page.locator('#gram-badge')).toBeVisible();
  await expect(page.locator(lesson)).toHaveCount(0);
  await page.reload();
  const coach = page.locator(lesson);
  await expect(coach).toBeVisible();
  await page.locator('#btn-feed').click();
  await expect(page.locator('#feed-close')).toBeVisible();
  await page.locator('#feed-close').click();
  await expect(coach).toBeVisible();
  expect(await page.evaluate(() => window.__mc!.ctrl.state.tutorial)).not.toContain('influencer');
  await page.locator('#gram-badge').click();
  await expect(page.locator('#feed-close')).toBeVisible();
  await expect(coach).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#gram-badge')).toBeVisible();
  await expect(coach).toHaveCount(0);
});

test('the new IG lesson never replaces an active pet lesson', async ({ page }) => {
  await openShop(page, { tutorial: completed.filter(step => step !== 'pet') });
  const pet = page.locator('.coach[data-step="pet"]');
  await expect(pet).toBeVisible();
  expect(await page.evaluate(() => window.__mc!.ctrl.buyGen('influencer', 1))).toBe(true);
  await expect(page.locator('#gram-badge')).toBeVisible();
  await expect(pet).toBeVisible();
  await expect(page.locator(lesson)).toHaveCount(0);
  await expect(pet.locator('button')).toHaveCount(0);
  // Locate the moving cat from the same spotlight the player sees.
  await expect.poll(async () => {
    const rect = await pet.locator('.coach-light').evaluateAll(nodes => nodes[0]?.getBoundingClientRect().toJSON());
    if (rect?.width) await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return page.evaluate(() => window.__mc!.ctrl.state.tutorial.includes('pet'));
  }).toBe(true);
  await expect(page.locator(lesson)).toBeVisible();
  await page.locator('#gram-badge').click();
  await page.locator('#feed-close').click();
  await expect(page.locator(lesson)).toHaveCount(0);
});
