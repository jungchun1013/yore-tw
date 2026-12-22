import { expect, test, type Page } from '@playwright/test';

type Counter = {
  display: { x: number; y: number; w: number; h: number };
  counterTill: Phaser.GameObjects.Image;
  counterGlass: Phaser.GameObjects.Graphics;
  shelfLayer: Phaser.GameObjects.Container;
};

async function openShop(page: Page, earned: number, upgrades: string[] = []) {
  await page.addInitScript(({ earned, upgrades }) => {
    if (localStorage.getItem('meowcaron.save.v1')) return;
    localStorage.setItem('meowcaron.lang', 'zh');
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, lastTick: Date.now(), upgrades,
      macarons: earned, totalEarned: earned, allTimeEarned: earned,
      sound: false, tutorial: ['pat', 'earn', 'hire', 'wake', 'pet', 'customer', 'panel'],
    }));
  }, { earned, upgrades });
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.debug?.scene());
}

test('the register and case unlock in order, charge once and multiply orders', async ({ page }) => {
  await openShop(page, 959);
  const register = page.locator('[data-upgrade="equip_front_checkout"]');
  const chilled = page.locator('[data-upgrade="equip_front_chilled"]');
  await expect(page.locator('#upgrades-hint')).toContainText('960');
  await expect(register).toHaveCount(0);
  const setEarned = (n: number) => page.evaluate(n => {
    const s = window.__mc!.ctrl.state;
    s.allTimeEarned = s.totalEarned = n;
    s.macarons = n - (s.upgrades.includes('equip_front_checkout') ? 2400 : 0);
  }, n);
  await setEarned(960);
  await expect(register).toHaveAccessibleName('收銀台');
  await expect(register).toHaveClass(/cant/);
  await setEarned(3119);
  await register.click();
  await page.waitForFunction(() => (window.__mc!.debug!.scene() as Counter).counterTill.visible);
  await expect(chilled).toHaveCount(0);
  expect(await page.evaluate(() => window.__mc!.ctrl.state.macarons)).toBe(719);
  await setEarned(3120);
  await expect(chilled).toHaveAccessibleName('冷藏展示櫃');
  await expect(chilled).toHaveClass(/cant/);
  // With no passive production the untiered order is the ten-pat floor.
  const orderFactor = () => page.evaluate(() => {
    const { ctrl } = window.__mc!;
    return ctrl.serveCustomer() / (10 * ctrl.clickValue());
  });
  expect(await orderFactor()).toBeCloseTo(1.25);
  await setEarned(10200);
  await chilled.click();
  await page.waitForFunction(() => (window.__mc!.debug!.scene() as Counter).counterGlass.visible);
  expect(await page.evaluate(() => window.__mc!.ctrl.state.macarons)).toBe(0);
  expect(await orderFactor()).toBeCloseTo(1.75);
  await setEarned(25000);
  expect(await page.evaluate(() => window.__mc!.ctrl.buyUpgrade('equip_front_chilled'))).toBe(false);
  await page.evaluate(() => window.__mc!.ctrl.save());
  await page.reload();
  await page.waitForFunction(() => (window.__mc?.debug?.scene() as Counter)?.counterGlass.visible);
  expect(await orderFactor()).toBeCloseTo(1.75);
  await page.evaluate(() => window.__mc!.ctrl.hardReset());
  await page.waitForFunction(() => {
    const c = window.__mc!.debug!.scene() as Counter;
    return !c.counterTill.visible && !c.counterGlass.visible && !c.shelfLayer.length;
  });
});

test('a packed counter keeps all four gift types and loose sweets after upgrading and resizing', async ({ page }, info) => {
  await openShop(page, 1e14, ['equip_box_t1', 'equip_box_t2', 'equip_box_t3']);
  expect(await page.evaluate(() => window.__mc!.ctrl.buyUpgrade('equip_front_chilled'))).toBe(false);
  await expect(page.locator('[data-upgrade="equip_front_chilled"]')).toHaveCount(0);
  await page.locator('[data-upgrade="equip_front_checkout"]').click();
  await page.locator('[data-upgrade="equip_front_chilled"]').click();
  await page.waitForFunction(() => (window.__mc!.debug!.scene() as Counter).counterGlass.visible);
  const check = async () => {
    const stock = await page.evaluate(() => {
      const { counterTill, display, counterGlass, shelfLayer } = window.__mc!.debug!.scene() as Counter;
      const items = shelfLayer.list as Phaser.GameObjects.Image[];
      let left = counterTill.x + counterTill.displayWidth / 2;
      return {
        inside: counterTill.visible && counterTill.displayWidth > 0 && counterGlass.depth > shelfLayer.depth &&
          items.every(it => {
            const clear = it.x - it.displayWidth / 2 >= left;
            left = it.x + it.displayWidth / 2;
            return clear && left <= display.x + display.w && it.scaleX === items[0].scaleX;
          }),
        loose: items.filter(it => it.texture.key.startsWith('mac_shelf_')).length,
        gifts: items.filter(it => it.texture.key.startsWith('gift_')).map(it => it.texture.key.slice(0, 7)),
      };
    });
    expect(stock.inside).toBe(true);
    expect(stock.loose).toBeGreaterThanOrEqual(2);
    expect(stock.gifts).toEqual(['gift_t0', 'gift_t1', 'gift_t2', 'gift_t3']);
  };
  await check();
  await page.screenshot({ path: info.outputPath('stock.png') });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.waitForFunction(() => (window.__mc!.debug!.scene() as Phaser.Scene).scale.width <= 320);
  await check();
});
