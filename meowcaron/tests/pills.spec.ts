import { expect, test, type Locator } from '@playwright/test';

// Measure both ends of the rendered capsule. Only the outside buttons of the
// quantity selector touch a round end, so include their own text padding.
async function checkPill(pill: Locator, height: number, space: number, icon?: 'start' | 'end') {
  const geometry = await pill.evaluate((node, end) => {
    const box = node.getBoundingClientRect();
    const radius = box.height / 2;
    const compensation = (1 - Math.PI / 4) * radius;
    const inset = (el: Element, side: 'Left' | 'Right') => {
      const style = getComputedStyle(el);
      return side === 'Left' ? parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft)
        : parseFloat(style.borderRightWidth) + parseFloat(style.paddingRight);
    };
    const face = node.querySelector(end === 'end' ? ':scope > img:last-child' : ':scope > img:first-child');
    const image = face?.getBoundingClientRect();
    return {
      height: box.height,
      radius: parseFloat(getComputedStyle(node).borderTopLeftRadius),
      left: inset(node, 'Left') + (node.matches('.seg') ? inset(node.firstElementChild!, 'Left') : 0) - compensation,
      right: inset(node, 'Right') + (node.matches('.seg') ? inset(node.lastElementChild!, 'Right') : 0) - compensation,
      dx: image && Math.abs(image.left + image.width / 2 - (end === 'end' ? box.right - radius : box.left + radius)),
      dy: image && Math.abs(image.top + image.height / 2 - box.top - radius),
      overflow: Math.max(...[node, ...node.querySelectorAll(':scope > span')].map(el => el.scrollWidth - el.clientWidth)),
    };
  }, icon);
  expect(geometry.height).toBeCloseTo(height, 2);
  expect(geometry.radius).toBeGreaterThanOrEqual(height / 2);
  if (icon !== 'start') expect(geometry.left).toBeCloseTo(space, 1);
  if (icon !== 'end') expect(geometry.right).toBeCloseTo(space, 1);
  if (icon) {
    expect(geometry.dx).toBeLessThan(0.5);
    expect(geometry.dy).toBeLessThan(0.5);
  }
  expect(geometry.overflow).toBeLessThanOrEqual(1);
}

test.beforeEach(async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  if (mobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(lang => {
    localStorage.setItem('meowcaron.lang', lang);
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, sound: false, lastTick: Date.now(), tutorial: ['pat', 'earn', 'hire', 'wake', 'pet', 'customer', 'feed', 'influencer'],
      gens: { kitten: 2 }, followers: 4200, stars: 22, starFragments: 7,
    }));
    window.yoreAds = { status: () => 'ask', choose: () => true, available: () => false, reward: async () => false };
  }, mobile ? 'zh' : 'en');
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.hero);
});

test('pill ends align for ad choices and the camera reclaims the top row when ads hide', async ({ page }, info) => {
  const height = info.project.name === 'mobile' ? 44 : 40;
  const prefs = page.locator('#btn-ad-preferences');
  const camera = page.locator('#gram-badge');
  await expect(prefs).toBeVisible();
  await checkPill(prefs, height, 10);
  await checkPill(camera, height, 10, 'start');
  await expect(camera.locator('img[data-icon=camera]')).toHaveAttribute('aria-hidden', 'true');
  expect(await camera.locator('img').getAttribute('src')).toBe(await page.locator('#btn-feed img').getAttribute('src'));
  expect(await camera.evaluate(node => {
    const b = node.getBoundingClientRect(), a = document.querySelector('#btn-ad-preferences')!.getBoundingClientRect();
    return b.right === a.right && b.top === a.bottom + 8;
  })).toBe(true);
  await page.evaluate(() => { window.yoreAds!.status = () => 'off'; });
  await expect(prefs).toBeHidden();
  expect(await camera.evaluate(node => node.getBoundingClientRect().top === document.querySelector('.hud-top')!.getBoundingClientRect().top)).toBe(true);
  await camera.click();
  await expect(page.locator('#feed-close')).toBeVisible();
});

test('follower badge reserves three digits without moving the camera or truncating larger totals', async ({ page }, info) => {
  const badge = page.locator('#gram-badge');
  const height = info.project.name === 'mobile' ? 44 : 40;
  const boxes = [];
  for (const count of [0, 7, 42, 295, 999, 11230]) {
    const label = await page.evaluate(n => {
      const { ctrl, content } = window.__mc!;
      ctrl.state.gens.influencer = 1;
      ctrl.state.followers = n;
      return content.fmt(n);
    }, count);
    await expect(badge.locator('#gram-count')).toHaveText(label);
    await checkPill(badge, height, 10, 'start');
    const rect = await badge.boundingBox();
    expect(rect).toBeTruthy();
    boxes.push(rect!);
  }
  for (const box of boxes.slice(1,5)) {
    expect(box.width).toBeCloseTo(boxes[0].width, 1);
    expect(box.x).toBeCloseTo(boxes[0].x, 1);
  }
  expect(boxes[5].width).toBeGreaterThan(boxes[0].width);
});

test('a real achievement keeps its trophy centered and its text clear of the curved end', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  const height = 40, space = mobile ? 8 : 10;
  await page.evaluate(() => { window.__mc!.ctrl.state.clicks = 100; });
  const toast = page.locator('.toast.ach').filter({ hasText: mobile ? '熱身' : 'Warm-up' });
  await expect(toast).toBeVisible();
  await checkPill(toast, height, space, 'start');
  const geometry = await toast.evaluate(el => {
    const b = el.getBoundingClientRect(), icon = el.querySelector('img')!;
    const i = icon.getBoundingClientRect(), text = el.querySelector('span')!.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = i.width;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(icon, 0, 0, i.width, i.height);
    const pixels = ctx.getImageData(0,0,i.width,i.height).data;
    let ink = 0, x = 0, y = 0;
    for (let k = 0; k < pixels.length / 4; k++) {
      if (!pixels[k*4+3]) continue;
      ink++;
      x += k % i.width + 0.5;
      y += Math.floor(k / i.width) + 0.5;
    }
    return { width: i.width, x: x / ink - i.width / 2, y: y / ink - i.height / 2,
      gap: text.left - i.right, space: b.right - text.right - (1 - Math.PI / 4) * b.height / 2 };
  });
  expect(geometry.width).toBe(16);
  expect(await toast.locator('img').getAttribute('src')).toBe(await page.locator('#btn-achievements img').getAttribute('src'));
  expect(Math.abs(geometry.x)).toBeLessThan(0.5);
  expect(Math.abs(geometry.y)).toBeLessThan(0.5);
  expect(geometry.gap).toBeCloseTo(6, 1);
  expect(geometry.space).toBeCloseTo(space, 1);
});

test('quantity selector, prices, special abilities and diary stickers use the common pill geometry', async ({ page }) => {
  await page.evaluate(() => {
    const s = window.__mc!.ctrl.state;
    s.allTimeEarned = 1e12;
    s.achievements.push('rainbow');
  });
  await checkPill(page.locator('#buy-amount'), 32, 10);
  // The next shop refresh replaces the old price nodes after earnings change.
  const tags = page.locator('.special-tag');
  await expect(tags).toHaveCount(5);
  await checkPill(page.locator('.upg .cost').first(), 18, 3);
  const pat = page.locator('#pat-upgrades .upg').first();
  await checkPill(pat.locator('.cost'), 18, 3);
  await expect(pat.locator('img')).toHaveCSS('width', '16px');
  for (const tag of await tags.all()) await checkPill(tag, 20, 6, 'start');
  for (const width of [320, 390, 701, 1280]) {
    await page.setViewportSize({ width, height: width === 701 ? 385 : 800 });
    await expect(page.locator('#stars-badge')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#btn-settings')).toBeInViewport({ ratio: 1 });
    // The shop replaces its rows during play. Read the live tags and all three
    // rectangles in one browser task, without holding nodes across a refresh.
    const layout = await page.evaluate(() => [...document.querySelectorAll('.special-tag')].map(tag => {
      const row = tag.closest('.cat')!;
      const buy = row.querySelector('.buy')!.getBoundingClientRect();
      const label = tag.getBoundingClientRect();
      return {
        name: tag.textContent, labelWidth: label.width, buyWidth: buy.width,
        gap: buy.left - label.right, inset: row.getBoundingClientRect().right - buy.right,
      };
    }));
    expect(layout).toHaveLength(5);
    expect(layout.filter(r => !r.labelWidth || !r.buyWidth || r.gap <= 0 || r.inset < 0), String(width)).toEqual([]);
  }
  // Undo only the decorative tilt to measure the sticker on its local axes.
  await page.addStyleTag({ content: '.sticker { transform: none }' });
  for (const book of ['journal', 'codex']) {
    await page.locator('#btn-' + book).click();
    await checkPill(page.locator('.sticker'), 32, 10);
    await page.locator('#' + book + '-close').click();
  }
});

test('limited effects and new-shop notices center their leading or trailing icon on the cap', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  const height = mobile ? 32 : 36;
  const space = mobile ? 8 : 10;
  for (const [event, motif] of [['timeWarp', 'hourglass'], ['bless', 'sparkle'], ['rainbow', 'rainbow'], ['catchStar', 'dust']] as const) {
    await page.evaluate(event => { window.__mc!.ctrl[event](); }, event);
    const toast = page.locator('.toast').filter({ has: page.locator('img[data-icon="' + motif + '"]') }).last();
    await checkPill(toast, height, space, 'start');
    expect(await toast.evaluate(node => {
      const b = node.getBoundingClientRect(), g = document.querySelector('#gram-badge')!.getBoundingClientRect();
      return b.left >= 0 && b.right <= innerWidth && b.top > g.bottom;
    })).toBe(true);
  }
  // At least one star beyond the 22 already owned.
  await page.evaluate(() => { window.__mc!.ctrl.state.allTimeEarned = 1e20; });
  await expect(page.locator('#btn-prestige')).toBeEnabled();
  await page.locator('#btn-prestige').click();
  await page.locator('#btn-prestige-confirm').click();
  const payout = page.locator('.toast.has-end-icon');
  await expect(payout).toBeVisible();
  // A batch of three or more achievements used to evict the star payout.
  await page.evaluate(() => {
    const { ctrl } = window.__mc!;
    ctrl.state.clicks = 10000;
  });
  await expect(page.locator('.toast > [data-icon="trophy"]')).toHaveCount(2);
  await expect(page.locator('#toast-root > .toast')).toHaveCount(3);
  await checkPill(payout, height, space, 'end');
});
