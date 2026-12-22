import { expect, test } from '@playwright/test';

const tools = [
  ['journal', 'journal', 'Cat journal', '貓咪日誌', '#journal-next'],
  ['codex', 'codex', 'Customer codex', '客人圖鑑', '#codex-next'],
  ['feed', 'camera', 'Meowstagram', '店家 IG', '.feed-caption'],
  ['furniture', 'chair', 'Furniture', '家具', '.furn-list'],
  ['achievements', 'trophy', 'Achievements', '成就', '.ach-list'],
  ['settings', 'settings', 'Settings', '設定', '#btn-sound-switch'],
] as const;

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
    const { src, dx, dy } = await sprite.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const r = img.getBoundingClientRect(), b = img.closest('button')!.getBoundingClientRect();
      return { src: img.currentSrc, dx: (r.left + r.right - b.left - b.right) / 2, dy: (r.top + r.bottom - b.top - b.bottom) / 2 };
    });
    images.add(src);
    expect(Math.abs(dx), icon).toBeLessThan(0.5);
    expect(Math.abs(dy), icon).toBeLessThan(0.5);
    await button.click();
    await expect(dialog.locator(content).first()).toBeVisible();
    expect(await dialog.innerText(), id).not.toMatch(emoji);
    if (id === 'feed') {
      await expect(dialog.locator('.feed-caption .ui-icon')).toHaveCount(3);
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
