import { expect, test } from '@playwright/test';
import { setLang } from '../src/core/i18n';
import { mulberry32, setRandom } from '../src/core/rng';
import { BAG_SIZE } from '../src/data/items';
import { COLLAPSE_SEC } from '../src/data/sanity';
import { COMBAT_STEP, Game } from '../src/game/engine';
import { makeItem, sellPrice } from '../src/game/loot';
import { newSave } from '../src/game/state';
import { xpNeed } from '../src/game/stats';

test.afterEach(() => {
  setRandom(Math.random);
  setLang('zh');
});

function fullBagFight(autoSell: number): Game {
  setRandom(() => 0); // a basic drop on the first kill
  const s = newSave('A', 'human', 14);
  s.autoSell = autoSell;
  const g = new Game(s);
  while (s.bag.length < BAG_SIZE) s.bag.push(makeItem(s, g.mon.lvl, 0));
  g.d.interval = COMBAT_STEP;
  g.d.atkMin = g.d.atkMax = g.mon.maxHp * 2;
  return g;
}

for (const lang of ['zh', 'en'] as const) {
  test(`full bag leaves the drop behind and keeps the combat rewards (${lang})`, () => {
    setLang(lang);
    const g = fullBagFight(0);
    const before = g.s.bag.slice();
    const logs: string[] = [];
    g.on(e => {
      if (e.t === 'log') logs.push(e.parts.map(p => typeof p === 'string' ? p : p.text).join(''));
    });
    g.tick(COMBAT_STEP);
    expect(g.s.bag).toEqual(before);
    expect(g.s.gold).toBeGreaterThan(0);
    expect(g.s.gold).toBe(g.loot.gold);
    expect(g.loot.xp).toBeGreaterThan(0);
    const kill = logs.find(line => line.includes('EXP'));
    expect(kill).toContain(lang === 'zh' ? '，但背包裝不下了。' : ', but your bag is full.');
    expect(kill).not.toMatch(/自動賣出|sold for/);
  });
}

test('the rarity filter can still sell a drop at capacity', () => {
  const g = fullBagFight(1);
  const result = g.fastForward(COMBAT_STEP);
  expect(result).toMatchObject({ kills: 1, items: 0, pickedUp: 0, autoSold: 1, missed: 0 });
  expect(result.gold).toBe(g.loot.gold + sellPrice(g.s.bag[0]));
  expect(g.s.bag).toHaveLength(BAG_SIZE);
});

test('a single offline run can span levels, fill the last slot, sell and miss drops', () => {
  setRandom(mulberry32(77));
  const s = newSave('B', 'human', 15);
  s.lvl = 2;
  s.xp = xpNeed(s.lvl) - .25;
  s.gold = 100;
  s.grown.str = 500;
  s.autoSell = 1;
  while (s.bag.length < BAG_SIZE - 1) s.bag.push(makeItem(s, 1, 0));
  const g = new Game(s);
  const result = g.fastForward(3600);
  expect(result).toMatchObject({
    levelFrom: 2, levelTo: s.lvl, xpLv: s.lvl - 2, kills: s.counters.kills,
    gold: s.gold - 100, pickedUp: 1, items: 1, autoSold: g.loot.items[0],
  });
  expect(result.xpLv).toBeGreaterThan(1);
  expect(result.ageFrom).toBe(15);
  expect(result.ageTo).toBe(18);
  expect(result.ap).toBe(s.ap - 5);
  expect(result.byRarity).toEqual(g.loot.items);
  expect(result.byRarity.reduce((sum, n) => sum + n, 0)).toBe(result.pickedUp + result.autoSold + result.missed);
  expect(result.xp).toBeCloseTo(g.loot.xp, 6);
  expect(result.autoSold).toBeGreaterThan(0);
  expect(result.missed).toBeGreaterThan(0);
  expect(result.missed + result.pickedUp).toBe(g.loot.items.slice(1).reduce((a, b) => a + b, 0));
  expect(s.bag).toHaveLength(BAG_SIZE);
  expect(g.fastForward(0)).toMatchObject({
    levelFrom: s.lvl, levelTo: s.lvl, xp: 0, gold: 0, kills: 0, pickedUp: 0, autoSold: 0, missed: 0,
  });
});

test('a collapse reports net EXP and bag losses separately from missed drops', () => {
  setRandom(() => .5);
  const s = newSave('C', 'human', 15);
  s.area = 'abyss';
  s.san = 1;
  s.lvl = 3;
  s.gold = 100;
  for (let i = 0; i < 10; i++) s.bag.push(makeItem(s, 1, 0));
  const g = new Game(s);
  g.hp = 1;
  g.tick(g.mon.interval * .3);
  expect(g.collapsing).toBe(true);
  const result = g.fastForward(COLLAPSE_SEC + .1);
  expect(result).toMatchObject({
    levelFrom: 3, levelTo: 2, xpLv: -1, xp: -Math.floor((xpNeed(1) + xpNeed(2)) * .4),
    gold: -40, items: -4, pickedUp: 0, autoSold: 0, missed: 0,
  });
});
