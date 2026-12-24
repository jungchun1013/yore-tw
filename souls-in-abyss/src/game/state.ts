import { recordEvent } from './chronicle';
import { defaultFilters } from './recruitment';
import { rollPetSkills } from '../data/pet-skills';
import { OLD_PETS, petOf } from '../data/pets';
import { randomDye } from '../data/creatures';
import { PRIMARY, type Save, type StatKey } from './types';
import { makeItem } from './loot';

export const SAVE_KEY = 'soulsinabyss.save';
export const SAVE_VERSION = 10;
export const YEAR_SEC = 20 * 60;     // one year of age per 20 real minutes
export const REBIRTH_AGE = 20;
export const LEGACY_RATE = 0.1;
export const OFFLINE_CAP = 6 * 3600;
export const SAN_MAX = 100;

export const zeroStats = (): Record<StatKey, number> => Object.fromEntries(PRIMARY.map(k => [k, 0])) as Record<StatKey, number>;

export function newSave(name: string, race: string, age: number): Save {
  const s: Save = {
    v: SAVE_VERSION, name, race, age, ageT: 0, lvl: 1, xp: 0,
    grown: zeroStats(), legacy: zeroStats(),
    gold: 0, ap: 5, skills: {}, equip: {}, bag: [], nextUid: 1,
    area: 'meadow', visited: ['meadow'], fieldbook: {}, chronicle: [], bosses: {}, palFilters: defaultFilters(), pets: [], activePet: null, titles: [],
    counters: { kills: 0, deaths: 0, rebirths: 0, bestPlus: 0, fateLines: 0, deepest: 0, playSec: 0 },
    autoSell: 1, san: SAN_MAX, pact: null, offers: null, lastSeen: Date.now(),
  };
  recordEvent(s, 'arrival', s.area);
  s.equip.weapon = makeItem(s, 1, 0, 'weapon', 'medium');
  s.equip.body = makeItem(s, 1, 0, 'body', 'light');
  return s;
}

/** Each entry upgrades a save from version i to i+1. Add one here whenever Save changes shape. */
const MIGRATIONS: ((s: any) => void)[] = [];
MIGRATIONS[2] = s => { s.pact = null; s.offers = null; s.san = 100; }; // v2 -> v3: gifts, curses, sanity
MIGRATIONS[3] = s => { // v3 -> v4: accessories become rings and necklaces in their own slots, gloves become leggings, shields appear
  const ACC: [string, number][] = [['ring', 0], ['neck', 1], ['neck', 2], ['ring', 3], ['neck', 4]];
  const fix = (it: any) => {
    if (it && it.kind === 'acc') { const [kind, name] = ACC[it.name] || ACC[0]; it.kind = kind; it.name = name; }
    if (it && it.kind === 'hands') it.kind = 'legs';
    return it;
  };
  s.bag.forEach(fix);
  if (s.equip.hands) { s.equip.legs = fix(s.equip.hands); delete s.equip.hands; }
  for (const slot of ['acc1', 'acc2']) {
    const it = fix(s.equip[slot]); delete s.equip[slot];
    if (!it) continue;
    if (s.equip[it.kind]) s.bag.push(it); else s.equip[it.kind] = it;
  }
};
MIGRATIONS[9] = s => {
  s.bosses = {};
  s.chronicle = [];
  s.palFilters = defaultFilters();
  // Start the timeline where the player is. Older saves do not date their discoveries.
  recordEvent(s, 'arrival', s.area);
};
MIGRATIONS[8] = s => { s.fieldbook = {}; }; // v8 had no per-species encounters
MIGRATIONS[7] = s => { for (const p of s.pets) p.skillIds = rollPetSkills(); };
MIGRATIONS[6] = s => { // v6 -> v7: pals are picked up like loot, several of a kind allowed; each gets its own uid and the active one is named by it
  s.nextUid = s.nextUid || 1;
  for (const p of (s.pets = s.pets || [])) p.uid = s.nextUid++;
  s.activePet = s.pets.find((p: any) => p.key === s.activePet)?.uid ?? null;
};
MIGRATIONS[5] = s => { // v5 -> v6: pals are now monsters you defeat; old pals become the closest new one, each with a dye
  const seen = new Set<string>();
  s.pets = (s.pets || []).map((p: any) => ({ ...p, key: OLD_PETS[p.key] })).filter((p: any) => p.key && !seen.has(p.key) && seen.add(p.key))
    .map((p: any) => ({ ...p, dye: randomDye(petOf(p.key)!.art) }));
  s.activePet = s.activePet && OLD_PETS[s.activePet] && s.pets.some((p: any) => p.key === OLD_PETS[s.activePet]) ? OLD_PETS[s.activePet] : (s.pets[0]?.key ?? null);
};
MIGRATIONS[4] = s => { // v4 -> v5: the Magic tier is gone; magic items become basic (they keep their affix), higher tiers move down one
  const fix = (it: any) => { if (it && it.rarity > 0) it.rarity -= 1; };
  s.bag.forEach(fix); Object.values(s.equip).forEach(fix);
  s.autoSell = [0, 1, 1, 2, 3, 4][s.autoSell] ?? 1;
};

export function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if ((s.v || 0) < 2) return null; // v1 was the first prototype with a different stat model
    while (s.v < SAVE_VERSION) { MIGRATIONS[s.v]?.(s); s.v++; }
    return s as Save;
  } catch (e) { return null; }
}
export function writeSave(s: Save, timestamp = Date.now()): boolean {
  s.lastSeen = timestamp;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    return true;
  } catch { return false; }
}
export function clearSave(): void { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
