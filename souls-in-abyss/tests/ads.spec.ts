import { expect, test } from '@playwright/test';
import { newSave, SAVE_KEY } from '../src/game/state';

for (const watched of [true,false]) {
  test('offline gold is optional and only settles once, viewed='+watched, async ({page}) => {
    const save = newSave('A', 'human', 15);
    save.grown.str=500;
    save.grown.dex=500;
    save.lastSeen-=3600_000;
    await page.addInitScript(({save, key, watched}) => {
      const w = window as any;
      if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(save));
      localStorage.setItem('yore.lang',watched?'zh':'en');
      w.requests=0;
      w.yoreAds={
        available:()=>w.ready,
        reward:(_name:string, hooks:{pause():void;resume():void})=>new Promise(resolve=>{
          w.requests++;
          hooks.pause();
          w.finish=()=>{hooks.resume();resolve(watched)};
        })
      };
    },{save,key:SAVE_KEY,watched});
    await page.goto('/');
    await page.click('#recap-confirm');
    await page.click('.battle [data-k=log]');
    const btn=page.locator('.offline-offer');
    await expect(btn).toHaveCount(0);
    await page.evaluate(()=>{(window as any).ready=true; dispatchEvent(new Event('yore-ads-ready'));});
    await expect(btn).toBeVisible();
    const base=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).gold,SAVE_KEY);
    const bonus=Math.min(10_000,Math.floor(base/4));
    expect(bonus).toBeGreaterThan(0);
    await expect(btn).toContainText(String(bonus));
    await page.evaluate(()=>{(window as any).ready=false;dispatchEvent(new Event('yore-ads-ready'));});
    await expect(btn).toHaveCount(0);
    await page.evaluate(()=>{(window as any).ready=true;dispatchEvent(new Event('yore-ads-ready'));});
    const before=await btn.evaluate((b:HTMLButtonElement)=>{
      b.click();b.click();
      const g=(window as any).__game;
      return {gold:g.s.gold,t:g.s.counters.playSec};
    });
    await page.waitForTimeout(200);
    expect(await page.evaluate(()=>(window as any).__game.s.counters.playSec)).toBe(before.t);
    await page.evaluate(()=>(window as any).finish());
    await expect(btn).toHaveCount(0);
    await page.click('[data-a="view"][data-k="settings"]');
    await expect(page.locator('.v-settings a')).toHaveAttribute('href',watched?'/zh-TW/privacy#ads':'/privacy#ads');
    expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).gold,SAVE_KEY)).toBe(before.gold+(watched?bonus:0));
    expect(await page.evaluate(()=>(window as any).requests)).toBe(1);
    await page.evaluate(()=>dispatchEvent(new Event('yore-ads-ready')));
    await expect(btn).toHaveCount(0);
    await page.reload();
    await page.click('.battle [data-k=log]');
    await page.evaluate(()=>{(window as any).ready=true;dispatchEvent(new Event('yore-ads-ready'));});
    await expect(btn).toHaveCount(0);
  });
}
