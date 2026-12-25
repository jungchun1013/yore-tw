import type { GameController, GameEvent } from '../core/controller';
import { CATS, SPECIAL_CATS, specialText } from '../content/cats';
import { t, lang, setLang, nameOf, descOf } from '../i18n';
import { UPGRADE_BY_ID, STAR_UPGRADES, UPGRADES } from '../content/upgrades';
import { ACHIEVEMENTS } from '../content/achievements';
import { availableUpgrades, genCost, genCostN, maxAffordable, genProduction, globalMultiplier, PRESTIGE, timeToAfford, boostMultiplier, offlineRate, offlineHours, OFFLINE, nextStarAt, lovedCount, PET, heatCap, slackCount, SLACK, SLACK_KINDS } from '../core/economy';
import { fmt, fmtInt, fmtTime } from '../core/format';
import { $, el, toast, openModal } from './dom';
import { icon, iconText } from './icons';
import { catCanvas, iconDataUrl, propPreview, toyCanvas, patCanvas, emoteCanvas, macaronCanvas, productionIconCanvas, type ProductionIcon } from '../game/sprites/pixel';
import { hasInfluencer } from '../core/economy';
import { RUSH } from '../core/controller';
import { showJournal } from './journal';
import { showCodex } from './codex';
import { showFeed, author } from './feed';
import { showFurniture } from './furniture';
import { renderPhoto } from './photo';
import type { DiaryEntry } from '../core/types';

const catIcon: Record<string, string> = {};
function iconFor(id: string): string {
  if (!catIcon[id]) { const c = CATS.find((x) => x.id === id)!; catIcon[id] = catCanvas(c.coat, c.accessory).toDataURL(); }
  return catIcon[id];
}
const upIcon: Record<string, string> = {};
function upgradeIcon(key: string): string {
  if (!upIcon[key]) {
    const m = /^prop:(\w+):(\d)$/.exec(key);
    const t = /^toy:(\w+)$/.exec(key);
    const p = /^pat:(\w+)$/.exec(key);
    upIcon[key] = m ? propPreview(m[1], Number(m[2]), 4).toDataURL() : t ? toyCanvas(t[1]).toDataURL() : p ? patCanvas(p[1]).toDataURL() : iconDataUrl(key);
  }
  return upIcon[key];
}

export function initPanel(ctrl: GameController): void {
  let buyAmount: number | 'max' = 1;
  let catSig = '', upSig = '', starSig = '';
  const hudMac = $('#hud-macarons'), hudCps = $('#hud-cps'), hudClick = $('#hud-click');
  const starsCount = $('#stars-count'), upgradesEl = $('#upgrades'), upgradesHint = $('#upgrades-hint');
  const patEl = $('#pat-upgrades'), patHint = $('#pat-hint');
  const catsEl = $('#cats'), starShop = $('#star-shop');
  const btnPrestige = $<HTMLButtonElement>('#btn-prestige'), prestigeGain = $('#prestige-gain'), prestigeHint = $('#prestige-hint');
  const btnRush = $<HTMLButtonElement>('#btn-rush');
  const rushLabel = $('#rush-label');
  const preferences = el('button', { id: 'btn-ad-preferences', class: 'pill rush', hidden: '' }, [t('adPreferences')]);
  if (ctrl.platform.name === 'adsense' && window.yoreAds?.choose) {
    btnRush.after(preferences);
    preferences.onclick = () => showAdChoices();
  }
  const playtime = $('#playtime');
  const hudCpsText = $('#hud-cps-text'), hudClickText = $('#hud-click-text');
  const lovedBadge = $('#loved-badge');
  const heatBadge = $('#heat-badge');
  const hudSub = $('.hud-sub'), hudSlack = $('#hud-slack'), hudBonus = $('#hud-active-bonus');
  const productionIcons = new Map<ProductionIcon, HTMLImageElement>();
  function productionIcon(name: ProductionIcon, alt = '') {
    let template = productionIcons.get(name);
    if (!template) {
      const art = productionIconCanvas(name);
      template = el('img', { 'data-icon': name, class: 'production-icon', src: art.toDataURL(), alt: '',
        width: String(art.width * 2), height: String(art.height * 2) });
      productionIcons.set(name, template);
    }
    const img = template.cloneNode() as HTMLImageElement;
    img.alt = alt;
    return img;
  }
  const heatIcon = productionIcon('heat'), heartIcon = productionIcon('heart');
  hudBonus.append(heatIcon, heartIcon, productionIcon('up'));
  const heatValue = el('span'), loveValue = el('span');
  heatBadge.append(productionIcon('heat', t('heatName')), heatValue);
  lovedBadge.append(productionIcon('heart', t('lovedName')), loveValue);
  const downIcon = productionIcon('down');
  const slackIcon: Record<string, string> = { nap: emoteCanvas('zzz').toDataURL(), love: emoteCanvas('love').toDataURL(), fight: emoteCanvas('anger', '#E8453C').toDataURL(), window: emoteCanvas('dream').toDataURL(), play: emoteCanvas('scratch', '#9C8A82').toDataURL(), eat: bitten(macaronCanvas('pink')).toDataURL() };
  let slackSig = '', bonusSig = '';
  const gramBadge = $('#gram-badge'), gramCount = $('#gram-count');
  gramBadge.prepend(icon('camera'));
  $('#star-bonus').textContent = `+${Math.round(PRESTIGE.bonusPerStar * 100)}%`;

  // buy amount segmented control
  $('#buy-amount').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    buyAmount = b.dataset.n === 'max' ? 'max' : Number(b.dataset.n);
    for (const x of $('#buy-amount').children) x.classList.toggle('on', x === b);
    catSig = '';
  });

  const toolbar = { journal: 'journal', codex: 'codex', feed: 'camera', furniture: 'chair', achievements: 'trophy', settings: 'settings' } as const;
  for (const [id, motif] of Object.entries(toolbar)) {
    const button = $<HTMLButtonElement>('#btn-' + id);
    button.setAttribute('aria-label', button.title);
    button.replaceChildren(icon(motif));
  }

  // header buttons
  $('#btn-achievements').addEventListener('click', () => showAchievements(ctrl));
  $('#btn-journal').addEventListener('click', () => showJournal(ctrl));
  $('#btn-codex').addEventListener('click', () => showCodex(ctrl));
  $('#btn-feed').addEventListener('click', () => showFeed(ctrl));
  $('#btn-furniture').addEventListener('click', () => showFurniture(ctrl));
  $('#gram-badge').addEventListener('click', () => showFeed(ctrl));
  $('#btn-settings').addEventListener('click', () => showSettings(ctrl));

  btnPrestige.addEventListener('click', () => {
    const gain = ctrl.prestigeStars();
    if (gain < 1) return;
    const body = el('div', {}, [
      el('h2', {}, [t('prestigeQ')]),
      el('p', {}, [t('prestigeBody')]),
      el('div', { class: 'big' }, [`+${gain} `, icon('star', t('starUnit'), 4)]),
      el('p', { class: 'muted small' }, iconText(t('prestigeAfter', { p: Math.round(PRESTIGE.bonusPerStar * 100), n: ctrl.state.stars + gain, m: (1 + (ctrl.state.stars + gain) * PRESTIGE.bonusPerStar).toFixed(2) }))),
    ]);
    const actions = el('div', { class: 'actions' });
    const cancel = el('button', { class: 'btn' }, [t('notYet')]);
    const ok = el('button', { class: 'btn primary', id: 'btn-prestige-confirm' }, [t('openNewShop')]);
    actions.append(cancel, ok); body.append(actions);
    const close = openModal(body);
    cancel.onclick = close;
    ok.onclick = async () => { close(); const g = await ctrl.prestige(); if (g > 0) toast(t('newShopOpened', { n: g }), 'ach new-shop'); };
  });

  btnRush.addEventListener('click', async () => {
    if (!ctrl.rushAvailable()) return;
    const ok = await ctrl.startRush();
    toast(ok ? t('rushOn') : rewardNotice());
  });

  // cat list
  const renderCats = () => {
    const s = ctrl.state;
    const money = s.macarons;
    const rows: { def: typeof CATS[number]; owned: number; locked: boolean; n: number; cost: number }[] = [];
    let revealedLocked = 0;
    for (const [i, def] of CATS.entries()) {
      if (def.secret) continue; // secret cats are appended below, outside the reveal-order rule
      const owned = s.gens[def.id] ?? 0;
      // the first cat is always available; others appear once the player has baked 40% of their base cost; one extra is a teaser
      const visible = i === 0 || owned > 0 || s.allTimeEarned >= def.baseCost * 0.4 || !!def.secret;
      if (!visible) { if (revealedLocked++ >= 1) break; rows.push({ def, owned, locked: true, n: 0, cost: def.baseCost }); continue; }
      const n = buyAmount === 'max' ? Math.max(1, maxAffordable(def, owned, money)) : buyAmount;
      rows.push({ def, owned, locked: false, n, cost: genCostN(def, owned, n) });
    }
    for (const def of CATS) {
      if (!def.secret || !s.achievements.includes(def.secret)) continue;
      const owned = s.gens[def.id] ?? 0;
      const n = buyAmount === 'max' ? Math.max(1, maxAffordable(def, owned, money)) : buyAmount;
      rows.push({ def, owned, locked: false, n, cost: genCostN(def, owned, n) });
    }
    const catUps = availableUpgrades(s).filter((u) => u.effect.type === 'genMult');
    const sig = rows.map((r) => `${r.def.id}:${r.owned}:${r.locked ? 'L' : ''}:${r.n}:${r.cost <= money ? 1 : 0}:${Math.round(genProduction(s, r.def))}:${lovedCount(s, ctrl.now(), r.def.id)}:${catUps.filter((u) => u.effect.type === 'genMult' && u.effect.gen === r.def.id).map((u) => `${u.id}${u.cost <= money ? '+' : '-'}`).join(',')}`).join('|') + globalMultiplier(s) + ':' + boostMultiplier(s, ctrl.now());
    if (sig === catSig) return;
    catSig = sig;
    const now = ctrl.now();
    catsEl.replaceChildren(...rows.map((r) => {
      const special = SPECIAL_CATS[r.def.id];
      const node = el('div', { class: `cat ${r.locked ? 'locked' : ''} ${special && !r.locked ? `special tone-${special.tone}` : ''}`, role: 'listitem', 'data-cat': r.def.id });
      const img = el('img', { src: iconFor(r.def.id), alt: '' });
      const info = el('div', { class: 'info' });
      if (r.locked) {
        info.append(el('div', { class: 'name' }, ['???']), el('div', { class: 'meta' }, [t('unlocksAround', { n: fmt(r.def.baseCost * 0.4) })]));
        node.append(img, info, el('div'));
        return node;
      }
      const openJournal = () => showJournal(ctrl, r.def.id);
      img.onclick = openJournal; info.onclick = openJournal;
      img.classList.add('tap'); info.classList.add('tap');
      info.title = t('openJournal');
      const prod = genProduction(s, r.def) * globalMultiplier(s) * boostMultiplier(s, now);
      const each = r.def.baseProd * (prod / Math.max(1e-9, r.def.baseProd * r.owned) || globalMultiplier(s) * boostMultiplier(s, now));
      if (special) {
        const st = specialText(r.def.id);
        info.append(el('div', { class: 'pill has-start-icon special-tag', 'data-tip': `<b>${st.label}</b>${st.blurb}` }, [
          icon('dust', '', 1), el('span', {}, [st.label]),
        ]));
      }
      info.append(
        el('div', { class: 'name' }, [nameOf(r.def), el('span', { class: 'owned' }, [r.owned ? `×${r.owned}` : ''])]),
        el('div', { class: 'meta' }, [r.owned ? `${fmt(prod)}/${t('sec')} ${t('total')} · ${fmt(each)}/${t('sec')} ${t('each')}` : `${fmt(each)}/${t('sec')} ${t('each')}`]),
      );
      const lovedHere = lovedCount(s, now, r.def.id);
      if (lovedHere > 0) info.append(el('div', { class: 'pill has-start-icon loved' }, [
        productionIcon('heart', t('lovedName')), el('span', {}, [t('bonusPct', { n: Math.round(lovedHere * PET.lovedEach * 100) })]),
      ]));
      const mine = catUps.filter((u) => u.effect.type === 'genMult' && u.effect.gen === r.def.id);
      if (mine.length) {
        const strip = el('div', { class: 'row-upgrades' });
        for (const u of mine) {
          const b = el('button', { class: `upg small ${u.cost <= money ? '' : 'cant'}`, 'data-upgrade': u.id, 'aria-label': nameOf(u),
            'data-tip': `<b>${nameOf(u)}</b>${descOf(u)}<br><span class="tip-cost">${fmtInt(u.cost)}</span>` }, [
            el('img', { src: upgradeIcon(u.icon), alt: '' }), el('span', { class: 'pill cost' }, [fmt(u.cost)]),
          ]);
          b.onclick = (e) => { e.stopPropagation(); if (ctrl.buyUpgrade(u.id)) toast(nameOf(u), '', 'check'); };
          strip.append(b);
        }
        info.append(strip);
      }
      const can = r.cost <= money;
      const btn = el('button', { class: 'btn buy', 'data-buy': r.def.id }, [
        el('span', { class: 'n' }, [`${t('hire')} ×${r.n}`]),
        el('span', { class: 'c' }, [icon('macaron', t('macarons')), ' ', fmtInt(r.cost)]),
      ]) as HTMLButtonElement;
      btn.disabled = !can;
      if (!can) { const eta = timeToAfford(s, r.cost, now); btn.title = isFinite(eta) ? t('affordableIn', { t: fmtTime(eta) }) : t('keepPatting'); }
      btn.onclick = () => ctrl.buyGen(r.def.id, buyAmount === 'max' ? 'max' : r.n);
      node.append(img, info, btn);
      return node;
    }));
    void genCost;
  };

  // Kitchen equipment and patting upgrades live in two strips; each shows what unlocks the next one when empty.
  const isEquip = (id: string) => id.startsWith('equip_');
  const isPat = (id: string) => /^(click|pct)\d$/.test(id);
  const nextHint = (kind: 'equip' | 'pat'): string => {
    const s = ctrl.state;
    const next = UPGRADES.find((u) => (kind === 'equip' ? isEquip(u.id) : isPat(u.id)) && !s.upgrades.includes(u.id));
    if (!next) return t(kind === 'equip' ? 'equipDone' : 'patDone');
    if (next.requires?.clicks) return t('patHint', { n: fmt(next.requires.clicks) });
    return t(kind === 'equip' ? 'equipHint' : 'patHintEarned', { n: fmt(next.requires?.earned ?? next.cost) });
  };
  const renderUpgrades = () => {
    const s = ctrl.state;
    const all = availableUpgrades(s).filter((u) => u.effect.type !== 'genMult');
    const list = all.filter((u) => isEquip(u.id)).slice(0, 8);
    const pats = all.filter((u) => isPat(u.id)).slice(0, 8);
    const sig = [...list, ...pats].map((u) => `${u.id}:${u.cost <= s.macarons ? 1 : 0}`).join('|') + '#' + s.upgrades.length;
    if (sig === upSig) return;
    upSig = sig;
    upgradesHint.textContent = list.length ? '' : nextHint('equip');
    patHint.textContent = pats.length ? '' : nextHint('pat');
    const mk = (u: typeof all[number]) => {
      const b = el('button', { class: `upg ${u.cost <= s.macarons ? '' : 'cant'}`, 'data-upgrade': u.id, 'aria-label': nameOf(u),
        'data-tip': `<b>${nameOf(u)}</b>${descOf(u)}<br><span class="tip-cost">${fmtInt(u.cost)}</span>` }, [
        el('img', { src: upgradeIcon(u.icon), alt: '' }), el('span', { class: 'pill cost' }, [fmt(u.cost)]),
      ]);
      b.onclick = () => { if (ctrl.buyUpgrade(u.id)) toast(nameOf(UPGRADE_BY_ID[u.id]), '', 'check'); };
      return b;
    };
    patEl.replaceChildren(...pats.map(mk));
    upgradesEl.replaceChildren(...list.map(mk));
  };

  const renderStarShop = () => {
    const s = ctrl.state;
    const show = s.prestigeCount > 0 || s.stars > 0 || s.starUpgrades.length > 0;
    starShop.hidden = !show;
    if (!show) return;
    const sig = STAR_UPGRADES.map((u) => `${u.id}:${s.starUpgrades.includes(u.id) ? 'B' : s.stars >= u.cost ? 1 : 0}`).join('|');
    if (sig === starSig) return;
    starSig = sig;
    starShop.replaceChildren(...STAR_UPGRADES.map((u) => {
      const bought = s.starUpgrades.includes(u.id);
      const node = el('div', { class: 'cat', 'data-star': u.id });
      const btn = el('button', { class: 'btn buy', 'data-buy-star': u.id }, [bought ? el('span', { class: 'c' }, [t('owned')]) : el('span', { class: 'c' }, [icon('star', t('starUnit')), ' ', String(u.cost)])]) as HTMLButtonElement;
      btn.disabled = bought || s.stars < u.cost;
      btn.onclick = () => { if (ctrl.buyStarUpgrade(u.id)) toast(nameOf(u), 'ach', 'check'); };
      node.append(el('img', { src: upgradeIcon(u.icon), alt: '' }), el('div', {}, [el('div', { class: 'name' }, [nameOf(u)]), el('div', { class: 'meta' }, [descOf(u)])]), btn);
      return node;
    }));
  };

  const stage = $('#stage');
  const fitRushLabel = () => {
    const label = t(stage.clientWidth < 640 ? 'rushShort' : 'rushLong', { m: RUSH.mult });
    if (rushLabel.textContent !== label) rushLabel.textContent = label;
  };
  // Keep the short label in sync with the stage even between reward polls.
  new ResizeObserver(fitRushLabel).observe(stage);
  window.addEventListener('mc:lang', fitRushLabel);
  const refreshRewards = () => {
    btnRush.hidden = !ctrl.rushAvailable();
    const status = window.yoreAds?.status?.();
    preferences.hidden = !!ctrl.pendingOffline || (status !== 'ask' && status !== 'loading');
    preferences.disabled = status === 'loading';
    preferences.textContent = t(preferences.disabled ? 'adLoading' : 'adPreferences');
    const offlinePreferences = document.getElementById('btn-offline-preferences');
    if (offlinePreferences) offlinePreferences.hidden = status !== 'ask';
    const hint = document.getElementById('offline-ad-status');
    if (hint) {
      hint.hidden = status !== 'loading' && status !== 'unavailable';
      hint.textContent = hint.hidden ? '' : status === 'loading' ? t('adLoading') : unavailableNotice();
    }
    const adInfo = document.getElementById('settings-ad-status');
    if (adInfo) {
      const message = adStatusText(ctrl, !btnRush.hidden);
      adInfo.hidden = !message;
      if (adInfo.textContent !== message) adInfo.textContent = message;
    }
    const double = document.getElementById('btn-offline-double');
    if (double && !ctrl.adInFlight) double.hidden = !ctrl.platform.rewardAvailable('offline_double');
  };
  window.addEventListener('yore-ads-ready', () => {
    refreshRewards();
    if (!ctrl.pendingOffline && window.yoreAds?.status?.() === 'unavailable') toast(unavailableNotice());
  });
  let lastGain = -1, lastStars = -1, lastFragments = -1;
  const renderFast = () => {
    const s = ctrl.state;
    hudMac.textContent = fmtInt(s.macarons);
    hudCps.textContent = fmt(ctrl.cps());
    hudClick.textContent = fmt(ctrl.clickValue());
    hudCpsText.textContent = t('cpsText', { n: hudCps.textContent! });
    hudClickText.textContent = ''; // the pat value lives in the paw-upgrade tooltips now
    const gain = ctrl.prestigeStars();
    btnPrestige.disabled = gain < PRESTIGE.minStars;
    if (gain !== lastGain) {
      prestigeGain.replaceChildren(`(+${gain} `, icon('star', t('starUnit')), ')');
      lastGain = gain;
    }
    prestigeHint.textContent = gain < 1 ? t('firstStarHint', { base: fmt(nextStarAt(s)), sofar: fmt(s.allTimeEarned) }) : t('nextStarHint', { n: fmt(nextStarAt(s)) });
    btnRush.disabled = ctrl.adInFlight;
    playtime.textContent = t('footer', { t: fmtTime(s.playTimeMs / 1000) });
    if (s.stars !== lastStars || s.starFragments !== lastFragments) {
      starsCount.textContent = String(s.stars);
      if (s.starFragments > 0) starsCount.append(' ', icon('dust', t('dustUnit'), 1), String(s.starFragments));
      lastStars = s.stars;
      lastFragments = s.starFragments;
    }
    gramBadge.hidden = !hasInfluencer(s) && s.followers === 0;
    gramCount.textContent = fmt(s.followers);
    gramBadge.setAttribute('aria-label', `${t('gramTip')} ${gramCount.textContent}`);
    // Show active gains and losses separately, even when their effects cancel out.
    const slackN = slackCount(s);
    const sig = lang() + SLACK_KINDS.map((k) => s.slack[k]).join();
    if (sig !== slackSig) {
      slackSig = sig;
      hudSub.classList.toggle('slack', slackN > 0);
      hudSlack.hidden = slackN === 0;
      if (slackN > 0) {
        const icons = SLACK_KINDS.filter((k) => s.slack[k] > 0)
          .map((k) => el('img', { src: slackIcon[k], alt: k === 'nap' ? 'zzz' : k, class: 'slack-icon' }));
        hudSlack.replaceChildren(...icons, downIcon);
        hudSlack.title = t('slackTip', { n: Math.round(Math.min(SLACK.max, slackN * SLACK.perCat) * 100) });
        hudSlack.setAttribute('aria-label', hudSlack.title);
      } else {
        hudSlack.replaceChildren();
        hudSlack.removeAttribute('title');
        hudSlack.removeAttribute('aria-label');
      }
    }
    const heat = Math.min(s.heat, heatCap(s));
    const heatPct = heat >= 0.5 ? heat.toFixed(heat < 10 ? 1 : 0) : '';
    const lovedAll = lovedCount(s, ctrl.now());
    const bonus = `${lang()}:${heatPct}:${lovedAll}`;
    if (bonus !== bonusSig) {
      bonusSig = bonus;
      const lovePct = Math.round(lovedAll * PET.lovedEach * 100);
      heatIcon.hidden = heatBadge.hidden = !heatPct;
      heartIcon.hidden = lovedBadge.hidden = !lovedAll;
      hudBonus.hidden = !heatPct && !lovedAll;
      if (heatPct) heatValue.textContent = t('bonusPct', { n: heatPct });
      if (lovedAll) loveValue.textContent = t('bonusPct', { n: lovePct });
      hudBonus.title = [heatPct && t('heatTip', { n: heatPct }), lovedAll && t('lovedTip', { n: lovePct })].filter(Boolean).join(' · ');
      hudBonus.setAttribute('aria-label', hudBonus.title);
    }
  };

  let lastSlow = 0;
  const loop = () => {
    renderFast();
    const now = performance.now();
    if (now - lastSlow > 200) { lastSlow = now; refreshRewards(); renderCats(); renderUpgrades(); renderStarShop(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  ctrl.on((e: GameEvent) => {
    if (e.type === 'achievement') { const a = ACHIEVEMENTS.find((x) => x.id === e.id); if (a) toast(nameOf(a), 'ach', 'trophy'); }
    if (e.type === 'diary' && (e.entry.kind === 'post' || e.entry.snap)) { const entry = e.entry; setTimeout(() => showPost(entry, ctrl.state.followers), e.entry.snap ? 400 : 1700); } // after the banner fades
    if (e.type === 'rainbow') { catSig = ''; toast(e.burst > 0 ? t('nyanDash', { n: fmt(e.burst) }) : t('rainbowFound'), 'ach', 'rainbow'); }
    if (e.type === 'bless') toast(t('blessToast', { m: e.mult.toFixed(2), n: fmt(e.burst) }), 'ach', 'sparkle');
    if (e.type === 'warp') toast(t('warpToast', { m: e.mult, s: e.seconds }), 'ach', 'hourglass');
    if (e.type === 'stardust') toast(e.starGained ? t('dustFull') : t('dust', { n: e.fragments }), 'ach', 'dust');
    if (e.type === 'bless' || e.type === 'warp' || e.type === 'stardust') { catSig = ''; upSig = ''; }
    if (e.type === 'buy' || e.type === 'upgrade' || e.type === 'prestige' || e.type === 'boost' || e.type === 'reset' || e.type === 'offline') { catSig = ''; upSig = ''; starSig = ''; }
  });
}

/** A Meowstagram post card that pops up on the stage for a few seconds. */
/** A macaron with a bite taken out of its top-right: the slack icon for a cat eating off the belt. */
function bitten(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const ctx = c.getContext('2d')!; ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.arc(src.width * 0.82, src.height * 0.22, src.width * 0.3, 0, Math.PI * 2); ctx.fill();
  return c;
}

function showPost(entry: DiaryEntry, followers: number): void {
  const stage = document.getElementById('hud');
  if (!stage) return;
  const by = entry.by ? author(entry.by, entry.t) : null;
  stage.querySelectorAll('.post').forEach((p) => p.remove());
  const card = el('div', { class: 'post', role: 'status' }, [
    el('div', { class: 'post-head' }, [el('img', { src: by ? by.avatar : iconFor('influencer'), alt: '' }), el('div', { html: by ? `${by.handle}<small>${t('taggedYou')} · ${t('followersNew', { f: fmt(followers) })}</small>` : `meowcaron.official<small>${t('followersNew', { f: fmt(followers) })}</small>` })]),
    el('div', { class: 'post-photo' }, [el('img', { src: renderPhoto(entry), alt: '' })]),
    el('div', { class: 'post-caption' }, iconText(entry.text)),
    el('div', { class: 'post-likes' }, [icon('heart'), ' ', t('likesN', { n: fmt(Math.max(3, Math.round(followers * (0.3 + Math.random() * 0.4)))) })]),
  ]);
  const dismiss = () => { card.classList.add('leaving'); setTimeout(() => card.remove(), 300); };
  card.onclick = dismiss;
  stage.append(card);
  setTimeout(() => { if (card.isConnected) dismiss(); }, 7000);
}

function showAchievements(ctrl: GameController): void {
  const s = ctrl.state;
  const body = el('div', {}, [
    el('h2', {}, [t('achievements', { a: s.achievements.length, b: ACHIEVEMENTS.length })]),
    el('p', { class: 'muted small' }, [t('achBody', { n: s.achievements.length })]),
  ]);
  const list = el('ul', { class: 'ach-list' });
  const sorted = [...ACHIEVEMENTS].sort((a, b) => Number(s.achievements.includes(b.id)) - Number(s.achievements.includes(a.id)));
  for (const a of sorted) {
    const got = s.achievements.includes(a.id);
    list.append(el('li', { class: `ach-row ${got ? 'done' : ''}` }, [
      el('span', { class: 'ach-mark' }, [icon(got ? 'check' : 'empty', t(got ? 'achieved' : 'notAchieved'))]),
      el('div', {}, [el('b', {}, [got ? nameOf(a) : '???']), el('div', { class: 'ach-desc' }, [descOf(a)])]),
    ]));
  }
  body.append(list);
  const actions = el('div', { class: 'actions' });
  const ok = el('button', { class: 'btn primary' }, [t('close')]);
  actions.append(ok); body.append(actions);
  const close = openModal(body); ok.onclick = close;
}

/** Save, flip the language and reload: every piece of UI, scene text and number format follows the new language from boot. */
function switchLang(ctrl: GameController): void {
  ctrl.save();
  setLang(lang() === 'zh' ? 'en' : 'zh');
  location.reload();
}

function adPrivacyUrl(): string {
  return lang() === 'zh' ? window.yoreAds?.privacyZh || '/zh-TW/privacy#ads' : window.yoreAds?.privacyEn || '/privacy#ads';
}

function unavailableNotice(): string {
  switch (window.yoreAds?.unavailableReason?.()) {
    case 'region': return t('adRegion');
    case 'regionCheck': return t('adRegionCheck');
    case 'sdkLoad': return t('adSdkLoad');
    case 'sdkTimeout': return t('adTimedOut');
    default: return t('adLoadingFailed');
  }
}

// Read the existing offer only. Opening Settings must never request another ad.
function adStatusText(ctrl: GameController, offered: boolean): string {
  switch (window.yoreAds?.status?.()) {
    case 'loading': return t('adLoading');
    case 'unavailable': return unavailableNotice();
    case 'ready': {
      const left = ctrl.state.rushReadyAt - ctrl.now();
      if (left > 0) return t('adCooldown', { time: fmtTime(Math.ceil(left / 1000)) });
      if (offered) return t('adOfferReady');
      return window.yoreAds?.lastBreakStatus?.() ? rewardNotice() : t('adNotReady');
    }
    default: return '';
  }
}

function rewardNotice(): string {
  switch (window.yoreAds?.lastBreakStatus?.()) {
    case 'dismissed': return t('rushSkipped');
    case 'frequencyCapped': return t('adLimit');
    case 'noAdPreloaded':
    case 'notReady': return t('adNotReady');
    case 'timeout': return t('adTimedOut');
    default: return t('rushFail');
  }
}

// Consent only enables future offers. The player must still choose each reward separately.
function showAdChoices(back?: () => void): void {
  const body = el('div', {}, [
    el('h2', {}, [t('adPreferences')]),
    el('p', {}, [t('adExplanation')]),
    el('a', { href: adPrivacyUrl(), target: '_blank', rel: 'noopener', class: 'ad-privacy' }, [t('adPrivacy'), ' ', icon('external')]),
  ]);
  const actions = el('div', { class: 'actions' });
  body.append(actions);
  const close = openModal(body, { dismissable: !back });
  for (const choice of ['no', 'yes'] as const) {
    const button = el('button', { class: 'btn', 'data-ad-choice': choice }, [t(choice === 'yes' ? 'adAllow' : 'adDecline')]);
    button.onclick = () => {
      if (!window.yoreAds?.choose?.(choice)) toast(t('adSaveFailed'));
      close();
      back?.();
    };
    actions.append(button);
  }
}

function showSettings(ctrl: GameController): void {
  const body = el('div', {}, [
    el('h2', {}, [t('settings')]),
    el('p', { class: 'small muted' }, [t('settingsBody', { p: ctrl.platform.name })]),
  ]);
  const langRow = el('div', { class: 'row settings-row' }, [el('span', {}, [`${t('language')}: ${t('langName')}`]), el('button', { class: 'btn', id: 'btn-lang-switch' }, [t('switchLang')])]);
  const soundBtn = el('button', { class: 'btn', id: 'btn-sound-switch', 'aria-label': t('sound') });
  const musicBtn = el('button', { class: 'btn', id: 'btn-music-switch', 'aria-label': t('music') });
  const setSwitch = (button: HTMLButtonElement, on: boolean) => {
    button.replaceChildren(icon(on ? 'speaker' : 'muted'), ' ', t(on ? 'on' : 'off'));
    button.setAttribute('aria-pressed', String(on));
  };
  const syncSound = () => {
    setSwitch(soundBtn, ctrl.state.sound);
    setSwitch(musicBtn, ctrl.state.sound && ctrl.state.music);
    musicBtn.disabled = !ctrl.state.sound;
  };
  soundBtn.onclick = () => { ctrl.toggleSound(); syncSound(); };
  musicBtn.onclick = () => { ctrl.toggleMusic(); syncSound(); };
  syncSound();
  body.append(
    el('div', { class: 'row settings-row' }, [el('span', {}, [t('sound')]), soundBtn]),
    el('div', { class: 'row settings-row' }, [el('span', {}, [t('music')]), musicBtn]),
    langRow,
  );
  if (ctrl.platform.name !== 'crazygames') {
    const studio = el('a', { id: 'btn-studio', class: 'btn', href: './studio.html?lang=' + lang() }, [t('openStudio')]);
    studio.onclick = () => ctrl.save();
    body.append(el('div', { class: 'row settings-row' }, [el('span', {}, [t('soundStudio')]), studio]));
  }
  if (window.yoreAds && ctrl.platform.name === 'adsense') {
    const link = (href: string, ...label: (Node | string)[]) => el('a', { href, target: '_blank', rel: 'noopener' }, [...label, ' ', icon('external')]);
    const links = el('div', { class: 'settings-row settings-links' }, [
      link(adPrivacyUrl(), t('adSettings')),
    ]);
    const url = window.yoreAds.supportUrl;
    if (url?.startsWith('https://')) links.append(link(url, icon('coffee'), ' ', t('support')));
    body.append(links, el('p', { id: 'settings-ad-status', class: 'small muted', hidden: '' }));
  }
  const actions = el('div', { class: 'actions' });
  const replay = el('button', { class: 'btn', id: 'btn-tutorial-reset' }, [t('resetTutorial')]);
  const reset = el('button', { class: 'btn', id: 'btn-hard-reset' }, [t('wipe')]);
  const ok = el('button', { class: 'btn primary' }, [t('close')]);
  actions.append(replay, reset, ok); body.append(actions);
  replay.onclick = () => { ctrl.resetTutorial(); close(); };
  langRow.querySelector<HTMLButtonElement>('#btn-lang-switch')!.onclick = () => switchLang(ctrl);
  const close = openModal(body); ok.onclick = close;
  reset.onclick = () => {
    if (reset.dataset.armed !== '1') { reset.dataset.armed = '1'; reset.textContent = t('wipeConfirm'); return; }
    ctrl.hardReset(); close(); toast(t('wiped'));
  };
}

/** Keep the free claim available even if the ad bridge never loads. */
export function showOfflineModal(ctrl: GameController): void {
  const p = ctrl.pendingOffline;
  if (!p) return;
  const body = el('div', {}, [
    el('h2', {}, [t('welcomeBack')]),
    el('p', {}, [t(p.capped ? 'offlineBodyLong' : 'offlineBody', { t: fmtTime(p.seconds), h: offlineHours(ctrl.state), p: Math.round(offlineRate(ctrl.state) * 100), tail: Math.round(OFFLINE.tailRate * 100) })]),
    el('div', { class: 'big', id: 'offline-amount' }, [icon('macaron', t('macarons'), 4), ' ', fmt(p.amount)]),
  ]);
  const actions = el('div', { class: 'actions offline-options' });
  const claim = el('button', { class: 'btn primary', id: 'btn-offline-claim' }, [t('collect', { n: fmt(p.amount) })]);
  const dbl = el('button', { class: 'btn', id: 'btn-offline-double' }, [t('collect2x', { n: fmt(2 * p.amount) })]);
  dbl.hidden = !ctrl.platform.rewardAvailable('offline_double');
  actions.append(claim, dbl); body.append(actions);
  if (ctrl.platform.name === 'adsense' && window.yoreAds?.choose) {
    const choose = el('button', { class: 'btn', id: 'btn-offline-preferences' }, [t('adPreferences')]);
    choose.hidden = window.yoreAds.status?.() !== 'ask';
    choose.onclick = () => showAdChoices(() => showOfflineModal(ctrl));
    actions.append(choose);
    body.append(el('p', { id: 'offline-ad-status', role: 'status', hidden: '' }));
  }
  const close = openModal(body, { dismissable: false });
  const collect = async (watchAd: boolean) => {
    if (claim.disabled || ctrl.pendingOffline !== p) return;
    claim.disabled = dbl.disabled = true;
    const doubled = await ctrl.collectOffline(watchAd);
    close();
    if (watchAd && !doubled) toast(t('adUnavailable'));
  };
  claim.onclick = () => collect(false);
  dbl.onclick = () => collect(true);
}
