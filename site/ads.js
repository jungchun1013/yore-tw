// First-party pages only. No remote script until the visitor opts in and the Worker confirms the region.
(() => {
  const { mode, game, slot, side, support, privacyZh, privacyEn } = document.currentScript.dataset;
  const publisher = 'ca-pub-2972514108022599';
  const host = ['https://yore-tw.com', 'https://www.yore-tw.com'].includes(location.origin);
  const testing = mode === 'test' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const enabled = ((mode === 'live' && host) || testing) && window.top === window.self;
  let active = false, ready = false, busy = false, loading = false, generation = 0;
  let root, state = 'off', sdkFailure = '', regionFailure = '', readyTimeout;
  const choiceKey = game === 'souls-in-abyss' ? 'yore.abyss.advertising.v1' : 'yore.advertising.v1';
  function choose(value) {
    if (!enabled || !['yes', 'no'].includes(value)) return false;
    try { localStorage.setItem(choiceKey, value); } catch { return false; }
    window.dispatchEvent(new Event('yore-ad-preference'));
    return true;
  }
  const announce = () => window.dispatchEvent(new Event('yore-ads-ready'));
  function permitted() {
    try { return enabled && localStorage.getItem(choiceKey) === 'yes'; }
    catch { return false; }
  }
  function available() { return active && ready && !busy && permitted(); }
  function canInterrupt() {
    try {
      const last = Number(localStorage.getItem('yore.lastBreak') || 0);
      return (!last || Date.now() - last >= 720000) && Number(sessionStorage.getItem('yore.interstitials') || 0) < 2;
    } catch { return false; }
  }

  // SDK readiness alone says nothing about inventory. Hold at most one
  // beforeReward callback until the player accepts that specific offer.
  let offer = null, retryAt = 0, lastBreak = '';
  function offerReward(name) {
    if (!available() || document.hidden || Date.now() < retryAt) return false;
    if (offer?.name !== name) {
      offer?.cancel();
      const pending = { name };
      offer = pending;
      pending.result = play('reward', name, null, pending);
    }
    return !!offer?.accept;
  }
  function claimReward(name, hooks) {
    if (game !== 'meowcaron') return play('reward', name, hooks);
    const current = offer;
    if (!available() || document.hidden || !current?.accept || current.name !== name) return Promise.resolve(false);
    current.accept(hooks);
    return current.result;
  }
  function play(type, name, hooks, pending) {
    const reward = type === 'reward';
    if (!available() || document.hidden || (!reward && !canInterrupt())) return Promise.resolve(false);
    if (!pending) busy = true;
    return new Promise(resolve => {
      let finished = false, paused = false, viewed = false, requested = false;
      const expired = () => finish({breakStatus:'timeout'});
      let timer = setTimeout(expired, 6000);
      if (pending) pending.cancel = () => finish({breakStatus:'superseded'});
      function resume() {
        if (!paused) return;
        paused = false;
        try { hooks.resume(); } catch (e) { console.error(e); }
      }
      function finish(info) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        resume();
        if (!pending || requested) busy = false;
        if (pending) {
          if (offer === pending) offer = null;
          lastBreak = info?.breakStatus || (viewed ? 'viewed' : 'error');
          // The HUD refreshes several times per second. Don't poll Google
          // on every frame or immediately re-offer after a skipped ad.
          if (!viewed && lastBreak !== 'superseded') retryAt = Date.now() + 120000;
          queueMicrotask(announce);
        }
        resolve(viewed);
      }
      function beforeAd() {
        if (paused || finished || (reward && !requested)) return;
        paused = true;
        clearTimeout(timer);
        timer = setTimeout(expired, 180000);
        hooks.pause();
        try {
          localStorage.setItem('yore.lastBreak', String(Date.now()));
          if (!reward) sessionStorage.setItem('yore.interstitials', String(Number(sessionStorage.getItem('yore.interstitials') || 0)+1));
        } catch {}
      }
      const placement = { type, name, beforeAd, afterAd: resume, adBreakDone: finish };
      if (reward) Object.assign(placement, {
        beforeReward(show) {
          if (finished || requested) return;
          if (!active || !permitted() || document.hidden) return finish();
          function accept(callbacks) {
            if (finished || requested) return;
            requested = true;
            busy = true;
            hooks = callbacks;
            clearTimeout(timer);
            timer = setTimeout(expired, 6000);
            try { show(); } catch { finish({breakStatus:'error'}); }
          }
          if (!pending) return accept(hooks);
          if (pending.accept) return;
          clearTimeout(timer);
          pending.accept = accept;
          queueMicrotask(announce);
        },
        adViewed() { if (requested && !finished) viewed = true; },
        adDismissed() { viewed = false; }
      });
      try { window.adBreak(placement); } catch { finish(); }
    });
  }
  if (game) window.yoreAds = Object.freeze({
    available, supportUrl: support, privacyZh, privacyEn,
    status: () => state, choose,
    ...(game === 'meowcaron' ? {
      offerReward, lastBreakStatus: () => lastBreak,
      unavailableReason: () => state === 'unavailable' ? regionFailure || sdkFailure : '',
    } : {}),
    reward: claimReward,
    interstitial: (name, hooks) => play('next', name, hooks)
  });

  function placeBanners() {
    if (!root || root.children.length || !active) return;
    window.adsbygoogle = window.adsbygoogle || [];
    const layout = getComputedStyle(root.parentElement);
    const width = root.parentElement.clientWidth - parseFloat(layout.paddingLeft) - parseFloat(layout.paddingRight);
    const sides = side && document.documentElement.clientWidth >= 1500;
    if (!sides && (!slot || width < 320)) return;
    const [w, h] = sides ? [180,150] : width >= 728 ? [728,90] : width >= 468 ? [468,60] : [320,50];
    root.dataset.layout = sides ? 'sides' : 'inline';
    root.hidden = false;
    for (const position of sides ? ['left','right'] : ['']) {
      const box = document.createElement('div');
      box.className = 'studio-slot';
      box.textContent = document.documentElement.lang.startsWith('zh') ? '廣告' : 'Advertisements';
      if (position) box.dataset.side = position;
      box.style.width = w + 'px';
      box.dataset.width = String(w);
      const unit = document.createElement('ins');
      unit.className = 'adsbygoogle';
      Object.assign(unit.style, {width:w+'px', height:h+'px'});
      Object.assign(unit.dataset, {adClient:publisher, adSlot:sides ? side : slot});
      if (testing) {
        unit.className = 'studio-test-unit';
        unit.textContent = w + ' × ' + h;
        unit.removeAttribute('data-ad-client');
        unit.removeAttribute('data-ad-slot');
      }
      box.append(unit);
      root.append(box);
      if (testing) continue;
      try { window.adsbygoogle.push({}); } catch { box.remove(); }
    }
  }

  function load() {
    if (loading) return;
    loading = true;
    window.adsbygoogle = window.adsbygoogle || [];
    const tag = document.createElement('script');
    tag.async = true;
    tag.crossOrigin = 'anonymous';
    if (game) {
      readyTimeout = setTimeout(() => {
        sdkFailure = 'sdkTimeout';
        if (active) { state = 'unavailable'; announce(); }
      }, 15000);
      tag.dataset.adFrequencyHint = '120s';
      if (testing) tag.dataset.adbreakTest = 'on';
      window.adBreak = window.adConfig = config => window.adsbygoogle.push(config);
      window.adConfig({preloadAdBreaks:'on', sound:'off', onReady() {
        clearTimeout(readyTimeout);
        sdkFailure = '';
        ready = true;
        if (active && permitted()) state = 'ready';
        announce();
      }});
    }
    tag.onerror = () => {
      clearTimeout(readyTimeout);
      sdkFailure = 'sdkLoad';
      ready = false;
      if (active) state = 'unavailable';
      if (root) root.hidden = true;
      announce();
    };
    tag.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisher;
    document.head.append(tag);
  }

  async function sync() {
    const turn = ++generation;
    if (!busy) offer?.cancel();
    active = false;
    root = document.querySelector('.studio-placement');
    if (!permitted()) {
      state = 'off';
      try { if (enabled && !localStorage.getItem(choiceKey)) state = 'ask'; } catch {}
      if (root) root.hidden = true;
      announce();
      return;
    }
    if (!game && (!root || (!slot && !side) ||
        (location.pathname.includes('/devlog/') && document.body.scrollHeight < 2 * innerHeight))) return;
    state = 'loading';
    announce();
    let eligible = testing;
    let failure = 'regionCheck';
    if (!testing) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch('/api/ad-eligibility', {cache:'no-store', signal:controller.signal});
        if (response.ok) {
          const result = await response.json();
          eligible = result.eligible === true;
          if (result.eligible === false) failure = 'region';
        }
      } catch { eligible = false; }
      finally { clearTimeout(timeout); }
    }
    if (turn !== generation || !permitted()) return;
    regionFailure = eligible ? '' : failure;
    active = eligible;
    if (!active) {
      state = 'unavailable';
      if (root) root.hidden = true;
      announce();
      return;
    }
    window.dispatchEvent(new Event('yore-ad-eligible'));
    if (game) {
      load();
      if (ready) { state = 'ready'; announce(); }
      else if (sdkFailure) { state = 'unavailable'; announce(); }
    } else {
      if (root.children.length) root.hidden = false;
      else placeBanners();
      if (!testing && root.children.length) load();
    }
  }
  window.addEventListener('yore-ad-choice', sync);
})();
