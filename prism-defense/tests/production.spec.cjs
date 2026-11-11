const {test,expect}=require('@playwright/test');
const {clickCell}=require('./board-helper.cjs');
test('shipped static game loads its own font and supports real-time combat without test hooks',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await page.evaluate(()=>document.fonts.ready);
 expect(await page.evaluate(()=>window.__prism)).toBeUndefined();expect((await page.request.get('/fonts/Cubic_11.woff2')).ok()).toBe(true);expect((await page.request.get('/fonts/Cubic_11-OFL.txt')).ok()).toBe(true);
 await page.click('#begin');await expect(page.locator('#board')).toHaveAttribute('data-art','painted');const cv=page.locator('#board');await expect(cv).toHaveAttribute('data-projection','isometric');for(const[x,y]of[[3,2],[6,4],[10,7]])await clickCell(cv,x,y);
 await expect(page.locator('#cash')).toHaveText('65');await page.click('#next');await page.click('#speed');await page.click('#speed');await expect.poll(async()=>Number(await page.locator('#kills').innerText()),{timeout:15000}).toBeGreaterThan(0);await page.click('#pause');await expect(page.locator('#pause-label')).toBeVisible();expect(errors).toEqual([]);
});
