import { test, expect, type Page } from '@playwright/test';
import { newSave, OFFLINE_CAP, SAVE_KEY } from '../src/game/state';
import { PRIMARY, type Save } from '../src/game/types';
import { BAG_SIZE } from '../src/data/items';
import { makeItem } from '../src/game/loot';
import { PALETTE } from '../src/ui/icons';

async function load(page: Page, s: Save, lang = 'zh', away = 0) {
  await page.addInitScript(({ s, lang, away, key }) => {
    if (localStorage.getItem(key)) return;
    s.lastSeen = Date.now() - away * 1000;
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem('yore.lang', lang);
  }, { s, lang, away, key: SAVE_KEY });
  await page.goto('/');
  await expect(page.locator('#sheet')).toBeVisible();
  await page.evaluate(() => {
    (window as any).__game.tick = () => {};
    return document.fonts.ready;
  });
}
const image = async (page: Page, name: string) => {
  if (process.env.RETURN_SHOTS) await page.screenshot({ scale: 'css', path: process.env.RETURN_SHOTS + '/' + name + '.png' });
};

test('intro supports keyboard skip and the note below Rebirth changes on the twentieth birthday', async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem('yore.lang', 'zh'));
  await page.goto('/');
  await page.click('#t-play');
  await expect(page.locator('.intro-next')).toBeVisible();
  await page.keyboard.press('Enter');
  await page.click('#c-go');
  await expect(page.locator('.age-line')).not.toContainText('轉生');
  await expect(page.locator('.rebirth-button + #age-hint')).toHaveText('滿 20 歲可轉生');
  const button = page.locator('[data-a=previewRebirth]');
  await expect(button).toBeDisabled();
  await expect(button).toHaveAccessibleDescription('滿 20 歲可轉生');
  expect(await button.evaluate(btn => {
    const hint = btn.nextElementSibling!.getBoundingClientRect(), box = btn.getBoundingClientRect();
    return hint.top >= box.bottom && Math.abs((hint.left + hint.right) - (box.left + box.right)) < 2;
  })).toBe(true);
  await expect(page.locator('#rebirth-keep, #journey')).toHaveCount(0);
  const face = () => button.evaluate(el => getComputedStyle(el, '::after').backgroundColor);
  const grey = await face();
  expect(grey).not.toBe('rgba(0, 0, 0, 0)');
  await expect(button).toHaveCSS('filter', 'none');
  await image(page, info.project.name + '-young');
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.s.age = 19;
    g.s.ageT = 1199.99;
    g.tick(0.05);
  });
  await expect(button).toBeEnabled();
  await expect(page.locator('#age-hint')).toHaveCount(0);
  await expect(page.locator('.age-line')).not.toContainText('轉生');
  await expect(page.locator('.rebirth-button + #rebirth-keep')).toHaveText('轉生會保留裝備、夥伴、金幣、技能、技能點、稱號與手記，以及本世成長的 10%。');
  expect(await page.locator('#sheet, #rebirth-keep').evaluateAll(nodes =>
    nodes.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true);
  await expect(page.locator('.game')).not.toContainText('深淵的呼喚');
  await expect(page.locator('#journey')).toHaveCount(0);
  const colors = await button.evaluate(btn => {
    const css = getComputedStyle(btn);
    return ['--rim', '--face', '--lit'].map(key => css.getPropertyValue(key).trim());
  });
  expect(colors).toEqual([PALETTE.P, PALETTE.p, PALETTE.L]);
  await expect(page.locator('#rebirth-keep')).toHaveCSS('color', await button.evaluate(btn => getComputedStyle(btn, '::before').backgroundColor));
  expect(await face()).not.toBe(grey);
  await expect(button).toHaveCSS('filter', /drop-shadow/);
  await image(page, info.project.name + '-adult');
});

test('the sheet button previews the actual next life, changes nothing on back and keeps the footer visible', async ({page}, info) => {
  const s = newSave('曦光', 'human', 20);
  s.counters.rebirths = 4;
  s.grown = {str:20, dex:11.25, int:0.25, will:12.5, luk:0};
  s.legacy = {str:1.5, dex:2, int:1.025, will:0, luk:0};
  s.offers = [['fortune','chain'],['blood','poor'],['blade','brittle']];
  s.lvl = 14;
  s.equip.body!.affixes = [{key:'dex',add:5}];
  await load(page, s);
  const open = page.locator('[data-a=previewRebirth]');
  await expect(open).toHaveText('轉生');
  await expect(open).toHaveAccessibleDescription(/^轉生會保留.+10%。$/);
  await expect(page.locator('.age-line button')).toHaveCount(0);
  expect(await open.evaluate(btn => {
    const age = document.querySelector('.age-line')!;
    const col = age.parentElement!;
    const keep = col.querySelector('#rebirth-keep')!;
    return btn.nextElementSibling === keep && btn.previousElementSibling!.textContent!.includes('金幣')
      && btn.getBoundingClientRect().top >= btn.previousElementSibling!.getBoundingClientRect().bottom
      && keep.getBoundingClientRect().top >= btn.getBoundingClientRect().bottom;
  })).toBe(true);
  await open.focus();
  await page.evaluate(() => { (window as any).__game.s.ageT = 2; });
  await expect(page.locator('#birthday')).toHaveText('19:58');
  await expect(open).toBeFocused();
  await page.keyboard.press('Enter');
  const go = page.locator('#rb-go');
  const values = (row: string) => page.locator('#rb-stats .rb-' + row + ' td');
  await expect(go).toBeInViewport({ ratio: 1 });
  await expect(values('gain')).toHaveText(['+2','+1.125','+0.025','+1.25','0']);
  await expect(values('prior')).toHaveText(['+1.5','+2','+1.025','0','0']);
  await page.click('[data-a=rbRace][data-k=giant]');
  await expect(values('base')).toHaveText(['34','15','11','23','12']);
  await page.click('[data-a=rbAge][data-k="16"]');
  await expect(values('gain').nth(2)).toHaveText('+0.025');
  await page.click('#rb-back');
  await expect(open).toBeFocused();
  const unchanged = await page.evaluate(() => (window as any).__game.s as Save);
  expect(unchanged.legacy).toEqual(s.legacy);
  expect(unchanged.counters.rebirths).toBe(4);
  expect(unchanged.pact).toBeNull();
  await open.click();
  await page.click('[data-a=rbRace][data-k=giant]');
  const toggle = page.locator('[data-a=rbToggle]');
  if (await toggle.isVisible()) await toggle.click();
  await page.click('[data-a=rbPact][data-k="0"]');
  await expect(go).toBeInViewport({ ratio: 1 });
  if (await toggle.isVisible()) await toggle.click();
  await expect(values('total').last()).toHaveText('24');
  // Simulate a gain while the player reads. The preview must stay live.
  await page.evaluate(() => { (window as any).__game.s.grown.str += 10; });
  await expect(values('gain').first()).toHaveText('+3');
  const base = (await values('base').allTextContents()).map(Number);
  const total = (await values('total').allTextContents()).map(Number);
  await image(page, info.project.name + '-legacy');
  await go.click();
  await expect(open).toBeDisabled();
  await expect(page.locator('.rebirth-button + #age-hint')).toHaveText('滿 20 歲可轉生');
  await expect(page.locator('#rebirth-keep')).toHaveCount(0);
  const after = await page.evaluate(() => {
    const g = (window as any).__game;
    return { s:g.s as Save, prim:g.d.prim };
  });
  expect(after.s.counters.rebirths).toBe(5);
  expect(after.s.lvl).toBe(1);
  expect(after.s.legacy.str).toBeCloseTo(4.5);
  expect(after.s.legacy.int).toBeCloseTo(1.05);
  expect(after.s.pact).toEqual(['fortune', 'chain']);
  expect(PRIMARY.map(k => Math.round(after.prim[k]))).toEqual(total);
  await expect(page.locator('#sheet .col').nth(1).locator('.kv .dim')).toHaveText(base.map(n => '(' + n + ')'));
  await page.reload();
  expect(await page.evaluate(() => (window as any).__game.s.legacy)).toEqual(after.s.legacy);
});

test('return receipt covers rewards, full bag and actual growth, without duplicate settlement', async ({page}, info) => {
  const s = newSave('暮星', 'human', 17);
  s.autoSell = 0;
  s.skills.smash = 1;
  while (s.bag.length < BAG_SIZE - 2) s.bag.push(makeItem(s, 1, 1, 'head', 'light'));
  await load(page, s, 'zh', 3601);
  const recap = page.getByRole('dialog', {name:'離線戰果'});
  const settled = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as Save, SAVE_KEY);
  await expect(recap).toBeInViewport({ratio:1});
  await expect(recap).toContainText('1 小時');
  await expect(recap).toContainText('年齡 17 → 20');
  await expect(recap).toContainText('技能點 +' + (settled.ap - s.ap));
  await expect(recap).toContainText('擊倒 ' + settled.counters.kills);
  await expect(recap).toContainText('死亡 ' + settled.counters.deaths);
  await expect(recap).toContainText('等級 1 → ' + settled.lvl);
  await expect(recap).toContainText('金幣 +' + Math.floor(settled.gold).toLocaleString('en-US'));
  await expect(recap).toContainText(/EXP \+[1-9]/);
  await expect(recap).toContainText('入包 2 件');
  await expect(recap).toContainText('自動賣出 0 件');
  await expect(recap).toContainText(/未能拾取 [1-9]/);
  await expect(page.locator('#log')).toContainText('未能拾取');
  const confirm = recap.getByRole('button', {name:'確認'});
  await expect(confirm).toBeFocused();
  expect(await recap.evaluate(el => el.matches(':modal'))).toBe(true);
  await page.keyboard.press('Escape');
  await page.mouse.click(3, 3);
  await expect(recap).toBeVisible();
  await image(page, info.project.name + '-recap');
  await confirm.click();
  await expect(page.locator('#recap')).toHaveCount(0);
  await expect(page.locator('.game')).toBeVisible();
  await expect(page.locator('#rebirth-keep')).toContainText('轉生會保留');
  await image(page, info.project.name + '-after');
  await page.click('[data-a=previewRebirth]');
  await expect(page.locator('.rb-prior')).toHaveCount(0);
  await expect(page.locator('#rb-go')).toBeInViewport({ratio:1});
  await image(page, info.project.name + '-rebirth');
  await page.click('#rb-back');
  await expect(recap).toBeHidden();
  await page.click('.nav [data-k=smith]');
  await expect(recap).toBeHidden();
  await page.reload();
  await expect(recap).toBeHidden();
  await page.click('.nav [data-k=journal]');
  await page.click('[data-a=journalMode][data-k=notes]');
  await expect(page.locator('#view')).toContainText('金幣下方的「轉生」');
  await expect(page.locator('#view')).toContainText('離線戰果');
});

test('one offline run shows the same growth, loot and full bag counts in both languages', async ({page}, info) => {
  const s = newSave('暮星', 'human', 17);
  s.skills.smash = 1;
  // Replay the exact same absence, including drop rolls, in both languages.
  await page.addInitScript(({s, key}) => {
    let seed = 42;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    Date.now = () => 1800000000000;
    s.lastSeen = Date.now() - 3 * 3600_000;
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem('yore.lang', location.search.slice(1));
  }, {s, key: SAVE_KEY});
  const dialog = page.locator('#recap[open]');
  const capture = async (lang: string) => {
    await page.goto('/?' + lang);
    await expect(dialog).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(dialog.locator('.recap-rarity span').first()).toBeVisible();
    await expect(dialog.locator('p.down')).toBeVisible();
    expect(await dialog.locator('.recap-body').evaluate(el =>
      el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await image(page, info.project.name + '-recap-' + lang);
    return (await dialog.innerText()).match(/[+-]?[\d,]+/g);
  };
  const zh = await capture('zh');
  expect(await capture('en')).toEqual(zh);
  await expect(dialog.locator('dt')).toHaveText([
    'Level', 'Age', 'EXP', 'Gold', 'Kills', 'Deaths', 'Skill points', 'Pals', 'Titles', 'Picked up', 'Auto-sold',
  ]);
  await expect(dialog.locator('.recap-loot')).toContainText(/Gear drops\s+\d+ items/);
  await expect(dialog.locator('.recap-gear dd')).toHaveText([/\d+ items/, /\d+ items/]);
  await expect(dialog.locator('p.down')).toHaveText(/Bag full\. Left \d+ items? behind\./);
  await page.setViewportSize({width:320,height:568});
  expect(await dialog.locator('.recap-gear div').evaluateAll(rows =>
    rows.every(row => row.clientHeight <= 24 && row.scrollWidth <= row.clientWidth))).toBe(true);
  await page.click('#recap-confirm');
  await expect(dialog).toHaveCount(0);
});

test('narrow or short English viewports keep the decision and pact choices accessible', async ({page}, info) => {
  const mobile = info.project.name === 'mobile';
  await page.setViewportSize(mobile ? {width:320,height:568} : {width:1024,height:740});
  await load(page, newSave('Dawn','elf',20), 'en');
  await expect(page.locator('.age-line')).not.toContainText('Rebirth');
  // The desktop canvas scales to 0.8 here. Chromium reports a fully visible button as 0.99999988.
  await expect(page.locator('[data-a=previewRebirth]')).toBeInViewport({ratio:0.999999});
  await expect(page.locator('#rebirth-keep')).toContainText('Rebirth keeps your gear');
  await expect(page.locator('#rebirth-keep')).toContainText('10%');
  await expect(page.locator('.game')).not.toContainText('The Abyss calls');
  expect(await page.locator('#sheet, #rebirth-keep').evaluateAll(nodes =>
    nodes.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true);
  if (mobile) {
    const stats = page.locator('#sheet .col').nth(1).locator('.kv');
    expect(await stats.evaluateAll(rows => rows.every(row => row.clientHeight <= 30 && row.scrollWidth <= row.clientWidth + 1))).toBe(true);
  }
  await image(page, info.project.name + '-en-age');
  await page.click('[data-a=previewRebirth]');
  await expect(page.locator('#rb-go')).toBeInViewport({ratio:1});
  await expect(page.locator('#rb-back')).toBeInViewport({ratio:1});
  await expect(page.locator('.rb-total')).toBeInViewport({ratio:1});
  await image(page, info.project.name + '-en');
  const fits = () => page.locator('.rb-scroll,.cfoot,.sttable').evaluateAll(rows=>rows.every(r=>r.scrollWidth<=r.clientWidth+1));
  expect(await fits()).toBe(true);
  const toggle = page.locator('[data-a=rbToggle]');
  if (await toggle.isVisible()) await toggle.click();
  await expect(page.locator('.pact.refuse')).toBeVisible();
  await expect(page.locator('#rb-go')).toBeInViewport({ratio:1});
  expect(await fits()).toBe(true);
  await page.click('#rb-back');
});

test('a hidden tab settles once on return, with no interruption for a short switch', async ({page}, info) => {
  const s = newSave('Dawn', 'human', 20);
  s.skills.smash = 1;
  await page.addInitScript(({s, key}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem('yore.lang', 'en');
    (window as any).yoreAds = { available: () => true };
  }, {s, key:SAVE_KEY});
  await page.goto('/');
  await expect(page.locator('#sheet')).toBeVisible();
  // Send both browser lifecycles for one absence. All combat and saves are real.
  const away = (sec: number) => page.evaluate(({sec, key}) => {
    const now = Date.now, start = now();
    const playTime = () => (window as any).__game.s.counters.playSec;
    const before = playTime();
    const visibility = (hidden: boolean) => {
      Object.defineProperty(document, 'hidden', {configurable:true, value:hidden});
      document.dispatchEvent(new Event('visibilitychange'));
    };
    try {
      Date.now = () => start;
      visibility(true);
      Date.now = () => start + sec * 500;
      window.dispatchEvent(new Event('pagehide'));
      const left = JSON.parse(localStorage.getItem(key)!).lastSeen;
      Date.now = () => start + sec * 1000;
      visibility(false);
      window.dispatchEvent(new Event('pageshow'));
      return {delta:playTime() - before, shifted:left - start};
    } finally {
      Date.now = now;
      Reflect.deleteProperty(document, 'hidden');
    }
  }, {sec, key:SAVE_KEY});
  const recap = page.locator('dialog#recap');
  expect((await away(60)).delta).toBeCloseTo(60);
  await expect(recap).toHaveCount(0);
  await page.click('[data-a=previewRebirth]');
  const long = await away(OFFLINE_CAP + 90);
  expect(long.shifted).toBe(0);
  expect(long.delta).toBeCloseTo(OFFLINE_CAP);
  await expect(recap).toHaveAccessibleName('Offline results');
  await expect(recap).toContainText('6h (cap)');
  await expect(recap).toContainText('Age 20 → 38');
  await expect(page.locator('.offline-offer')).toHaveCount(1);
  await page.setViewportSize({width:320,height:400});
  await expect(page.locator('#recap-confirm')).toBeInViewport({ratio:1});
  expect(await recap.locator('.recap-body').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await image(page, info.project.name + '-short-recap');
  expect((await away(1800)).delta).toBeCloseTo(1800);
  await expect(recap).toHaveCount(1);
  await expect(recap.locator('section')).toHaveCount(2);
  await expect(page.locator('.offline-offer')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(recap).toHaveCount(0);
  await expect(page.locator('.game')).toBeVisible();
  await expect(page.locator('#sheet')).toContainText('Dawn');
});

test('refresh before confirmation does not pay or show the settlement twice', async ({page}) => {
  const s = newSave('黎明', 'elf', 12);
  await load(page, s, 'zh', 1800);
  await expect(page.locator('#recap')).toBeVisible();
  const earned = await page.evaluate(() => (window as any).__game.s.gold);
  expect(earned).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator('#sheet')).toBeVisible();
  await expect(page.locator('#recap')).toHaveCount(0);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).gold, SAVE_KEY)).toBe(earned);
});
