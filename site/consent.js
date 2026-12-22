// Analytics and advertising are separate opt-ins. Only the ad runtime can confirm region eligibility.
(() => {
  const key = 'yore.analytics';
  const zh = document.documentElement.lang.startsWith('zh');
  const status = document.getElementById('analytics-status');
  const buttons = document.querySelectorAll('[data-analytics]');
  let loaded = false, initialized = false, adSignal = 'denied';
  const adKey = 'yore.advertising.v1';
  const adStatus = document.getElementById('ad-status');
  const adButtons = document.querySelectorAll('[data-ad-choice]');
  function applyAds() {
    let choice = null;
    try { choice = localStorage.getItem(adKey); } catch {}
    adSignal = 'denied';
    if (adStatus) adStatus.textContent = choice === 'yes'
      ? (zh ? '已允許廣告。' : 'Ads allowed.')
      : (zh ? '廣告已關閉。' : 'Ads off.');
    adButtons.forEach(b => b.setAttribute('aria-pressed', String((b.dataset.adChoice === 'yes') === (choice === 'yes'))));
    const prompt = document.querySelector('.studio-choice');
    if (prompt) prompt.hidden = !!choice;
    consent(allowed() ? 'granted' : 'denied');
    window.dispatchEvent(new Event('yore-ad-choice'));
  }
  adButtons.forEach(b => b.addEventListener('click', () => {
    try { localStorage.setItem(adKey, b.dataset.adChoice); }
    catch {
      if (adStatus) adStatus.textContent = zh ? '無法儲存偏好。' : 'Unable to save preferences.';
      return;
    }
    applyAds();
  }));
  window.addEventListener('yore-ad-preference', applyAds);
  window.addEventListener('yore-ad-eligible', () => {
    if (localStorage.getItem(adKey) === 'yes') {
      adSignal = 'granted';
      consent(allowed() ? 'granted' : 'denied');
    }
  });
  window.addEventListener('storage', e => { if (e.key === adKey || e.key === null) applyAds(); });
  function allowed() {
    try { return localStorage.getItem(key) === 'yes'; } catch { return false; }
  }
  function consent(value) {
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('consent', initialized ? 'update' : 'default', {
      analytics_storage: value, ad_storage: adSignal,
      ad_user_data: adSignal, ad_personalization: adSignal
    });
    initialized = true;
  }
  function apply() {
    const on = allowed();
    if (status) status.textContent = zh ? (on ? '目前已開啟統計。' : '目前已關閉統計。')
      : (on ? 'Analytics are on.' : 'Analytics are off.');
    buttons.forEach(b => b.setAttribute('aria-pressed', String((b.dataset.analytics === 'yes') === on)));
    if (on && !loaded) {
      consent('granted');
      loaded = true;
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-T59Q3ZDN';
      document.head.appendChild(tag);
    } else if (loaded) {
      consent(on ? 'granted' : 'denied');
      // Unload tags on the settings page without interrupting games in other tabs.
      if (!on && status) location.reload();
    }
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    try { localStorage.setItem(key, button.dataset.analytics); }
    catch {
      status.textContent = zh ? '瀏覽器無法儲存選項，請檢查網站資料設定。'
        : 'Your browser could not save this choice. Check its site data settings.';
      return;
    }
    apply();
  }));
  window.addEventListener('storage', e => { if (e.key === key || e.key === null) apply(); });
  window.addEventListener('pageshow', e => { if (e.persisted) { applyAds(); apply(); } });
  applyAds();
  apply();
})();
