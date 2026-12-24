import { expect, test } from '@playwright/test';
import { mulberry32, setRandom } from '../src/core/rng';
import { AREAS, areaOf } from '../src/data/areas';
import { goArea } from '../src/game/actions';
import { Game } from '../src/game/engine';
import { makeMonster, difficulty } from '../src/game/monsters';
import { canRecruit } from '../src/game/recruitment';
import { newSave, SAVE_KEY } from '../src/game/state';

test.afterEach(() => setRandom(Math.random));

test('guardians live in one habitat and carry wounds, identity and affinity across defeat, travel and saves', () => {
  expect(AREAS.map(a => a.mons.filter(d => d.boss).length)).toEqual([0,1,1,1,1,1,1,1]);
  const wild = areaOf('nest').mons.find(d => d.key === 'griffon')!;
  const local = areaOf('ruins').mons.find(d => d.key === 'griffon')!;
  expect(wild.boss).toBeFalsy();
  expect(local.boss).toBe(true);
  expect(makeMonster(local, 55).hp).toBeGreaterThan(makeMonster(wild, 55).hp);
  expect(difficulty(1000, 10).name.zh).not.toMatch(/頭目/);

  setRandom(() => 0); // first encounter in the ruins is a friendly griffon
  const g = new Game(newSave('A','human',15));
  g.s.fieldbook.griffon = {fights: 3, dyes: ['sage']};
  goArea(g, 'ruins');
  expect(g.mon.label).toBe('friendly');
  g.hp = 1;
  g.d.interval = .08;
  g.tick(.6); // strike, then die to the first reply
  expect(g.s.counters.deaths).toBe(1);
  expect(g.mon.hp).toBeLessThan(g.mon.maxHp);
  const wounded = { ...g.s.bosses.ruins! };
  expect(wounded).toEqual({key:'griffon', hp:g.mon.hp, lvl:g.mon.lvl, dye:g.mon.dye, friendly:true, losses:1});
  g.tick(5);
  goArea(g,'meadow');
  g.setSan(100); g.tick(.05); // let the last madness roll expire on safe ground
  const next = new Game(JSON.parse(JSON.stringify(g.s)));
  setRandom(() => .08); // picks the same species, would reroll it hostile
  goArea(next,'ruins');
  expect(next.mon).toMatchObject({hp:wounded.hp, lvl:wounded.lvl, dye:wounded.dye, label:'friendly'});
  setRandom(() => 0);
  next.d.interval = .01;
  next.d.atkMin = next.d.atkMax = next.mon.maxHp * 2;
  next.tick(.02);
  expect(next.s.bosses.ruins).toBeUndefined();
  expect(next.s.pets[0]).toMatchObject({ key:'griffy', boss:true, dye:wounded.dye });
  expect(next.s.chronicle.map(e => e.kind)).toEqual(['arrival','arrival','victory','companion']);
  next.tick(1);
  expect(next.mon.hp).toBe(next.mon.maxHp);
  expect(next.s.bosses.ruins?.losses).toBe(0);
});

test('seeing a species through fog alone is insufficient, and even a first eligible pal can refuse', () => {
  const g = new Game(newSave('B','elf',12));
  g.s.fieldbook.griffon = {fights:3,dyes:[]};
  setRandom(() => 0);
  goArea(g,'ruins');
  expect(g.fog).toBeGreaterThan(0);
  expect(canRecruit(g.s,'griffon')).toBe(false);
  expect(g.mon.label).toBeUndefined();
  g.d.cp = g.mon.cp;
  g.tick(.01);
  expect(g.mon.label).toBe('friendly');
  setRandom(() => .96);
  g.d.interval = .01;
  g.d.atkMin = g.d.atkMax = g.mon.maxHp * 2;
  g.tick(.02);
  expect(g.s.counters.kills).toBe(1);
  expect(g.s.pets).toHaveLength(0);
});

test('offline fights honour filters, book counts, and first-event deduplication', () => {
  setRandom(mulberry32(77));
  const s = newSave('C','human',15);
  s.grown.str = 500;
  s.palFilters.mode = 'off';
  const g = new Game(s);
  const result = g.fastForward(3600);
  expect(result.kills).toBeGreaterThan(100);
  expect(result.gold).toBeGreaterThan(0);
  expect(s.pets).toHaveLength(0);
  expect(s.chronicle.filter(e=>e.kind === 'victory')).toHaveLength(3);
  s.palFilters.mode = 'species';
  g.fastForward(3600);
  expect(s.pets).toHaveLength(1);
  expect(s.chronicle.filter(e=>e.kind === 'companion')).toHaveLength(1);
  expect(Object.values(s.fieldbook).reduce((n,e)=>n+e.fights,0)).toBe(s.counters.kills+s.counters.deaths);
});

test('show boss and pal side by side, remember filter changes on reload', async ({page}, info) => {
  const s = newSave('靜', 'human', 15);
  s.area = 'ruins'; s.visited!.push('ruins');
  s.fieldbook.griffon = {fights:4,dyes:['blue']};
  s.bosses.ruins = { key:'griffon', lvl:56, hp:1400, friendly:true, losses:1, dye:'blue' };
  s.grown.str = 1600; s.grown.will = 300;
  await page.addInitScript(({key,s}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(s));
    localStorage.setItem('yore.lang','zh');
  }, {key: SAVE_KEY,s});
  await page.goto('/');
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.tick = () => {};
    for (let i=0; i<600 && !g.mon.def.boss; i++) g.newMonster();
  });
  await expect(page.locator('#m-boss')).toBeVisible();
  await expect(page.locator('#m-pal')).toBeVisible();
  await expect(page.locator('#m-name')).toContainText('獅鷲');
  await page.click('.nav [data-k="pets"]');
  await page.click('[data-a="palFilters"]');
  await page.click('[data-a="palMode"][data-k="species"]');
  await page.click('[data-a="palToggle"][data-k="healers"]');
  if (process.env.P0_SHOTS) {
    await page.waitForTimeout(800);
    await page.screenshot({ path: process.env.P0_SHOTS + '/' + info.project.name + '.png', fullPage:true });
  }
  await page.reload();
  await page.click('.nav [data-k="pets"]');
  await page.click('[data-a="palFilters"]');
  await expect(page.locator('[data-a="palMode"][data-k="species"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-a="palToggle"][data-k="healers"]')).toHaveAttribute('aria-pressed','true');
});

test('v9 keeps the known colours and party, starts the timeline in the current area and upgrades only once', async ({page}) => {
  const old: any = newSave('暮', 'human', 16);
  old.v = 9;
  old.area = 'forest';
  old.visited.push('forest');
  old.fieldbook = {walkshroom:{fights:11,dyes:['rose','cream']}};
  old.pets = [{key:'owl',dye:'rose',lvl:9,uid:old.nextUid++,bond:1,xp:3,bondT:100,skillIds:['thorn','moonwell']}];
  old.activePet = old.pets[0].uid;
  delete old.chronicle; delete old.bosses; delete old.palFilters;
  await page.addInitScript(({key,old}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(old));
  }, {key:SAVE_KEY,old});
  await page.goto('/');
  await page.reload();
  const data = await page.evaluate(() => {
    const s = (window as any).__game.s;
    return { v:s.v, mode:s.palFilters.mode, owl:s.fieldbook.walkshroom, pal:s.pets[0], active:s.activePet,
      arrivals:s.chronicle.filter((e:any) => e.kind === 'arrival') };
  });
  expect(data).toMatchObject({ v:10, mode:'dye', owl:old.fieldbook.walkshroom,
    pal:{uid:old.activePet,dye:'rose',skillIds:['thorn','moonwell']}, active:old.activePet,
    arrivals:[{key:'forest',life:0,age:16}] });
});
