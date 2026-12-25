import { expect, test } from '@playwright/test';

const tools = [
  ['journal', 'journal', 'Cat journal', '貓咪日誌', '#journal-next'],
  ['codex', 'codex', 'Customer codex', '客人圖鑑', '#codex-next'],
  ['feed', 'camera', 'Meowstagram', '店家 IG', '.feed-caption'],
  ['furniture', 'chair', 'Furniture', '家具', '.furn-list'],
  ['achievements', 'trophy', 'Achievements', '成就', '.ach-list'],
  ['settings', 'settings', 'Settings', '設定', '#btn-sound-switch'],
] as const;

async function inspectIcon(img: HTMLImageElement) {
  await img.decode();
  const r = img.getBoundingClientRect(), b = img.closest('button')!.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  const width = canvas.width = img.naturalWidth, height = canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, width, height).data;
  const rgba = new Uint32Array(data.buffer);
  const ink = new Set<number>(), colors = new Set<number>();
  let translucent = false, detailX = false, detailY = false, sx = 0, sy = 0;
  for (let i = 0; i < rgba.length; i++) {
    // Upscaling an 8px drawing by two leaves every adjacent pair identical.
    if ((i % width) % 2 && rgba[i] !== rgba[i - 1]) detailX = true;
    if (Math.floor(i / width) % 2 && rgba[i] !== rgba[i - width]) detailY = true;
    const alpha = data[4 * i + 3];
    if (!alpha) continue;
    if (alpha !== 255) translucent = true;
    sx += i % width + 0.5;
    sy += Math.floor(i / width) + 0.5;
    colors.add(rgba[i]);
    ink.add(i);
  }
  // Group opaque pixels by shared edges, regardless of the colour inside a pad.
  const centerError = Math.max(Math.abs(sx / ink.size - width / 2), Math.abs(sy / ink.size - height / 2));
  const regions: number[] = [];
  const regionInks: number[] = [];
  for (const start of ink) {
    const queue = [start];
    ink.delete(start);
    for (const p of queue) {
      const x = p % width;
      const neighbors = [p - width, p + width];
      if (x > 0) neighbors.push(p - 1);
      if (x < width - 1) neighbors.push(p + 1);
      for (const n of neighbors) if (ink.delete(n)) queue.push(n);
    }
    regions.push(queue.length);
    regionInks.push(new Set(queue.map(i => rgba[i])).size);
  }
  return {
    src: img.currentSrc, size: [width, height, r.width, r.height], colors: colors.size,
    translucent, detailX, detailY, regions, regionInks, centerError,
    dx: (r.left + r.right - b.left - b.right) / 2, dy: (r.top + r.bottom - b.top - b.bottom) / 2,
  };
}

test('pixel toolbar stays centered and opens each tool without platform emoji', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  if (mobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(lang => {
    localStorage.setItem('meowcaron.lang', lang);
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, lastTick: Date.now(), sound: false, tutorial: ['hire', 'customer'],
      followers: 12, diary: [{ t: Date.now(), kind: 'post', cats: ['shopcat'], text: 'Mochi 📸 💕 🍪' }],
    }));
  }, mobile ? 'zh' : 'en');
  await page.goto('/');
  const emoji = /[\p{Extended_Pictographic}\uFE0F]/u;
  const dialog = page.getByRole('dialog');
  const images = new Set<string>();
  for (const [id, icon, en, zh, content] of tools) {
    const button = page.locator('#btn-' + id);
    await expect(button).toHaveAccessibleName(mobile ? zh : en);
    await expect(button).toBeInViewport({ ratio: 1 });
    await expect(button).not.toContainText(emoji);
    const sprite = button.locator('img.ui-icon[data-icon="' + icon + '"]');
    await expect(sprite).toBeVisible();
    await expect(sprite).toHaveCSS('image-rendering', /pixelated|crisp-edges/);
    const { src, dx, dy, size, colors, translucent, detailX, detailY, regions, regionInks, centerError } = await sprite.evaluate(inspectIcon);
    expect(size, icon).toEqual([16, 16, 16, 16]);
    expect(colors, icon).toBeGreaterThanOrEqual(3);
    expect(translucent, icon).toBe(false);
    expect([detailX, detailY], icon).toEqual([true, true]);
    expect(centerError, icon).toBeLessThan(0.5);
    if (icon === 'codex') {
      expect(regions, 'four toes and one palm').toHaveLength(5);
      expect(Math.min(...regions), 'no stray pixel counted as a toe').toBeGreaterThan(1);
      expect(regionInks, 'one flat colour per pad').toEqual([1, 1, 1, 1, 1]);
    }
    images.add(src);
    expect(Math.abs(dx), icon).toBeLessThan(0.5);
    expect(Math.abs(dy), icon).toBeLessThan(0.5);
    await button.click();
    await expect(dialog.locator(content).first()).toBeVisible();
    expect(await dialog.innerText(), id).not.toMatch(emoji);
    if (id === 'feed') {
      await expect(dialog.locator('.feed-caption .ui-icon')).toHaveCount(3);
      const inline = dialog.locator('.feed-caption [data-icon="camera"]');
      await expect(inline).toHaveAttribute('src', src);
      await expect(inline).toHaveCSS('width', '16px');
      expect(await inline.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(16);
      await expect(dialog.locator('.feed-likes [data-icon="heart"]')).toBeVisible();
    }
    if (id === 'settings') {
      const sound = dialog.locator('#btn-sound-switch');
      await expect(sound.locator('[data-icon="muted"]')).toBeVisible();
      await sound.click();
      await expect(sound.locator('[data-icon="speaker"]')).toBeVisible();
    }
    await dialog.getByRole('button', { name: mobile ? '關閉' : 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  expect(images.size).toBe(tools.length);
  expect(await page.locator('#app').innerText()).not.toMatch(emoji);
});

test('the eight pat upgrades share the codex print and retain distinct marks at 16px', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.sprites);
  const result = await page.evaluate(() => {
    const { sprites } = window.__mc!;
    const ids = ['click1', 'click2', 'click3', 'click4', 'click5', 'pct1', 'pct2', 'pct3'];
    const images = ids.map(id => sprites.patCanvas(id));
    const pixels = images.map(img => img.getContext('2d')!.getImageData(0, 0, 16, 16).data);
    const base = document.querySelector<HTMLImageElement>('#btn-codex img')!;
    return {
      shared: images[0].toDataURL() === base.src,
      sizes: images.every(img => img.width === 16 && img.height === 16),
      distinct: new Set(images.map(img => img.toDataURL())).size,
      visible: pixels.every(data => pixels[0].every((v, i) => i % 4 !== 3 || !v || data[i] === v)),
    };
  });
  expect(result).toEqual({ shared: true, sizes: true, distinct: 8, visible: true });
});

test('pixel toolbar keeps all six buttons in one row clear of the shop name and stars', async ({ page }, info) => {
  await page.addInitScript(lang => {
    localStorage.setItem('meowcaron.lang', lang);
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, lastTick: Date.now(), sound: false, tutorial: ['hire', 'customer'], stars: 22, starFragments: 7,
    }));
  }, info.project.name === 'mobile' ? 'zh' : 'en');
  await page.goto('/');
  await expect(page.locator('#stars-count')).toContainText('22');
  const buttons = page.locator('.head-actions .icon-btn');
  await expect(buttons).toHaveCount(tools.length);
  for (const [width, height] of [[320, 568], [390, 844], [701, 385], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    const issues = await buttons.evaluateAll(nodes => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const header = rect('.panel-head'), name = rect('.brand-name'), stars = rect('#stars-badge');
      const overlaps = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const boxes = nodes.map(n => n.getBoundingClientRect());
      const failures: string[] = [];
      if (overlaps(name, stars)) failures.push('shop name and stars overlap');
      boxes.forEach((box, i) => {
        const id = nodes[i].id;
        if (box.top !== boxes[0].top) failures.push(id + ' wrapped');
        if (i && box.left < boxes[i - 1].right) failures.push(id + ' overlaps previous button');
        if (overlaps(box, name) || overlaps(box, stars)) failures.push(id + ' overlaps name or stars');
        if (box.left < header.left || box.right > header.right) failures.push(id + ' clipped');
        const img = nodes[i].querySelector('img')!.getBoundingClientRect();
        if (img.width !== 16 || img.height !== 16) failures.push(id + ' resized');
      });
      return failures;
    });
    expect(issues, String(width)).toEqual([]);
  }
});

test('the stage shows one pixel symbol per banner and clears it after the animation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('meowcaron.save.v1', JSON.stringify({
    version: 1, lastTick: Date.now(), sound: false, tutorial: ['hire', 'customer'],
  })));
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.debug);
  const result = await page.evaluate(() => {
    const scene = window.__mc!.debug!.scene() as Phaser.Scene;
    window.__mc!.debug!.timeSkip();
    const banner = scene.children.list.find(obj => (obj as Phaser.GameObjects.Container).depth === 9600) as Phaser.GameObjects.Container;
    const [image, text] = banner.list as [Phaser.GameObjects.Image, Phaser.GameObjects.Text];
    return { key: image.texture.key, label: text.text, inside: banner.width <= scene.scale.width, gap: text.x - image.x - image.displayWidth };
  });
  expect(result.key).toBe('ui_hourglass');
  expect(result.label).not.toMatch(/[\p{Extended_Pictographic}\uFE0F]/u);
  expect(result.inside).toBe(true);
  expect(result.gap).toBeGreaterThan(0);
  await page.waitForFunction(() => !(window.__mc!.debug!.scene() as Phaser.Scene).children.list.some(obj =>
    (obj as Phaser.GameObjects.Container).depth === 9600));
});
