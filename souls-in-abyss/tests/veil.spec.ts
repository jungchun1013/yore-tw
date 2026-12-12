import { test, expect } from '@playwright/test';
import { NAMES } from '../src/data/items';
import { pixels } from '../src/ui/icons';
import { itemIconKey } from '../src/ui/item-icons';
import { fogHealth, fogLevel } from '../src/game/veil';
import type { Kind, Weight } from '../src/game/types';
import { PET_SKILLS, rollPetSkills } from '../src/data/pet-skills';
import { Game } from '../src/game/engine';
import { newSave } from '../src/game/state';
import { setRandom } from '../src/core/rng';

test('each named piece has unique native grid art', () => {
  const pictures = new Set<string>();
  for (const [group, names] of Object.entries(NAMES)) {
    const [kind,weight] = group.split('.') as [Kind, Weight?];
    names.forEach((label,name) => {
      const px = pixels(itemIconKey({kind,weight,name}));
      const picture = JSON.stringify(px.slice().sort((a,b)=>a.y-b.y || a.x-b.x));
      expect(px.length,label.zh).toBeGreaterThan(20);
      expect(pictures.has(picture),label.zh).toBe(false);
      pictures.add(picture);
    });
  }
  expect(pictures.size).toBe(100);
});

test('fog masks only stronger opponents and clears without touching their HP', async ({page}) => {
  expect([.05,1,1.99,2,4,9.99,10,19.99,20,100].map(x=>fogLevel(100*x,100))).toEqual([0,0,0,1,2,2,3,3,4,4]);
  expect(fogHealth(1,.33)).toBe(.5);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('yore.lang','zh'));
  await page.goto('/'); await page.click('#t-play'); await page.click('.intro'); await page.click('#c-go');
  await page.evaluate(()=>{
    const g=(window as any).__game;
    g.tick=()=>{};
    Object.assign(g.mon,{name:{zh:'秘密名字',en:'Secret'},cp:20*g.d.cp,hp:33,maxHp:100,label:'friendly'});
    g.say('{0} {1}',[g.monPart(),g.damagePart(1234567)]);
  });
  await expect(page.locator('#m-name')).toHaveText('■■■');
  const stage=page.locator('canvas.scene');
  const frames=new Set<string>();
  for (const ratio of [1,2,4,10,20]) {
    await page.evaluate(r=>{const g=(window as any).__game;g.mon.cp=g.d.cp*r;},ratio);
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    frames.add(await stage.evaluate(el=>(el as HTMLCanvasElement).toDataURL()));
  }
  expect(frames.size).toBe(5);
  await expect(page.locator('#m-label')).toBeEmpty();
  await expect(page.locator('#m-pal')).toBeVisible();
  await expect(page.locator('#m-cp')).toHaveText('■■■');
  await expect(page.locator('#m-hp')).toHaveClass(/obscured/);
  await expect(page.locator('#log')).toContainText('■■■ ■■■');
  await expect(page.locator('#log')).not.toContainText('1234567');
  await page.evaluate(()=>{const g=(window as any).__game; g.mon.cp=g.d.cp;});
  await expect(page.locator('#m-name')).toHaveText('秘密名字');
  await expect(page.locator('#m-label')).toHaveText('友善的');
  await expect(page.locator('#m-hp')).not.toHaveClass(/obscured/);
  await page.evaluate(()=>{(window as any).__game.mon.label=undefined;});
  await expect(page.locator('#m-pal')).toBeHidden();
  expect(await page.locator('#m-hp').evaluate(el=>el.style.width)).toBe('33%');
});

test('pal spells unlock, respect individual toggles, cooldown, random casting and MP', async ({page})=>{
  expect(PET_SKILLS.length).toBe(8); expect(new Set(rollPetSkills()).size).toBe(2);
  await page.goto('/'); await page.click('#t-play'); await page.click('.intro'); await page.click('#c-go');
  const history=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.befriend('owl'); g.befriend('bloom');
    const owl=g.s.pets[0], bloom=g.s.pets[1];
    owl.skillIds=['starfall','moonwell']; bloom.skillIds=['blossom','thorn']; g.s.activePet=owl.uid; g.refresh(); g.tick(.01);
    g.mon.hp=1e8; g.mon.armor=1e6; g.tick=()=>{};
    const actions:string[]=[];
    g.on((e:any)=>{if(e.t==='hit') actions.push(e.skill||'hit'); if(e.t==='heal') actions.push(e.target||'hero');});
    g.petAttack(); g.petAttack();
    const spend=g.petMp/g.petMaxMp;
    g.s.counters.playSec+=21; g.petMp=0; g.petAttack();
    owl.lvl=10; g.hp=g.d.hp*.3; g.petHp=g.petMaxHp*.4; g.petMp=g.petMaxMp; owl.disabledSkills=['starfall'];
    g.petAttack();
    const restored=[g.hp/g.d.hp,g.petHp/g.petMaxHp];
    g.s.counters.playSec+=21; owl.disabledSkills=[]; g.petMp=g.petMaxMp*.2; g.hp=g.d.hp; g.petHp=g.petMaxHp; g.petAttack();
    bloom.lvl=1;
    return {actions,spend,restored};
  });
  expect(history.actions).toEqual(['starfall','hit','hit','hero','pet','starfall']);
  expect(history.spend).toBeCloseTo(.88);
  expect(history.restored[0]).toBeCloseTo(.44);
  expect(history.restored[1]).toBeCloseTo(.54);
  await page.click('.nav [data-k="pets"]');
  await expect(page.locator('[data-k="thorn"]')).toBeDisabled();
  const toggle=page.locator('[data-k="starfall"]');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed','false');
  expect(await page.evaluate(()=>{const g=(window as any).__game;g.petMp=g.petMaxMp;g.petAttack();return g.petMp/g.petMaxMp;})).toBe(1);
  await page.reload();
  await page.waitForFunction(()=>!!(window as any).__game);
  expect(await page.evaluate(()=>{const p=(window as any).__game.s.pets[0];return [p.skillIds,p.disabledSkills];})).toEqual([['starfall','moonwell'],['starfall']]);
});

// Seed the next draw directly so both outcomes are checked without a probabilistic assertion.

test('same wounded pal can roll either a heal or an attack and does not reserve MP',()=>{
  try {
    for(const [chance,mp,healed] of [[.05,100,false],[.95,100,true],[.1,12,false]] as const) {
      const game=new Game(newSave('Test','human',12));
      game.befriend('owl');
      const pal=game.s.pets[0];
      pal.lvl=10; pal.skillIds=['starfall','moonwell'];
      game.tick(0);
      game.hp=game.d.hp/2; game.petMp=game.petMaxMp*mp/100;
      game.mon.hp=1e7; game.mon.interval=1e6; game.d.interval=1e6;
      setRandom(()=>chance);
      game.tick(2.2);
      expect(game.hp>game.d.hp/2).toBe(healed);
      expect(game.mon.hp<1e7).toBe(!healed);
      expect(game.petMp/game.petMaxMp).toBeCloseTo(Math.min(1,mp/100+.022)-(healed ? .11 : .12));
    }
  } finally { setRandom(Math.random); }
});
