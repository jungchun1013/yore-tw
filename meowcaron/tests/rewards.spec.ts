import { test, expect, type Locator, type Page } from '@playwright/test';

async function openGame(page: Page, offline = true, canOffer = true, lang = 'zh') {
  await page.addInitScript(({ offline, canOffer, lang }) => {
    if (!sessionStorage.seeded) {
      sessionStorage.seeded = 'yes';
      localStorage.setItem('meowcaron.lang', lang);
      localStorage.setItem('meowcaron.save.v1', JSON.stringify({
        version: 1, sound: false, lastTick: Date.now(),
        pendingOffline: offline ? { amount: 120, seconds: 600, capped: false } : null,
      }));
    }
    window.addEventListener('DOMContentLoaded', () => { document.documentElement.dataset.available = String(canOffer); });
    window.yoreAds = {
      available: () => document.documentElement.dataset.available === 'true',
      supportUrl: lang === 'zh' ? 'https://example.org/support' : undefined,
      reward(name, hooks) {
        const root = document.documentElement;
        root.dataset.requests = (root.dataset.requests ?? '') + name + ',';
        hooks.pause();
        return new Promise<boolean>((resolve, reject) => {
          window.addEventListener('test-result', (event) => {
            const result = (event as CustomEvent<string>).detail;
            if (result === 'error') { reject(new Error('no inventory')); return; }
            hooks.resume();
            resolve(result === 'viewed');
          }, { once: true });
        });
      },
    };
  }, { offline, canOffer, lang });
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.hero);
}

async function finish(page: Page, result: 'viewed' | 'cancel' | 'error') {
  await page.evaluate((detail) => window.dispatchEvent(new CustomEvent('test-result', { detail })), result);
  await expect(page.locator('#app')).not.toHaveAttribute('inert', '');
  await page.waitForFunction(() => !window.__mc!.ctrl.adInFlight);
}

test('site rewards show both amounts and preserve a free claim when ads are disabled', async ({ page }) => {
  await openGame(page, true, false, 'en');
  await expect(page.locator('#btn-offline-claim')).toContainText('Collect now');
  await expect(page.locator('#btn-offline-claim')).toContainText('120');
  await expect(page.locator('#btn-offline-double')).toBeHidden();
  await page.locator('#btn-offline-claim').click();
  await expect(page.locator('#hud-macarons')).toHaveText('120');
  await expect(page.locator('#btn-rush')).toBeHidden();
  await page.locator('#btn-settings').click();
  await expect(page.locator('.settings-links a')).toHaveCount(1);
  await expect(page.locator('.settings-links a')).toHaveAttribute('href', '/privacy#ads');
  await expect(page.locator('html')).not.toHaveAttribute('data-requests', /.+/);
});

test('late consent updates the welcome screen, double reward settles once, rush defers', async ({ page }) => {
  await openGame(page, true, false);
  await page.evaluate(() => {
    document.documentElement.dataset.available = 'true';
    window.dispatchEvent(new Event('yore-ads-ready'));
  });
  const ad = page.locator('#btn-offline-double');
  await expect(ad).toContainText('看廣告領兩倍');
  await expect(ad).toContainText('240');
  await ad.evaluate((b: HTMLButtonElement) => { b.click(); b.click(); });
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
  const played = await page.evaluate(() => {
    const ctrl = window.__mc!.ctrl;
    ctrl.state.lastTick -= 600000;
    document.dispatchEvent(new Event('visibilitychange'));
    return ctrl.state.playTimeMs;
  });
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => window.__mc!.ctrl.state.playTimeMs)).toBe(played);
  await expect(page.locator('html')).toHaveAttribute('data-requests', 'offline_double,');
  await finish(page, 'viewed');
  await expect(page.locator('#hud-macarons')).toHaveText('240');
  expect(await page.evaluate(() => window.__mc!.ctrl.state.sound)).toBe(false);
  await expect.poll(() => page.evaluate(() => window.__mc!.ctrl.state.playTimeMs)).toBeGreaterThan(played);
  await page.reload();
  await expect(page.locator('#hud-macarons')).toHaveText('240');
  await expect(page.locator('#offline-amount')).toBeHidden();
  await expect(page.locator('#btn-rush')).toBeHidden();
  await page.locator('#btn-settings').click();
  await expect(page.locator('.settings-links a').first()).toHaveAttribute('href', '/zh-TW/privacy#ads');
  await expect(page.locator('.settings-links a').last()).toHaveAttribute('href', 'https://example.org/support');
});

for (const result of ['cancel', 'error'] as const) {
  test('keeps the offline base and resumes play on ' + result, async ({ page }) => {
    await openGame(page);
    await page.locator('#btn-offline-double').click();
    await finish(page, result);
    await expect(page.locator('#hud-macarons')).toHaveText('120');
    await expect(page.locator('#modal-root')).toBeHidden();
    await expect(page.locator('#btn-rush')).toBeVisible();
  });
}

async function expectIcons(group: Locator, icons: string[]) {
  await expect.poll(() => group.locator('img:visible').evaluateAll(nodes => nodes.map(img => {
    if (!(img instanceof HTMLImageElement) || !img.complete || !img.naturalWidth) return 'not loaded';
    return img.matches('.slack-icon') ? img.alt : img.dataset.icon;
  }))).toEqual(icons);
}

async function expectIconPill(pill: Locator, height: number, space: number, iconSize = 14) {
  const geometry = await pill.evaluate(node => {
    const box = node.getBoundingClientRect();
    const icon = node.querySelector('img, svg')!.getBoundingClientRect();
    const label = node.querySelector('span')!.getBoundingClientRect();
    const radius = box.height / 2;
    return {
      height: box.height,
      iconSize: [icon.width, icon.height],
      dx: icon.left + icon.width / 2 - (box.left + radius),
      dy: icon.top + icon.height / 2 - (box.top + radius),
      space: box.right - label.right - (1 - Math.PI / 4) * radius,
    };
  });
  expect(geometry.height).toBe(height);
  expect(geometry.iconSize).toEqual([iconSize, iconSize]);
  expect(Math.abs(geometry.dx)).toBeLessThan(0.5);
  expect(Math.abs(geometry.dy)).toBeLessThan(0.5);
  expect(geometry.space).toBeCloseTo(space, 1);
}

test('heat and love line up under the production card without blocking the stage', async ({ page }) => {
  await openGame(page, false, true, 'en');
  await page.evaluate(() => {
    const s = window.__mc!.ctrl.state;
    s.upgrades.push('click1');
    s.heat = 1.2;
    s.heatAt = Date.now() + 60000;
    s.loved['kitten#0'] = Date.now() + 60000;
    s.followers = 12;
  });
  await expect(page.locator('#heat-badge')).toBeVisible();
  await expect(page.locator('#loved-badge')).toBeVisible();
  await expectIcons(page.locator('#heat-badge'), ['heat']);
  await expectIcons(page.locator('#loved-badge'), ['heart']);
  const catBonus = page.locator('[data-cat="kitten"] .loved');
  await expectIcons(catBonus, ['heart']);
  await expect(page.locator('#heat-badge')).toHaveText('+1.2%');
  await expect(page.locator('#loved-badge')).toHaveText('+1%');
  // Inspect the sprite itself to catch a red heart even when the badge is pink.
  const pinkShare = await page.locator('#loved-badge img').evaluate((img: HTMLImageElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let pink = 0, opaque = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue;
      opaque++;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      if (r > 170 && r > g + 20 && g > 65 && b >= g && b < r) pink++;
    }
    return pink / opaque;
  });
  expect(pinkShare).toBeGreaterThan(0.25);
  const followers = page.locator('#gram-badge');
  const buttonHeight = await page.evaluate(() => matchMedia('(pointer: coarse)').matches ? 44 : 40);
  for (const [width, height, pillHeight, space] of [
    [1470, 840, 36, 10], [1024, 500, 26, 8], [820, 840, 26, 8],
    [701, 385, 24, 5], [390, 840, 24, 5], [320, 840, 24, 5],
  ]) {
    await page.setViewportSize({ width, height });
    await expectIconPill(page.locator('#heat-badge'), pillHeight, space);
    await expectIconPill(page.locator('#loved-badge'), pillHeight, space);
    await expectIconPill(catBonus, 22, 6);
    await expectIconPill(followers, buttonHeight, 10, 16);
    await expectIconPill(page.locator('#stars-badge'), width <= 380 ? 26 : 32, width <= 380 ? 4 : 7);
    const layout = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const card = rect('.hud-top'), heat = rect('#heat-badge'), love = rect('#loved-badge');
      const gram = rect('#gram-badge'), rush = rect('#btn-rush'), stage = rect('#stage');
      return {
        left: heat.left === card.left && heat.top > card.bottom,
        stacked: love.left === heat.left && love.top > heat.bottom,
        inline: love.top === heat.top && love.left > heat.right,
        clear: [heat, love].every(r => r.right < stage.right && !document.elementFromPoint(r.left + 12, r.top + 12)?.closest('.hud-bonuses')),
        followers: gram.right === rush.right && gram.top - rush.bottom === 8 &&
          gram.right > stage.right - 20 && gram.left > card.right && rush.top === card.top,
      };
    });
    const stacked = width > 900 && height > 520;
    expect(layout).toEqual({ left:true, stacked, inline:!stacked, clear:true, followers:true });
  }
  await expect(followers).toHaveAccessibleName('Meowstagram followers 12');
  await followers.focus();
  await expect(followers).toBeFocused();
  await followers.press('Enter');
  await expect(page.locator('#feed-close')).toBeVisible();
});

for (const lang of ['zh', 'en']) {
  test('production shows gains and losses together without crowding rewards in ' + lang, async ({ page }) => {
    await openGame(page, false, true, lang);
    const boost = page.locator('#hud-active-bonus');
    const slack = page.locator('#hud-slack');
    await expect(boost).toBeHidden();
    await expect(slack).toBeHidden();
    await page.evaluate(() => {
      const { ctrl, debug } = window.__mc!;
      // Freeze Phaser's per-frame report so all six reasons can be laid out together.
      (debug!.scene() as Phaser.Scene).game.pause();
      ctrl.state.macarons = 11_147_820;
      ctrl.state.followers = 85_194_321_000_000_000;
      ctrl.state.upgrades.push('click1');
      ctrl.state.heat = 1.6;
      ctrl.state.heatAt = Date.now() + 60_000;
      ctrl.setSlack({ nap: 2, love: 2, fight: 2, window: 1, play: 1, eat: 1 });
    });
    await expectIcons(boost, ['heat', 'up']);
    await expectIcons(slack, ['zzz', 'love', 'fight', 'window', 'play', 'eat', 'down']);
    await page.evaluate(() => { window.__mc!.ctrl.state.loved['kitten#0'] = Date.now() + 60_000; });
    await expectIcons(boost, ['heat', 'heart', 'up']);
    await expect(boost).toHaveText('');
    await expect(slack).toHaveText('');
    for (const [icon, badge] of [['heat', '#heat-badge'], ['heart', '#loved-badge']]) {
      const src = await boost.locator(`img[data-icon="${icon}"]`).getAttribute('src');
      await expect(page.locator(badge + ' img')).toHaveAttribute('src', src!);
    }
    await expect(boost).toHaveAccessibleName(lang === 'zh' ? '拍店長熱度 +1.6% · 摸貓加成 +1%' : 'Patting heat +1.6% · Petting cats +1%');
    await expect(slack).toHaveAccessibleName(/36%/);
    await expect(page.locator('#btn-rush')).toBeVisible();
    await expect(page.locator('#gram-count')).toHaveText(lang === 'zh' ? '8.52京' : '85.19Qa');
    for (const [width, height] of [[1280, 800], [811, 460], [701, 385], [421, 800], [390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height });
      if (lang === 'en') await expect(page.locator('#btn-rush')).toHaveText(width === 1280 ? 'Watch ad · 2× production' : 'Watch ad · 2×');
      const layout = await page.evaluate(() => {
        const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const card = rect('.hud-top'), button = rect('#btn-rush'), gram = rect('#gram-badge');
        const inside = ['#hud-cps-text', '#hud-active-bonus', '#hud-slack'].every(selector => {
          const r = rect(selector);
          return r.left >= card.left && r.right <= card.right && r.bottom <= card.bottom;
        });
        const iconGaps = ['#hud-active-bonus', '#hud-slack'].flatMap(selector => {
          const items = [...document.querySelectorAll(selector + ' img')].map(e => e.getBoundingClientRect()).filter(r => r.width);
          return items.slice(1).map((r, i) => r.left - items[i].right);
        });
        const groups = ['#hud-cps-text', '#hud-active-bonus', '#hud-slack'].map(rect);
        const separated = groups.slice(1).every((r, i) =>
          r.top >= groups[i].bottom || r.left - groups[i].right >= 10);
        const rightColumn = {
          aligned: gram.right === button.right,
          gap: gram.top - button.bottom,
          clear: gram.left > Math.max(card.right, rect('#loved-badge').right),
          // A paused Phaser canvas may not have caught up to the resized stage yet.
          passThrough: !!document.elementFromPoint(gram.left + 8, gram.top - 4)?.closest('#game'),
        };
        return { inside, separated, iconGaps, rightColumn, gap: button.left - card.right, edge: rect('#stage').right - button.right, width: card.width };
      });
      expect(layout.inside, String(width)).toBe(true);
      expect(layout.separated, String(width)).toBe(true);
      expect(layout.rightColumn, String(width)).toEqual({ aligned: true, gap: 8, clear: true, passThrough: true });
      expect(layout.iconGaps).toHaveLength(8);
      expect(Math.min(...layout.iconGaps), String(width)).toBeGreaterThanOrEqual(width === 1280 ? 6 : 5);
      expect(layout.gap, String(width)).toBeGreaterThan(0);
      expect(layout.edge, String(width)).toBeGreaterThan(0);
      if (width === 1280) expect(layout.width).toBeGreaterThanOrEqual(220);
    }
    await page.evaluate(() => {
      const ctrl = window.__mc!.ctrl;
      ctrl.state.heat = 0.49;
      ctrl.setSlack({ nap: 0, love: 0, fight: 0, window: 0, play: 0, eat: 0 });
    });
    await expectIcons(boost, ['heart', 'up']);
    await expect(page.locator('#heat-badge')).toBeHidden();
    await expect(slack).toBeHidden();
    await page.evaluate(() => { window.__mc!.ctrl.state.loved = {}; });
    await expect(boost).toBeHidden();
    await expect(page.locator('#loved-badge')).toBeHidden();
  });

  test('rush pill keeps its icon centered and label on one line in ' + lang, async ({ page }) => {
    await openGame(page, false, true, lang);
    const rush = page.locator('#btn-rush');
    await expect(rush).toBeVisible();
    await page.evaluate(() => { window.__mc!.ctrl.state.macarons = 11_147_820; });
    await expect(page.locator('#hud-macarons')).toHaveText(lang === 'zh' ? '1115萬' : '11.15M');
    for (const width of [1280, 701, 390, 375, 320]) {
      await page.setViewportSize({ width, height: width === 701 ? 385 : width === 320 ? 568 : 800 });
      const expected = lang === 'zh' ? '看廣告 · 產量 ×2' : width === 1280 ? 'Watch ad · 2× production' : 'Watch ad · 2×';
      await expect(rush).toHaveText(expected);
      await rush.focus();
      await expect(rush).toBeFocused();
      const geometry = await rush.evaluate(button => {
        const b = button.getBoundingClientRect();
        const icon = button.querySelector('svg')!.getBoundingClientRect();
        const label = button.querySelector('span')!.getBoundingClientRect();
        const count = document.querySelector('.hud-count')!;
        return {
          dx: icon.x + icon.width / 2 - (b.x + b.height / 2),
          dy: icon.y + icon.height / 2 - (b.y + b.height / 2),
          space: b.right - label.right - (1 - Math.PI / 4) * b.height / 2,
          lines: label.height / parseFloat(getComputedStyle(button).lineHeight),
          gap: b.left - document.querySelector('.hud-top')!.getBoundingClientRect().right,
          countLines: count.getBoundingClientRect().height / parseFloat(getComputedStyle(count).lineHeight),
          spaceToEdge: document.querySelector('#stage')!.getBoundingClientRect().right - b.right,
        };
      });
      expect(Math.abs(geometry.dx)).toBeLessThan(0.5);
      expect(Math.abs(geometry.dy)).toBeLessThan(0.5);
      expect(geometry.space).toBeCloseTo(10, 1);
      expect(geometry.lines).toBeCloseTo(1, 1);
      expect(geometry.gap).toBeGreaterThan(0);
      expect(geometry.countLines).toBeCloseTo(1, 1);
      expect(geometry.spaceToEdge).toBeGreaterThan(0);
    }
  });
}

test('rush only activates on completion and prestige never requests an ad', async ({ page }) => {
  await openGame(page, false);
  const rush = page.locator('#btn-rush');
  await expect(rush).toContainText('看廣告');
  await expect(rush).not.toContainText('分鐘');
  await expect(rush).toHaveAttribute('title', '看完廣告後，產量加倍 2 分鐘');
  await rush.press('Enter');
  await finish(page, 'cancel');
  expect(await page.evaluate(() => window.__mc!.ctrl.boostActive())).toBe(false);
  await rush.click();
  await finish(page, 'viewed');
  await expect(rush).toBeHidden();
  const times = await page.evaluate(() => {
    const c = window.__mc!.ctrl;
    return [c.boostLeftMs(), c.state.rushReadyAt - c.now(), c.state.boostMult];
  });
  expect(times[0]).toBeGreaterThan(110000);
  expect(times[1]).toBeGreaterThan(590000);
  expect(times[2]).toBe(2);
  expect(await page.evaluate(() => {
    const c = window.__mc!.ctrl;
    c.state.allTimeEarned = 1e16;
    return c.prestige();
  })).toBeGreaterThan(0);
  await expect(page.locator('html')).toHaveAttribute('data-requests', 'catnip_rush,catnip_rush,');
  await expect(page.locator('#ad-banner')).toHaveCount(0);
});

test('a missing public ad bridge leaves the standard claim and no test offers', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, lastTick: Date.now(), pendingOffline: { amount: 50, seconds: 600, capped: false },
    }));
  });
  await page.goto('/?platform=adsense');
  await expect(page.locator('#btn-offline-double')).toBeHidden();
  await page.locator('#btn-offline-claim').click();
  await expect(page.locator('#hud-macarons')).toHaveText('50');
  await expect(page.locator('#btn-rush')).toBeHidden();
  expect(await page.evaluate(() => window.__mc!.ctrl.platform.name)).toBe('adsense');
});

test('CrazyGames uses its own SDK and no site ads or external links', async ({ page }) => {
  await page.addInitScript(() => {
    const noop = () => {};
    const log = (name: string) => {
      const root = document.documentElement;
      root.dataset.game = (root.dataset.game ?? '') + name + ',';
    };
    window.CrazyGames = { SDK: {
      init: async () => {},
      game: { gameplayStart: () => log('start'), gameplayStop: () => log('stop'), happytime: () => log('happy') },
      data: { setItem: noop, removeItem: noop, getItem: () => null },
      banner: { requestResponsiveBanner: async id => { document.getElementById(id)!.textContent = 'SDK banner'; }, clearAllBanners: noop },
      ad: { requestAd(type, callbacks) {
        document.documentElement.dataset.sdk = type;
        callbacks.adStarted?.();
        callbacks.adFinished?.();
      } },
    } };
  });
  await openGame(page, false);
  await expect(page.locator('#ad-banner')).toHaveText('SDK banner');
  await page.locator('#btn-rush').click();
  await expect(page.locator('html')).toHaveAttribute('data-sdk', 'rewarded');
  expect(await page.evaluate(() => {
    const c = window.__mc!.ctrl;
    c.state.allTimeEarned = 1e16;
    return c.prestige();
  })).toBeGreaterThan(0);
  await expect(page.locator('html')).toHaveAttribute('data-sdk', 'midgame');
  await expect(page.locator('html')).toHaveAttribute('data-game', 'start,stop,start,happy,stop,start,');
  await expect(page.locator('html')).not.toHaveAttribute('data-requests', /.+/);
  await page.locator('#btn-settings').click();
  await expect(page.locator('.settings-links')).toHaveCount(0);
});
