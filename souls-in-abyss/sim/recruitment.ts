// From souls-in-abyss: ../node_modules/.bin/esbuild sim/recruitment.ts --bundle --platform=node | node
import { strict as assert } from 'node:assert';
import { PET_SKILLS } from '../src/data/pet-skills';
import { FRIENDLY_CHANCE, PAL_SIZE, PETS } from '../src/data/pets';
import { acceptPal, canRecruit, captureChance, defaultFilters } from '../src/game/recruitment';
import { newSave } from '../src/game/state';
import type { PetState } from '../src/game/types';

const save = newSave('旅人', 'human', 13);
assert.deepEqual(save.palFilters, defaultFilters());
for (const species of PETS) {
  const key = species.mon;
  assert.equal(canRecruit(save, key), false);
  save.fieldbook[key] = { fights: 2, dyes: ['sage'] };
  assert.equal(canRecruit(save, key), false);
  save.fieldbook[key] = { fights: 3, dyes: [] };
  assert.equal(canRecruit(save, key), false);
  save.fieldbook[key].dyes.push('sage');
  assert.equal(canRecruit(save, key), true);
}
save.fieldbook.wolf = { fights: 10, dyes: ['sage'] };
assert.equal(canRecruit(save, 'wolf'), false);

const pal: PetState = { key: 'owl', uid: 1, lvl: 1, xp: 0, bond: 0, bondT: 0, dye: 'sage', skillIds: ['gale', 'dive'] };
const blue = { ...pal, dye: 'blue' };
const spirit = { ...pal, key: 'bloom' };
const f = save.palFilters;
save.pets.push(pal);
assert(!acceptPal(save, pal, false));
assert(acceptPal(save, blue, false));
assert(acceptPal(save, spirit, false));
f.mode = 'species';
assert(!acceptPal(save, blue, false));
assert(acceptPal(save, spirit, false));
f.mode = 'all';
assert(acceptPal(save, pal, false));
f.healers = true;
assert(!acceptPal(save, spirit, false)); // passive healing alone does not qualify
assert(acceptPal(save, { ...pal, skillIds: ['gale', 'moonwell'] }, false));
for (const first of PET_SKILLS) {
  for (const second of PET_SKILLS) {
    if (first === second) continue;
    const candidate = { ...spirit, skillIds: [first.id, second.id] };
    assert.equal(acceptPal(save, candidate, false), first.effect === 'heal' || second.effect === 'heal');
  }
}
f.mode = 'species';
assert(acceptPal(save, pal, true));
f.bossPriority = false;
assert(!acceptPal(save, pal, true));
assert(!acceptPal(save, spirit, true));
f.mode = 'all';
f.healers = false;
save.pets = Array.from({ length: PAL_SIZE - 2 }, (_, i) => ({ ...pal, uid: i + 1 }));
assert(!acceptPal(save, pal, false));
assert(acceptPal(save, pal, true));
f.reserve = false;
assert(acceptPal(save, pal, false));
f.bossPriority = true;
f.mode = 'off';
assert(!acceptPal(save, pal, true));
f.mode = 'all';
save.pets.push({ ...pal, uid: 19 }, { ...blue, uid: 20 });
assert(!acceptPal(save, pal, true));

assert.equal(captureChance(1, 10, false, 0), .01);
assert.equal(captureChance(2, 10, false, 0), .25);
assert.equal(captureChance(4, 10, false, 0), .5);
assert.equal(captureChance(1, 10, true, 0), .25);
assert.equal(captureChance(1, 10, true, 2), .05);
assert(captureChance(4, 110, false, 0) > .9);
for (let i = 0; i <= 100; i++) {
  const r = i / 10;
  for (const boss of [false, true]) {
    const p = captureChance(r, 0, boss, 0);
    assert(p >= 0 && p <= .5);
    assert(p <= captureChance(r + .1, 0, boss, 0));
    assert(p <= captureChance(r, 100, boss, 0));
    assert(p >= captureChance(r, 0, boss, 1));
  }
}

const pct = (p: number) => (100 * p).toFixed(2) + '%';
console.table([10, 14, 16, 30, 50, 110].map(luck => ({
  luck,
  '1x': pct(captureChance(1, luck, false, 0)),
  '2x': pct(captureChance(2, luck, false, 0)),
  '4x': pct(captureChance(4, luck, false, 0)),
  'boss 1x': pct(captureChance(1, luck, true, 0)),
  'boss 1x lost once': pct(captureChance(1, luck, true, 1)),
  'boss 1x lost twice': pct(captureChance(1, luck, true, 2)),
  '2x incl. friendly roll': pct(FRIENDLY_CHANCE * captureChance(2, luck, false, 0)),
})));
