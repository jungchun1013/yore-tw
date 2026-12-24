import { AREAS, MON } from '../data/areas';
import { CREATURE_DYES } from '../data/creatures';
import { AFFIXES, BAG_SIZE, NAMES, RARITY, SMITH_MAX, WEIGHT_KEYS } from '../data/items';
import { curseOf, giftOf, PACT_OFFERS, type Pact } from '../data/pacts';
import { PET_SKILLS } from '../data/pet-skills';
import { BOND_MAX, BOND_SEC, PAL_SIZE, PETS, petOf, petXpNeed } from '../data/pets';
import { RACES } from '../data/races';
import { MAD_KEYS } from '../data/sanity';
import { canToggle, MAX_RANK, SKILLS } from '../data/skills';
import { TITLES } from '../data/titles';
import { REBIRTH_HISTORY_LIMIT, type ChronicleEvent } from './chronicle';
import { SAN_MAX, SAVE_VERSION, YEAR_SEC } from './state';
import { xpNeed } from './stats';
import { PRIMARY, SLOT_OF, SLOTS, twoHanded, type Item, type PetState, type Save } from './types';

export const MAX_BACKUP_BYTES = 512 * 1024;

/** Same JSON as local storage. Taking a snapshot must not change the live clock. */
export function stringifyBackup(s: Save): string {
  return JSON.stringify({ ...s, lastSeen: Date.now() });
}

const range = (n: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isFinite(n) && n >= min && n <= max;
const integer = (n: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const fields = (v: object, keys: readonly string[]) => v !== null && typeof v === 'object' &&
  !Array.isArray(v) && Object.keys(v).every(k => keys.includes(k));
const unique = (xs: string[], valid: (x: string) => boolean) =>
  Array.isArray(xs) && new Set(xs).size === xs.length && xs.every(x => typeof x === 'string' && valid(x));
const race = (key: string) => RACES.some(r => r.key === key);
const area = (key: string) => AREAS.some(a => a.key === key);
const pact = (p: Pact) => Array.isArray(p) && p.length === 2 && !!giftOf(p[0]) && !!curseOf(p[1]);
const stats = (v: Save['grown']) => fields(v, PRIMARY) && PRIMARY.every(k => range(v[k], 0, 1e8));
const maxItemLevel = Math.max(...AREAS.map(a => a.max));

function item(it: Item): boolean {
  if (!fields(it, ['uid','kind','weight','ilvl','rarity','plus','affixes','name']) ||
      !Object.keys(SLOT_OF).includes(it.kind) || (it.weight !== undefined && !WEIGHT_KEYS.includes(it.weight))) return false;
  const names = NAMES[it.weight ? it.kind + '.' + it.weight : it.kind];
  // A migrated basic item can retain an old Magic affix.
  return !!names && integer(it.name, 0, names.length - 1) && integer(it.ilvl, 1, maxItemLevel) &&
    integer(it.rarity, 0, RARITY.length - 1) && integer(it.plus, 0, SMITH_MAX) &&
    Array.isArray(it.affixes) && it.affixes.length <= 5 && it.affixes.every(m =>
      AFFIXES.some(a => m?.key === a.key && fields(m, ['key',a.kind]) && range(m[a.kind]!, 0, a.kind === 'mul' ? 1 : 500)));
}

function pal(p: PetState): boolean {
  const def = petOf(p?.key);
  return !!def && fields(p, ['key','boss','uid','lvl','xp','bond','bondT','dye','skillIds','disabledSkills']) &&
    (p.boss === undefined || typeof p.boss === 'boolean') &&
    (p.dye === undefined || CREATURE_DYES[def.art].includes(p.dye)) &&
    integer(p.lvl, 1, 100000) && range(p.xp, 0, petXpNeed(p.lvl)) &&
    integer(p.bond, 0, BOND_MAX) && range(p.bondT, 0, BOND_SEC + 30) &&
    unique(p.skillIds, id => PET_SKILLS.some(sk => sk.id === id)) && p.skillIds.length === 2 &&
    (p.disabledSkills === undefined || unique(p.disabledSkills, id => p.skillIds.includes(id)));
}

function event(e: ChronicleEvent): boolean {
  if (!fields(e, ['kind','key','area','life','age']) || !area(e.area) || !integer(e.life) || !integer(e.age, 10, 1e7)) return false;
  switch (e.kind) {
    case 'arrival': return e.key === e.area;
    case 'victory': return MON.some(m => m.key === e.key);
    case 'companion': return PETS.some(p => p.mon === e.key);
    case 'rebirth': return race(e.key);
    default: return false;
  }
}

function journal(s: Save): boolean {
  if (!Array.isArray(s.chronicle) || s.chronicle.length > AREAS.length + MON.length + PETS.length + REBIRTH_HISTORY_LIMIT ||
      !s.chronicle.every(event) || !fields(s.fieldbook, MON.map(m => m.key)) || !fields(s.bosses, AREAS.map(a => a.key))) return false;
  for (const [key, entry] of Object.entries(s.fieldbook)) {
    const mon = MON.find(m => m.key === key)!;
    if (!fields(entry, ['fights','dyes']) || !integer(entry.fights) ||
        !unique(entry.dyes, d => (mon.dyes ?? CREATURE_DYES[mon.art]).includes(d))) return false;
  }
  for (const [key, b] of Object.entries(s.bosses)) {
    const place = AREAS.find(a => a.key === key)!;
    const mon = place.mons.find(m => m.boss);
    if (!mon || !b || !fields(b, ['key','hp','lvl','dye','friendly','losses']) || b.key !== mon.key ||
        !integer(b.lvl, place.min, place.max) || !range(b.hp, Number.MIN_VALUE, 1e8) || !integer(b.losses) ||
        typeof b.friendly !== 'boolean' || !(mon.dyes ?? CREATURE_DYES[mon.art]).includes(b.dye)) return false;
  }
  return true;
}

function valid(s: Save): boolean {
  if (!fields(s, ['v','name','race','age','ageT','lvl','xp','grown','legacy','gold','ap','skills','equip','bag',
    'nextUid','area','skillsOff','madRoll','peakLvl','visited','fieldbook','chronicle','palFilters','bosses',
    'pets','activePet','titles','counters','autoSell','bagSort','san','pact','offers','lastSeen'])) return false;
  if (s.v !== SAVE_VERSION || typeof s.name !== 'string' || !s.name.trim() || s.name.length > 12 ||
      /[\x00-\x1f\x7f]/.test(s.name) || !race(s.race) || !area(s.area) ||
      !integer(s.lastSeen, 1, Date.now() + 86400000) || !integer(s.age, 10, 1e7) || !range(s.ageT, 0, YEAR_SEC) ||
      !integer(s.lvl, 1, 100000) || !range(s.xp, 0, xpNeed(s.lvl)) || !range(s.san, 0, SAN_MAX) ||
      !range(s.gold) || !integer(s.ap) || !stats(s.grown) || !stats(s.legacy) ||
      (s.peakLvl !== undefined && !integer(s.peakLvl, 1, 100000))) return false;
  const c = s.counters, f = s.palFilters;
  if (!fields(c, ['kills','deaths','rebirths','bestPlus','fateLines','deepest','playSec','collapses']) ||
      ![c.kills,c.deaths,c.rebirths,c.fateLines].every(n => integer(n)) || (c.collapses !== undefined && !integer(c.collapses)) ||
      !integer(c.bestPlus, 0, SMITH_MAX) || !integer(c.deepest, 0, AREAS.length - 1) || !range(c.playSec) ||
      !fields(f, ['mode','healers','reserve','bossPriority']) || !['all','dye','species','off'].includes(f.mode) ||
      ![f.healers,f.reserve,f.bossPriority].every(v => typeof v === 'boolean')) return false;
  if (!Array.isArray(s.bag) || s.bag.length > BAG_SIZE || !s.bag.every(item) || !fields(s.equip, SLOTS) ||
      !Object.entries(s.equip).every(([slot,it]) => item(it) && SLOT_OF[it.kind] === slot) ||
      (twoHanded(s.equip.weapon) && s.equip.off) || !integer(s.autoSell, 0, RARITY.length - 1) ||
      (s.bagSort !== undefined && !['new','rarity','slot','cp'].includes(s.bagSort)) ||
      !Array.isArray(s.pets) || s.pets.length > PAL_SIZE || !s.pets.every(pal) ||
      (s.activePet !== null && !s.pets.some(p => p.uid === s.activePet))) return false;
  const ids = [...Object.values(s.equip), ...s.bag, ...s.pets].map(it => it.uid);
  if (!integer(s.nextUid, 1) || !ids.every(id => integer(id, 1, s.nextUid - 1)) || new Set(ids).size !== ids.length) return false;
  return fields(s.skills, SKILLS.map(k => k.key)) && Object.values(s.skills).every(v => integer(v, 0, MAX_RANK)) &&
    (s.skillsOff === undefined || unique(s.skillsOff, canToggle)) &&
    (s.madRoll === undefined || (fields(s.madRoll, MAD_KEYS) && Object.values(s.madRoll).every(n => integer(n, -50, 10)))) &&
    (s.visited === undefined || unique(s.visited, area)) && unique(s.titles, k => TITLES.some(t => t.key === k)) &&
    (s.pact === null || pact(s.pact)) && (s.offers === null || (Array.isArray(s.offers) &&
      s.offers.length === PACT_OFFERS && s.offers.every(pact))) && journal(s);
}

/** Only a validated current-version save may reach the overwrite confirmation. */
export function parseBackup(raw: string): Save | null {
  if (typeof raw !== 'string' || raw.length > MAX_BACKUP_BYTES || new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES) return null;
  try {
    const s = JSON.parse(raw);
    // Names pasted into earlier builds can contain a tab.
    if (typeof s?.name === 'string') s.name = s.name.replace(/\t/g, ' ');
    return valid(s) ? s : null;
  } catch {
    return null;
  }
}
