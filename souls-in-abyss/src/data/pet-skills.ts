import type { L, PetState } from '../game/types';
import { pick } from '../core/rng';

export interface PetSkill {
  id: string;
  name: L;
  mp: number; // percent of the pal's maximum
  cooldown: number;
  effect: 'heal' | 'magic' | 'strike';
  power: number;
}

export const PET_SKILLS: PetSkill[] = [
  { id:'moonwell', name:{zh:'月露',en:'Moon Dew'}, mp:11, cooldown:10, effect:'heal', power:14 },
  { id:'starfall', name:{zh:'墜星',en:'Starfall'}, mp:12, cooldown:9, effect:'magic', power:2.4 },
  { id:'blossom', name:{zh:'花雨',en:'Petal Rain'}, mp:16, cooldown:12, effect:'heal', power:22 },
  { id:'thorn', name:{zh:'荊刺',en:'Thorn'}, mp:8, cooldown:7, effect:'magic', power:1.9 },
  { id:'provisions', name:{zh:'緊急口糧',en:'Rations'}, mp:15, cooldown:15, effect:'heal', power:20 },
  { id:'chomp', name:{zh:'猛咬',en:'Chomp'}, mp:10, cooldown:10, effect:'strike', power:2.6 },
  { id:'gale', name:{zh:'風暴',en:'Tempest'}, mp:16, cooldown:16, effect:'magic', power:2.8 },
  { id:'dive', name:{zh:'突襲',en:'Rush'}, mp:9, cooldown:8, effect:'strike', power:2.3 },
];

export function rollPetSkills(): string[] {
  const first = pick(PET_SKILLS);
  return [first.id, pick(PET_SKILLS.filter(sk => sk !== first)).id];
}

export function petSkills(p: PetState) {
  p.skillIds ??= rollPetSkills();
  return p.skillIds.map((id, slot) => ({
    ...PET_SKILLS.find(sk => sk.id === id)!,
    level: slot === 0 ? 1 : 10,
  }));
}

export const skillPower = (skill: PetSkill, level: number) =>
  Math.round(skill.power * (level >= 30 ? 1.25 : 1) * 100) / 100;

export function canAutoCast(p: PetState, skill: PetSkill & {level: number}): boolean {
  return p.lvl >= skill.level && !p.disabledSkills?.includes(skill.id);
}
