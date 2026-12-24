import { pct } from '../core/fmt';
import { t, tr } from '../core/i18n';
import { ageGrowth, raceOf } from '../data/races';
import { TITLES } from '../data/titles';
import { planRebirth } from '../game/actions';
import { LEGACY_RATE } from '../game/state';
import { derive } from '../game/stats';
import { PRIMARY, type Save, type StatKey } from '../game/types';

/** Keep quarter-level growth at its actual precision (0.25 × 10% = 0.025).
 * The two starting values follow the character sheet's integer display. */
export function legacyRows(s: Save, race: string, age: number, pact: number): string {
  const { gain, changes } = planRebirth(s, race, age, pact);
  const next = { ...s, ...changes };
  // Account for titles unlocked on this very rebirth, without awarding any in the preview.
  next.titles = [...s.titles];
  for (const title of TITLES) {
    if (!next.titles.includes(title.key) && title.test(next.counters, next)) next.titles.push(title.key);
  }
  const r = raceOf(next.race), growth = ageGrowth(r, next.age), stats = derive(next);
  const row = (id: string, label: string, value: (k: StatKey) => number, increase = false) =>
    `<tr class="rb-${id}"><th scope="row">${label}</th>${PRIMARY.map(k => {
      const n = Number(value(k).toFixed(3));
      return `<td>${increase && n > 0 ? '+' : ''}${n}</td>`;
    }).join('')}</tr>`;
  return [
    row('race', tr({zh:'種族基礎',en:'Race'}), k => r.base[k]),
    s.counters.rebirths ? row('prior', tr({zh:'歷世累積',en:'Past lives'}), k => s.legacy[k], true) : '',
    row('gain', tr({zh:`本世 ${pct(LEGACY_RATE)}`,en:`Keep ${pct(LEGACY_RATE)}`}), k => gain[k], true),
    row('base', tr({zh:'新生基礎',en:'New base'}), k => Math.round(r.base[k] + next.legacy[k])),
    row('total', tr({zh:'含加成',en:'With buffs'}), k => Math.round(stats.prim[k])),
    row('growth', t('ageGrowth'), k => growth[k], true),
  ].join('');
}
