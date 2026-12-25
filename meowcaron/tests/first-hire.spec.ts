import { expect, test, type Page } from '@playwright/test';

async function openShop(page: Page, save?: Record<string, unknown>) {
  await page.addInitScript((initial) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('meowcaron.lang', 'en');
    if (initial) localStorage.setItem('meowcaron.save.v1', JSON.stringify({ version: 1, lastTick: Date.now(), ...initial }));
  }, save);
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.hero);
}

async function tapOwner(page: Page, count = 1) {
  const canvas = page.locator('#game canvas');
  for (let i = 0; i < count; i++) {
    await canvas.click({ position: await page.evaluate(() => window.__mc!.hero!()) });
  }
}

test('first hire: three pats lead straight to a live countdown, then to Hire', async ({ page }, info) => {
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 320, height: 568 });
  await openShop(page);
  await expect(page.locator('[data-step="pat"]')).toBeVisible();
  await expect(page.locator('.coach button')).toHaveCount(0);
  const light = page.locator('.coach-light');
  await expect(light).toBeVisible();
  await expect(light).toHaveCSS('pointer-events', 'none');
  expect(await light.evaluate(el => {
    const r = el.getBoundingClientRect(), hero = window.__mc!.hero!();
    return hero.x > r.left && hero.x < r.right && hero.y > r.top && hero.y < r.bottom;
  })).toBe(true);
  const pulse = () => page.locator('.coach-bubble').evaluate(el => getComputedStyle(el, '::before').animationName);
  expect(await pulse()).toBe('coach-pulse');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await pulse()).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  if (info.project.name === 'mobile') {
    await expect(page.locator('#btn-settings')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#upgrades:empty, #pat-upgrades:empty')).toHaveCount(2);
    await expect(page.locator('#upgrades')).toBeHidden();
    await expect(page.locator('#pat-upgrades')).toBeHidden();
  }
  await tapOwner(page, 3);
  const countdown = page.locator('[data-step="earn"]');
  await expect(countdown).toContainText('12 more times');
  await expect(countdown).toContainText('15 macarons');
  const clearOfHud = await countdown.locator('.coach-bubble').evaluate((el) => {
    const b = el.getBoundingClientRect();
    return [...document.querySelectorAll('.hud-top, .hud-right')].every((node) => {
      const r = node.getBoundingClientRect();
      return !r.width || b.top >= r.bottom || b.right <= r.left || b.left >= r.right;
    });
  });
  expect(clearOfHud).toBe(true);
  await tapOwner(page);
  await expect(countdown).toContainText('11 more times');
  await page.evaluate(() => window.__mc!.i18n.setLang('zh'));
  await tapOwner(page, 10);
  await expect(countdown).toContainText('再點店長 1 下');
  await page.locator('#buy-amount [data-n="10"]').click();
  await tapOwner(page);
  const hire = page.locator('[data-step="hire"]');
  const checkLight = async (selector: string) => expect.poll(() => light.evaluate((el, target) => {
    const a = el.getBoundingClientRect(), b = document.querySelector(target)!.getBoundingClientRect();
    return Math.abs(a.left - b.left + 7) < 1 && Math.abs(a.top - b.top + 7) < 1 &&
      Math.abs(a.width - b.width - 14) < 1 && Math.abs(a.height - b.height - 14) < 1;
  }, selector)).toBe(true);
  await expect(hire).toContainText('×1');
  await expect(hire.locator('button')).toHaveCount(0);
  await checkLight('#buy-amount [data-n="1"]');
  await page.locator('#buy-amount [data-n="1"]').click();
  await expect(hire).toContainText('小奶貓旁的「雇用」');
  await checkLight('[data-buy="kitten"]');
  await expect.poll(() => hire.locator('.coach-bubble').evaluate(el => {
    const hint = el.getBoundingClientRect();
    return ['#buy-amount', '[data-buy="kitten"]'].every(selector => {
      const control = document.querySelector(selector)!.getBoundingClientRect();
      return control.bottom <= hint.top || control.top >= hint.bottom;
    });
  })).toBe(true);
  await page.locator('[data-buy="kitten"]').click();
  await expect(hire).toHaveCount(0);
  expect(await page.evaluate(() => window.__mc!.ctrl.state.tutorial)).toEqual(expect.arrayContaining(['pat', 'hire']));
});

test('only petting the highlighted kitten advances the lesson, even during its reward cooldown', async ({ page }) => {
  await openShop(page, { gens: { kitten: 2 }, tutorial: ['pat', 'hire', 'wake', 'customer'] });
  const lesson = page.locator('.coach[data-step="pet"]');
  await expect(lesson).toBeVisible();
  await page.evaluate(() => {
    type Cat = { gen: string; slot: number; mode: string; timer: number; petReadyAt: number };
    const { ctrl, debug } = window.__mc!;
    const scene = debug!.scene() as { roamers: Cat[] };
    for (const cat of scene.roamers) {
      cat.mode = 'idle';
      cat.timer = 30;
      cat.petReadyAt = Infinity;
    }
    ctrl.petBonus('kitten', 0, 'treasure');
  });
  await expect(lesson).toBeVisible();
  await page.evaluate(() => {
    type Cat = { slot: number };
    const debug = window.__mc!.debug!;
    const scene = debug.scene() as { roamers: Cat[]; petCat(cat: Cat): void };
    const target = debug.roamer()!;
    scene.petCat(scene.roamers.find(cat => cat.slot !== target.slot)!);
  });
  await expect(lesson).toBeVisible();
  await lesson.locator('.coach-bubble').click();
  await expect(lesson).toBeVisible();
  await page.evaluate(() => {
    type Cat = { slot: number };
    const debug = window.__mc!.debug!;
    const scene = debug.scene() as { roamers: Cat[]; petCat(cat: Cat): void };
    scene.petCat(scene.roamers.find(cat => cat.slot === debug.roamer()!.slot)!);
  });
  await expect(lesson).toHaveCount(0);
  expect(await page.evaluate(() => window.__mc!.ctrl.state.tutorial)).toContain('pet');
});

test('first hire: the countdown survives reload and replay requires tapping the owner', async ({ page }) => {
  await openShop(page, { tutorial: ['pat'], clicks: 3, macarons: 3, boostMult: 2, boostUntil: Date.now() + 60_000 });
  const countdown = page.locator('[data-step="earn"]');
  await expect(countdown).toContainText('6 more times');
  await page.evaluate(() => { window.__mc!.ctrl.state.boostUntil = 0; window.__mc!.ctrl.save(); });
  await expect(countdown).toContainText('12 more times');
  await expect(countdown.locator('button')).toHaveCount(0);
  await page.reload();
  await expect(countdown).toContainText('12 more times');
  await page.locator('#btn-settings').click();
  await page.locator('#btn-tutorial-reset').click();
  const pat = page.locator('[data-step="pat"]');
  await expect(pat).toBeVisible();
  await tapOwner(page, 2);
  await expect(pat).toBeVisible();
  await tapOwner(page);
  await expect(countdown).toContainText('9 more times');
  await tapOwner(page, 9);
  await expect(page.locator('[data-step="hire"]')).toBeVisible();
  await page.evaluate(() => window.__mc!.ctrl.resetTutorial());
  await expect(page.locator('[data-step="pat"]')).toBeVisible();
});

for (const save of [{ gens: { kitten: 1 } }, { prestigeCount: 1 }]) {
  test(`first hire: skip a partial tutorial after ${'gens' in save ? 'hiring' : 'prestige'}`, async ({ page }) => {
    await openShop(page, { tutorial: ['pat'], ...save });
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
    await expect(page.locator('.coach')).toHaveCount(0);
    await page.evaluate(() => { window.__mc!.ctrl.state.macarons = 30; });
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
    await expect(page.locator('.coach')).toHaveCount(0);
  });
}
