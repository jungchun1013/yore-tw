/* Run with node meowcaron/tests/h5-site.cjs after npm run site. No route is passed to the network. */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../dist-site');
const host = 'https://yore-tw.com';
const sdkHost = 'https://pagead2.googlesyndication.com';
const key = 'yore.advertising.v1';
const sdk = `(() => {
  const queue = window.adsbygoogle = window.adsbygoogle || [];
  const mock = window.h5Mock = { calls: [], starts: 0 };
  function submit(o) {
    if (o.onReady) { mock.ready = () => o.onReady(); return; }
    if (!o.type) return;
    mock.calls.push([o.type, o.name]);
    mock.offer = () => o.beforeReward(() => { mock.starts++; o.beforeAd(); });
    mock.finish = result => {
      if (result === 'viewed') { o.adViewed(); o.adViewed(); }
      if (result === 'dismissed') o.adDismissed();
      if (result !== 'noAdPreloaded') o.afterAd();
      o.adBreakDone({breakStatus:result});
      o.adBreakDone({breakStatus:result});
    };
  }
  queue.forEach(submit);
  queue.push = submit;
})();`;
async function scenario(browser, label, opts, fn) {
  const {choice, eligible=true, offline=false, mobile=false, blocked=false} = opts;
  const context = await browser.newContext({
    serviceWorkers:'block', hasTouch:mobile, isMobile:mobile,
    viewport: mobile ? {width:390,height:844} : {width:1280,height:800}
  });
  const requests=[], errors=[];
  await context.route('**/*', route => {
    const u = new URL(route.request().url());
    requests.push(u);
    if (u.origin === sdkHost && u.pathname === '/pagead/js/adsbygoogle.js') {
      if(blocked) return route.abort();
      return route.fulfill({contentType:'application/javascript',
        headers:{'access-control-allow-origin':'*'},body:sdk});
    }
    if (u.origin === host) {
      if (u.pathname === '/api/ad-eligibility') return opts.regionError ? route.abort() : route.fulfill({json:{eligible}});
      const file = path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
      if (file.startsWith(root+path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({path:file});
    }
    errors.push('Blocked unexpected request '+u.href);
    return route.abort();
  });
  const p = await context.newPage();
  p.setDefaultTimeout(9500);
  p.on('pageerror', e=>errors.push(e.message));
  const google = ()=>requests.filter(u=>u.origin===sdkHost);
  const regions = ()=>requests.filter(u=>u.pathname==='/api/ad-eligibility');
  await p.addInitScript(({key,choice,offline,mobile})=>{
    if (sessionStorage.seeded) return;
    sessionStorage.seeded='1';
    if(choice) localStorage.setItem(key, choice);
    localStorage.setItem('meowcaron.lang',mobile?'zh':'en');
    localStorage.setItem('meowcaron.save.v1',JSON.stringify({
      version:1,sound:false,lastTick:Date.now(),tutorial:['pat','earn','hire','pet','customer','wake'],
      pendingOffline:offline?{amount:120,seconds:600,capped:false}:null
    }));
  }, {key,choice,offline,mobile});
  try {
    await p.goto(host+'/meowcaron/');
    await p.waitForFunction(()=>!!window.__mc?.hero && !!window.yoreAds);
    assert.equal(await p.locator('script[data-mode="live"][data-game="meowcaron"]').count(),1);
    assert.equal(await p.evaluate(()=>window.__mc.ctrl.platform.name),'adsense');
    const ready = async () => {
      await p.waitForFunction(()=>!!window.h5Mock?.ready);
      assert(regions().length>0);
      assert.equal(google().length,1);
      assert.equal(google()[0].searchParams.get('client'),'ca-pub-2972514108022599');
      assert.equal(await p.locator('[data-adbreak-test]').count(),0);
      assert.equal(await p.evaluate(()=>window.yoreAds.available()),false);
      assert.deepEqual(await p.evaluate(()=>window.h5Mock.calls),[]);
      await p.evaluate(()=>window.h5Mock.ready());
      await p.waitForFunction(()=>window.yoreAds.available() && !!window.h5Mock.offer);
      assert.equal(await p.locator(offline?'#btn-offline-double':'#btn-rush').isVisible(),false);
      assert.equal(await p.evaluate(()=>window.h5Mock.starts),0);
    };
    await fn(p,{ready,google,regions});
    assert.deepEqual(errors,[]);
    console.log('PASS',label);
  } catch(e) {
    console.error('FAILED',label,errors,await p.locator('body').innerText({timeout:1200}).catch(()=>'')); throw e;
  } finally { await context.close(); }
}
async function withdraw(p) {
  await p.evaluate(k=>{
    const oldValue=localStorage.getItem(k);
    localStorage.setItem(k,'no');
    window.dispatchEvent(new StorageEvent('storage',{key:k,newValue:'no',oldValue,storageArea:localStorage}));
  },key);
  await p.waitForFunction(()=>!window.yoreAds.available());
}
async function play(p,id,name,result) {
  const b=p.locator(id);
  await p.waitForFunction(()=>!!window.h5Mock.finish);
  const calls=await p.evaluate(()=>window.h5Mock.calls);
  assert.deepEqual(calls,[['reward',name]]);
  if(result!=='noAdPreloaded') {
    await p.evaluate(()=>{window.h5Mock.offer();window.h5Mock.offer()});
    await b.waitFor();
    assert.equal(await p.evaluate(()=>window.h5Mock.starts),0);
    await b.evaluate(button=>{button.click();button.click()});
    assert.equal(await p.evaluate(()=>window.h5Mock.starts),1);
    await p.waitForFunction(()=>document.querySelector('#app').inert);
    const playMs=await p.evaluate(()=>window.__mc.ctrl.state.playTimeMs);
    await p.waitForTimeout(250);
    assert.equal(await p.evaluate(()=>window.__mc.ctrl.state.playTimeMs),playMs);
  }
  await p.evaluate(r=>window.h5Mock.finish(r),result);
  if(result==='noAdPreloaded'){
    assert.equal(await b.isVisible(),false);
    assert.equal(await p.evaluate(()=>window.h5Mock.starts),0);
    await p.locator('#btn-offline-claim').click();
  }
  await p.waitForFunction(()=>!window.__mc.ctrl.adInFlight && !document.querySelector('#app').inert);
  const time=await p.evaluate(()=>window.__mc.ctrl.state.playTimeMs);
  await p.waitForFunction(t=>window.__mc.ctrl.state.playTimeMs>t,time);
}
async function main() {
  const {eligible}=await import('../../worker/ad-regions.mjs');
  for (const country of ['DE','GB','CH','NO','XX',undefined]) assert(!eligible({country}));
  assert(eligible({country:'TW'}));
  assert(!eligible({country:'TW',isEUCountry:'1'}));
  const browser=await chromium.launch({headless:true});
  try {
    await scenario(browser,'first visit, consent, SDK readiness, withdrawal, no automatic ad', {mobile:true}, async(p,{ready,google})=>{
      const offer=p.locator('#btn-ad-preferences');
      await offer.waitFor();
      assert.equal(google().length,0);
      await offer.tap();
      const yes=p.locator('#modal-root [data-ad-choice="yes"]');
      await yes.waitFor();
      assert(await p.locator('#modal-root [data-ad-choice="no"]').isVisible());
      assert.equal(google().length,0);
      await yes.tap();
      await ready();
      await p.evaluate(()=>window.h5Mock.offer());
      await p.locator('#btn-rush').waitFor();
      assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'yes');
      await withdraw(p);
      await p.locator('#btn-rush').waitFor({state:'hidden'});
      assert.equal(await p.evaluate(()=>window.h5Mock.starts),0);
      assert.deepEqual(await p.evaluate(()=>window.h5Mock.calls),[['reward','catnip_rush']]);
    });
    await scenario(browser,'decline does not load Google',{},async(p,{google})=>{
      await p.locator('#btn-ad-preferences').click();
      await p.locator('#modal-root [data-ad-choice="no"]').click();
      await p.waitForFunction(k=>localStorage.getItem(k)==='no',key);
      assert.equal(await p.evaluate(()=>window.yoreAds.available()),false);
      assert.equal(google().length,0);
    });
    await scenario(browser,'disabled region and standard offline claim',{choice:'yes',eligible:false,offline:true},async(p,{google,regions})=>{
      await p.waitForLoadState('networkidle');
      assert(regions().length>0);
      assert.equal(google().length,0);
      assert.equal(await p.evaluate(()=>window.yoreAds.unavailableReason()),'region');
      assert.match(await p.locator('#offline-ad-status').innerText(),/network region/);
      assert.equal(await p.locator('#btn-offline-double').isVisible(),false);
      await p.locator('#btn-offline-claim').click();
      await p.waitForFunction(()=>window.__mc.ctrl.state.macarons===120);
      assert.equal(await p.locator('#btn-rush').isVisible(),false);
    });
    await scenario(browser,'failed eligibility request is distinct from a restricted region',{choice:'yes',regionError:true},async(p,{google})=>{
      await p.waitForFunction(()=>window.yoreAds.status()==='unavailable');
      assert.equal(await p.evaluate(()=>window.yoreAds.unavailableReason()),'regionCheck');
      await p.locator('#btn-settings').click();
      await p.locator('#settings-ad-status').waitFor();
      assert.match(await p.locator('#settings-ad-status').innerText(),/check ad availability/);
      assert.equal(google().length,0);
    });
    await scenario(browser,'blocked SDK still offers the full free offline claim',{offline:true,blocked:true}, async(p,{google})=>{
      await p.locator('#btn-offline-preferences').click();
      assert.equal(google().length,0);
      await p.locator('[data-ad-choice="yes"]').click();
      await p.waitForFunction(()=>window.yoreAds.status()==='unavailable');
      assert.equal(google().length,1);
      assert.equal(await p.evaluate(()=>window.yoreAds.unavailableReason()),'sdkLoad');
      await p.locator('#offline-ad-status').waitFor();
      assert.match(await p.locator('#offline-ad-status').innerText(),/ad script failed/);
      await p.locator('#btn-offline-claim').click();
      await p.waitForFunction(()=>window.__mc.ctrl.state.macarons===120);
      await p.locator('#btn-rush').waitFor({state:'hidden'});
    });
    for (const result of ['viewed','dismissed','noAdPreloaded']) {
      await scenario(browser,'offline '+result+' and duplicate callbacks',{choice:'yes',offline:true,mobile:result==='viewed'},async(p,{ready})=>{
        assert(await p.locator('#btn-offline-claim').isVisible());
        await ready();
        await play(p,'#btn-offline-double','offline_double',result);
        const expected=result==='viewed'?240:120;
        const out=await p.evaluate(()=>[window.__mc.ctrl.state.macarons,window.__mc.ctrl.pendingOffline,JSON.parse(localStorage.getItem('meowcaron.save.v1')).macarons]);
        assert.deepEqual(out,[expected,null,expected]);
        if(result==='viewed')assert.equal(await p.locator('#btn-rush').isVisible(),false);
      });
    }
    for(const reason of ['noAdPreloaded','frequencyCapped','notReady','error','timeout']) {
      await scenario(browser,'no false offer on '+reason,{choice:'yes'},async(p,{ready})=>{
        await ready();
        await p.evaluate(r=>window.h5Mock.finish(r),reason);
        await p.waitForTimeout(550);
        assert.equal(await p.evaluate(()=>window.yoreAds.lastBreakStatus()),reason);
        assert.equal(await p.locator('#btn-rush').isVisible(),false);
        assert.deepEqual(await p.evaluate(()=>[window.h5Mock.starts,window.h5Mock.calls.length,window.__mc.ctrl.boostActive()]),[0,1,false]);
      });
    }
    for (const result of ['viewed','dismissed']) {
      await scenario(browser,'rush '+result+' and pause/resume',{choice:'yes'},async(p,{ready})=>{
        await ready();
        await play(p,'#btn-rush','catnip_rush',result);
        const boost=await p.evaluate(()=>{const c=window.__mc.ctrl;return [c.boostActive(),c.boostLeftMs(),c.state.boostMult,c.state.rushReadyAt-c.now()]});
        assert.equal(boost[0],result==='viewed');
        if(boost[0]) {
          assert(boost[1]>110000&&boost[1]<=120000);
          assert.equal(boost[2],2);
          assert(boost[3]>590000&&boost[3]<=600000);
        }
      });
    }
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1});
