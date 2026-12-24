import { PET_SKILLS } from '../data/pet-skills';
import { PAL_SIZE, PETS } from '../data/pets';
import { NOTE_THRESHOLDS } from './fieldbook';
import type { PetState, Save } from './types';

export type PalFilters = {
  mode: 'all' | 'dye' | 'species' | 'off';
  healers: boolean;
  reserve: boolean;
  bossPriority: boolean;
};

export const defaultFilters = (): PalFilters => ({
  mode: 'dye', healers: false, reserve: true, bossPriority: true,
});

export const BOSS_SLOTS = 2;

/** The second observation reveals affinity once a colour has been seen through the mist. */
export function canRecruit(s: Save, monKey: string): boolean {
  const entry = s.fieldbook[monKey];
  return !!entry && entry.fights >= NOTE_THRESHOLDS[1] && entry.dyes.length > 0
    && PETS.some(p => p.mon === monKey);
}

/** Conditional on a friendly encounter. Ratio is hero CP / monster CP at full health. */
export function captureChance(ratio: number, luck: number, boss: boolean, losses: number): number {
  const r = Math.max(0, Math.min(4, ratio));
  // The field trial's power curve passes through 1%, 25%, 50% at 1x, 2x, 4x.
  const ordinary = r <= 1 ? .01 * r * r : r <= 2 ? .01 + .24 * (r - 1) : .25 + .125 * (r - 2);
  const base = boss ? Math.max(.25, ordinary) / (1 + 2 * Math.max(0, losses)) : ordinary;
  // Starting races have 10–16 LUK. Every 40 points above 10 gives the
  // equivalent of another try, without consuming another combat RNG roll.
  return luck <= 10 ? base : 1 - (1 - base) ** (1 + (luck - 10) / 40);
}

/** Check both rolled skills, including the one that wakes at Lv 10. */
export function acceptPal(s: Save, pet: PetState, boss: boolean): boolean {
  const f = s.palFilters;
  if (f.mode === 'off' || s.pets.length >= PAL_SIZE) return false;
  if (boss && f.bossPriority) return true;
  if (!boss && f.reserve && s.pets.length >= PAL_SIZE - BOSS_SLOTS) return false;
  if (f.mode !== 'all' && s.pets.some(p => p.key === pet.key && (f.mode === 'species' || p.dye === pet.dye))) return false;
  return !f.healers || PET_SKILLS.some(sk => sk.effect === 'heal' && pet.skillIds.includes(sk.id));
}
