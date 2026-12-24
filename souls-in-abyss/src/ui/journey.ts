import { num } from '../core/fmt';
import { t, tr } from '../core/i18n';
import { AREAS } from '../data/areas';
import { RARITY } from '../data/items';
import { rankCost } from '../data/skills';
import { AREA_CP } from '../game/monsters';
import type { Save } from '../game/types';
import { icon } from './icons';

/** A single entry in Exploration Notes. Recompute from the current run, including after a reload. */
export function journeyHtml(s: Save, cp: number): string {
  if (s.counters.rebirths) return '';
  const current = AREAS.findIndex(a => a.key === s.area);
  if (current < 0) return '';
  const link = (key: string, label: string) =>
    `<button data-a="${key === 'meadow' ? 'go' : 'view'}" data-k="${key}">${label} <span aria-hidden="true">▶</span></button>`;
  const note = (zh: string, en: string, links: string) =>
    `<article class="journal-note" id="journey"><header>${icon('int','gi sm')}${tr(AREAS[current].name)}</header><p>${tr({zh,en})}</p>${links}</article>`;
  const power = num(cp);
  if (current > 0 && cp < AREA_CP[current]) {
    const target = num(AREA_CP[current]);
    return note(`這裡的建議戰力是 ${target}，我只有 ${power}。倒下後會自動復活，也能先回草原整備。`,
      `My CP is ${power}. The suggested CP here is ${target}. If I fall, I revive automatically. I can also return to the meadow to regroup.`,
      link('meadow', tr({zh:'回啟程草原', en:'Back to meadow'})));
  }
  if (!Object.values(s.skills).some(Boolean) && s.ap >= rankCost(0)) {
    return note(`戰鬥會自動進行。按技能旁的 ↑，花 ${rankCost(0)} 點技能點就能學一招。學會後會自動施展，轉生後也記得。`,
      `I fight automatically. I can use ↑ to learn a skill for ${rankCost(0)} AP. My skills work on their own and stay with me after rebirth.`,
      link('skills', t('navSkills')));
  }
  const map = link('map', t('navMap'));
  const next = AREAS[current + 1];
  if (!next) return note('已抵達深淵迴廊。每次交手，生物誌上就多一道刻痕。',
    'I reached the Abyss. Each encounter leaves a mark in my bestiary.', map);
  const place = tr(next.name), target = num(AREA_CP[current + 1]);
  const rarity = !s.bag.length && s.autoSell ? tr(RARITY[s.autoSell].name) : '';
  const gear = rarity ? tr({
    zh:`低於「${rarity}」的裝備會自動賣出，能在背包裡調整。`,
    en:`Gear below ${rarity} sells automatically. I can change this in my bag.`,
  }) : tr({zh:'換裝前，可以先在背包裡比較戰力。',en:'I can compare gear in my bag before equipping it.'});
  return note(`我的戰力是 ${power}，${place}的建議戰力是 ${target}。${gear}`,
    `My CP is ${power}. The suggested CP for ${place} is ${target}. ${gear}`, link('bag', t('navBag')) + map);
}
