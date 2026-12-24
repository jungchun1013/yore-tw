import { tr } from '../core/i18n';
import { PAL_SIZE } from '../data/pets';
import { BOSS_SLOTS, type PalFilters } from '../game/recruitment';
import type { L, Save } from '../game/types';
import { badges } from './badges';
import { icon } from './icons';
import './palFilters.css';

const modes: Record<PalFilters['mode'], L> = {
  all: { zh: '全部收留', en: 'Keep all' },
  dye: { zh: '新物種或新色', en: 'New kind or dye' },
  species: { zh: '只收新物種', en: 'New kinds only' },
  off: { zh: '暫停收服', en: 'Pause taming' },
};

export function palFiltersHtml(s: Save, open: boolean): string {
  const f = s.palFilters;
  const slots = PAL_SIZE - s.pets.length;
  const summary = f.mode === 'off' ? tr(modes.off)
    : slots <= 0 ? tr({ zh: '夥伴欄已滿', en: 'No space' })
    : f.reserve && slots <= BOSS_SLOTS ? tr({ zh: '僅餘頭目空位', en: 'Boss slots only' })
    : tr(modes[f.mode]);
  const toggle = (key: Exclude<keyof PalFilters, 'mode'>, label: L, mark: string) =>
    `<button data-a="palToggle" data-k="${key}" aria-pressed="${f[key]}">${tr(label)}<span aria-hidden="true">${mark}</span></button>`;
  return `<div class="pal-filters">
    <button data-a="palFilters" aria-expanded="${open}">
      ${tr({ zh: '自動收留', en: 'Auto-keep' })}<small>${summary}</small>
    </button>
    ${open ? `<div class="pal-modes">${Object.entries(modes).map(([key, label]) =>
      `<button data-a="palMode" data-k="${key}" aria-pressed="${key === f.mode}">${tr(label)}</button>`
    ).join('')}</div>
    ${toggle('healers', { zh: '只收有治療技能者（含 Lv 10）', en: 'Healing skill (incl. Lv 10)' }, icon('heart', 'gi sm'))}
    ${toggle('reserve', { zh: '最後兩格留給頭目', en: 'Last two slots for bosses' }, badges(true, false))}
    ${toggle('bossPriority', { zh: '頭目略過重複與技能限制', en: 'Bosses bypass filters' }, badges(true, true))}` : ''}
  </div>`;
}
