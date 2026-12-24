import { expect, test } from '@playwright/test';
import { setRandom } from '../src/core/rng';
import { smithCost } from '../src/data/items';
import { smithPreview, upgrade } from '../src/game/actions';
import { Game } from '../src/game/engine';
import { makeItem } from '../src/game/loot';
import { newSave, SAVE_KEY } from '../src/game/state';

test.afterEach(() => setRandom(Math.random));

test('the current upgrade sets the failure penalty and the attempt always costs the quoted amount', () => {
  const g = new Game(newSave('A', 'human', 16));
  const it = g.s.equip.weapon!;
  setRandom(() => 0.999);
  for (const [plus, rate, result, after] of [
    [0, 1, 'ok', 1], [4, .7, 'fail', 4], [5, .6, 'drop', 4], [8, .3, 'drop', 7], [9, .2, 'break', undefined],
  ] as const) {
    it.plus = plus;
    g.s.gold = smithCost(it.ilvl, plus);
    expect(smithPreview(g, it)).toMatchObject({ target: plus + 1, chance: rate, cost: g.s.gold });
    expect(upgrade(g, it.uid)).toBe(result);
    expect(g.s.gold).toBe(0);
    expect(g.s.equip.weapon?.plus).toBe(after);
  }
});

test('dwarf bonus caps at 100%, insufficient funds and +10 block payment', () => {
  const g = new Game(newSave('B', 'dwarf', 16));
  const it = g.s.equip.weapon!;
  it.plus = 1;
  expect(smithPreview(g, it)?.chance).toBe(1);
  it.plus = 9;
  expect(smithPreview(g, it)?.chance).toBe(.25);
  const cost = smithCost(it.ilvl, 9);
  g.s.gold = cost - 1;
  expect(upgrade(g, it.uid)).toBe('none');
  expect(g.s.gold).toBe(cost - 1);
  g.s.gold = cost * 3;
  setRandom(() => .24);
  expect(upgrade(g, it.uid)).toBe('ok');
  expect(it.plus).toBe(10);
  expect(smithPreview(g, it)).toBeNull();
  expect(upgrade(g, it.uid)).toBe('none');
  expect(g.s.gold).toBe(cost * 2);
});

for (const lang of ['zh', 'en']) test(`smith shows the risk before paying, in both lists (${lang})`, async ({ page }) => {
  const s = newSave('A', 'human', 16);
  s.gold = 5000;
  s.equip.weapon!.plus = 4;
  for (const plus of [5, 8, 9, 10]) {
    const it = makeItem(s, plus === 9 ? 100 : 1, 0, 'legs', 'medium');
    it.plus = plus;
    s.bag.push(it);
  }
  await page.addInitScript(({ key, s, lang }) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem('yore.lang', lang);
  }, { key: SAVE_KEY, s, lang });
  await page.goto('/');
  await page.evaluate(() => { (window as any).__game.tick = () => {}; });
  await page.click('.nav [data-k=smith]');
  const view = page.locator('#view.v-smith');
  await expect(view.locator('th').first()).toHaveText(lang === 'zh' ? '目前強化等級' : 'Current upgrade');
  await expect(view.locator('tbody td:first-child')).toHaveText(['+0–+4', '+5–+8', '+9']);
  await expect(view.locator('tbody td:last-child')).toHaveText(lang === 'zh'
    ? ['等級不變', '降 1 級', '裝備消失'] : ['Keep the level', 'Lose one level', 'Item destroyed']);
  const rows = view.locator('.item');
  await expect(rows.locator('.plusn')).toHaveText(['+0 → +1', '+4 → +5', '+5 → +6', '+8 → +9', '+9 → +10', '+10']);
  await expect(rows.locator('.smith-odds > :first-child')).toHaveText([/100%/, /70%/, /60%/, /30%/, /20%/]);
  await expect(rows.locator('.smith-odds > :nth-child(2)')).toHaveText(lang === 'zh'
    ? ['失敗維持 +4', '失敗降至 +4', '失敗降至 +7', '失敗時裝備消失']
    : ['Stays at +4 on failure', 'Drops to +4 on failure', 'Drops to +7 on failure', 'Destroyed on failure']);
  const prices = rows.locator('[data-a=smith]');
  await expect(prices).toHaveText([s.equip.body!, s.equip.weapon!, ...s.bag.slice(0, 3)].map(it => '$' + smithCost(it.ilvl, it.plus)));
  await expect(prices.last()).toBeDisabled();
  await expect(rows.last().locator('button')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  expect(await view.locator('.item, .iname, .smith-odds, .rules, button').evaluateAll(nodes =>
    nodes.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent))).toEqual([]);
  await prices.first().click();
  await expect(page.locator('.tip')).toBeHidden();
  await expect(rows.first().locator('.plusn')).toHaveText('+1 → +2');
  await expect(rows.first().locator('.smith-odds')).toContainText('95%');
});
