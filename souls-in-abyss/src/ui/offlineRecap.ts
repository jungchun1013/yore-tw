import { lang, t, tr } from '../core/i18n';
import { RARITY } from '../data/items';
import type { OfflineRecap } from '../game/engine';
import { OFFLINE_CAP } from '../game/state';
import { icon } from './icons';

function signed(value: number): string {
  const n = Math.trunc(value);
  return (n > 0 ? '+' : '') + (n || 0).toLocaleString('en-US');
}

function duration(seconds: number): string {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60;
  const hours = tr({zh:`${h} 小時`, en:`${h}h`});
  const minutes = tr({zh:`${m} 分鐘`, en:`${m} min`});
  const time = [h && hours, m && minutes].filter(Boolean).join(' ');
  return seconds >= OFFLINE_CAP ? tr({zh:`${time}（上限）`, en:`${time} (cap)`}) : time;
}

/** The dialog lives outside the scaled game and the panels that refresh during combat. */
function openRecap(): HTMLDialogElement {
  const current = document.querySelector<HTMLDialogElement>('dialog#recap[open]');
  if (current) return current;
  const box = document.createElement('dialog');
  box.id = 'recap';
  box.className = 'box';
  box.setAttribute('aria-labelledby', 'recap-title');
  box.innerHTML = `<div class="recap-body" tabindex="0" role="region" aria-labelledby="recap-title"></div>
    <footer><button id="recap-confirm" class="wide" autofocus>${tr({zh:'確認', en:'Confirm'})}</button></footer>`;
  // Dismissing is explicit. Rewards have already been saved.
  box.oncancel = e => e.preventDefault();
  box.querySelector('button')!.onclick = () => { box.close(); box.remove(); };
  document.body.appendChild(box);
  return box;
}

/** Keep a short copy of each settlement in the combat log after confirmation. */
export function showOfflineRecap(seconds: number, r: OfflineRecap): string {
  const time = duration(seconds);
  const units = (n: number) => lang === 'zh' ? `${n} 件` : `${n} ${n === 1 ? 'item' : 'items'}`;
  const row = (label: string, value: string | number, color = '') =>
    `<div><dt>${label}</dt> <dd class="${color}">${value}</dd></div>`;
  const change = (label: string, value: number) =>
    row(label, signed(value), value < 0 ? 'down' : value > 0 ? 'up' : '');
  const levels = `${r.levelFrom} → ${r.levelTo}`;
  const age = r.ageFrom === r.ageTo ? r.ageTo : `${r.ageFrom} → ${r.ageTo}`;
  const lost = r.pickedUp - r.items;
  const total = r.pickedUp + r.autoSold + r.missed;
  const picked = tr({zh:'入包', en:'Picked up'});
  const sold = tr({zh:'自動賣出', en:'Auto-sold'});
  const lostLabel = tr({zh:'遺失', en:'Lost'});
  const full = r.missed ? tr({zh:`背包已滿，未能拾取 ${r.missed} 件裝備。`, en:`Bag full. Left ${units(r.missed)} behind.`}) : '';
  const rarity = RARITY.map((type, i) => r.byRarity[i]
    ? `<span><i style="background:${type.color}"></i>${tr(type.name)} ${r.byRarity[i]}</span>` : '').join('');

  const box = openRecap();
  const body = box.querySelector<HTMLElement>('.recap-body')!;
  // A player can switch away twice before acknowledging. Keep both periods in one dialog.
  body.insertAdjacentHTML('afterbegin', `<section>
    <header><h2${box.open ? '' : ' id="recap-title"'}>${icon('int')}${t('offline')}</h2><span>${time}</span></header>
    <dl class="recap-growth">
      ${row(tr({zh:'等級', en:'Level'}), levels, r.xpLv < 0 ? 'down' : 'up')}
      ${row(tr({zh:'年齡', en:'Age'}), age)}
    </dl>
    <dl class="recap-stats">
      ${change(t('exp'), r.xp)}${change(tr({zh:'金幣', en:'Gold'}), r.gold)}
      ${row(t('kills'), r.kills)}${row(t('deaths'), r.deaths)}
      ${change(tr({zh:'技能點', en:'Skill points'}), r.ap)}${change(t('navPets'), r.pals)}
      ${r.titles ? change(t('navTitles'), r.titles) : ''}
    </dl>
    <div class="recap-loot">${icon('bag')}${tr({zh:'戰利品', en:'Gear drops'})} <span>${units(total)}</span></div>
    ${rarity ? `<div class="recap-rarity">${rarity}</div>` : ''}
    <dl class="recap-gear">
      ${row(picked, units(r.pickedUp))}${row(sold, units(r.autoSold))}
      ${lost ? row(lostLabel, units(lost), 'down') : ''}
    </dl>
    ${full ? `<p class="down">${full}</p>` : ''}
  </section>`);
  if (!box.open) box.showModal();
  body.scrollTop = 0;
  return [t('offline'), time, `${t('lv')} ${levels}`, `${t('exp')} ${signed(r.xp)}`, `${t('gold')} ${signed(r.gold)}`,
    `${t('kills')} ${r.kills}`, `${t('deaths')} ${r.deaths}`, `${t('ap')} ${signed(r.ap)}`,
    `${picked} ${units(r.pickedUp)}`, `${sold} ${units(r.autoSold)}`, lost ? `${lostLabel} ${units(lost)}` : '', full].filter(Boolean).join(' · ');
}
