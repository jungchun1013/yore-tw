import { test, expect, type Page } from '@playwright/test';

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
  for (const width of [1470, 701, 390, 320]) {
    await page.setViewportSize({ width, height: width === 701 ? 385 : 840 });
    const layout = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const card = rect('.hud-top'), heat = rect('#heat-badge'), love = rect('#loved-badge');
      const gram = rect('#gram-badge'), stage = rect('#stage');
      return {
        left: heat.left === card.left && heat.top > card.bottom,
        stacked: love.left === heat.left && love.top > heat.bottom,
        inline: love.top === heat.top && love.left > heat.right,
        clear: [heat, love].every(r => r.right < stage.right && !document.elementFromPoint(r.left + 12, r.top + 12)?.closest('.hud-bonuses')),
        followers: gram.right > stage.right - 20 && gram.bottom > stage.bottom - 20,
      };
    });
    expect(layout).toEqual({ left:true, stacked:width > 900, inline:width <= 900, clear:true, followers:true });
  }
});

for (const lang of ['zh', 'en']) {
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
