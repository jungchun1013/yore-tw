// Compare a fresh, unattended adventurer in the meadow with the same seed away.
import { strict as assert } from 'node:assert';
import { mulberry32, setRandom } from '../src/core/rng';
import { COMBAT_STEP, Game } from '../src/game/engine';
import { newSave, OFFLINE_CAP } from '../src/game/state';

const duration = OFFLINE_CAP;
const trials = 8;
function run(seed: number, offline: boolean) {
  setRandom(mulberry32(seed));
  const g = new Game(newSave('旅人', 'human', 14));
  const s = g.s;
  if (offline) {
    const settlement = g.fastForward(duration);
    assert.equal(settlement.kills, s.counters.kills);
    assert.equal(settlement.xpLv, s.lvl - 1);
    assert.equal(settlement.gold, s.gold);
  } else {
    g.quiet = true;
    for (let i = 0; i < duration / COMBAT_STEP; i++) g.tick(COMBAT_STEP);
  }
  const fights = Object.values(s.fieldbook).reduce((n, e) => n + e.fights, 0);
  assert.equal(fights, s.counters.kills + s.counters.deaths);
  assert.equal(s.chronicle.filter(e => e.kind === 'victory').length, 3);
  assert.equal(s.chronicle.filter(e => e.kind === 'companion').length, 1);
  assert.equal(s.pets.length, new Set(s.pets.map(p => p.dye)).size);
  assert.equal(s.age, 32);
  assert(s.lvl > 1 && s.gold > 0);
  return { kills: s.counters.kills, deaths: s.counters.deaths, gold: s.gold, level: s.lvl, pals: s.pets.length };
}
const baseline = new Map<number, ReturnType<typeof run>>();
const summary = [false, true].map(offline => {
  const runs = Array.from({length: trials}, (_, i) => {
    const r = run(i+1, offline);
    if (offline) assert.deepEqual(r, baseline.get(i));
    else baseline.set(i, r);
    return r;
  });
  const mean = (k: keyof typeof runs[number]) => Number((runs.reduce((sum, r) => sum + r[k], 0) / trials).toFixed(2));
  return {mode: offline ? 'offline' : 'online', hours: duration / 3600, trials,
    kills: mean('kills'), deaths: mean('deaths'), gold: mean('gold'), level: mean('level'), pals: mean('pals')};
});
console.table(summary);
