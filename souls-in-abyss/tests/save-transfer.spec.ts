import { expect, test } from '@playwright/test';
import { mulberry32, setRandom } from '../src/core/rng';
import { goArea, learn, pactOffers, rebirth, toggleSkill } from '../src/game/actions';
import { Game } from '../src/game/engine';
import { makeItem } from '../src/game/loot';
import { MAX_BACKUP_BYTES, parseBackup, stringifyBackup } from '../src/game/saveTransfer';
import { loadSave, newSave, SAVE_KEY, SAVE_VERSION } from '../src/game/state';

test.afterEach(() => setRandom(Math.random));

test('backup is ordinary save JSON and snapshots a running game without changing its clock', () => {
  setRandom(mulberry32(285));
  const s = newSave('星{1}&月', 'giant', 17);
  const g = new Game(s);
  g.fastForward(3700);
  learn(g, 'smash');
  toggleSkill(g, 'smash');
  pactOffers(g);
  expect(parseBackup(stringifyBackup(s))?.offers).toEqual(s.offers);
  expect(rebirth(g, 'undead', 10, 0)).toBe(true);
  g.befriend('owl', 'cream');
  s.pets[0].disabledSkills = s.pets[0].skillIds.slice(0,1);
  setRandom(() => 0);
  goArea(g, 'ruins');
  const health = s.bosses.ruins!.hp /= 2;
  s.lastSeen = 123;
  const before = JSON.stringify(s);
  const now = Date.now();
  const raw = stringifyBackup(s);
  expect(JSON.stringify(s)).toBe(before);
  const restored = parseBackup(raw)!;
  expect(restored.lastSeen).toBeGreaterThanOrEqual(now);
  expect(restored).toEqual({ ...JSON.parse(before), lastSeen:restored.lastSeen });
  expect(new Game(restored).mon.hp).toBe(health);
});

test('a migrated v9 save can travel even without the optional newer fields', () => {
  const old = { ...newSave('旅人', 'elf', 14), v:9, visited:undefined, bosses:undefined,
    chronicle:undefined, palFilters:undefined, fieldbook:{walkshroom:{fights:11,dyes:['rose','cream']}} };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{
    getItem: (key: string) => key === SAVE_KEY ? JSON.stringify(old) : null,
  } });
  try {
    const migrated = loadSave()!;
    expect(parseBackup(stringifyBackup(migrated))).toMatchObject({
      v:SAVE_VERSION, fieldbook:old.fieldbook, chronicle:[{kind:'arrival',key:'meadow'}],
    });
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('invalid files cannot introduce bad clocks, dangling references or unrecognised content', () => {
  const s = newSave('冬', 'dwarf', 16);
  const ring = makeItem(s, 82, 4, 'ring');
  s.bag.push(ring);
  expect(parseBackup(stringifyBackup(s))).not.toBeNull();
  const raw = JSON.stringify(s);
  for (const value of ['{', 'null', '[]', raw.replace('"xp":0','"xp":1e999'),
    raw.replace('{','{"__proto__":{},'), raw.padEnd(MAX_BACKUP_BYTES + 1)]) expect(parseBackup(value)).toBeNull();
  for (const patch of [
    {v:9}, {v:11}, {name:[]}, {area:'unknown'}, {race:'../elf'}, {ageT:1e25}, {lvl:1e12},
    {ap:-1}, {lastSeen:0}, {grown:{}}, {skills:{smash:200}}, {madRoll:{luck:50}},
    {bag:[ring,ring]}, {equip:{off:ring}}, {bag:[{...ring,name:19}]}, {bag:[{...ring,affixes:[{key:'x',add:1}]}]},
    {activePet:7}, {pets:[null]}, {offers:[]}, {pact:['fake','fake']}, {palFilters:{mode:'all'}},
    {chronicle:[{...s.chronicle[0],key:'elsewhere'}]}, {fieldbook:{slime:{dyes:['not-a-colour'],fights:1}}},
    {bosses:{meadow:{key:'slime',hp:1,lvl:1,dye:'blue',friendly:true,losses:0}}},
  ]) expect(parseBackup(JSON.stringify({...s,...patch})), JSON.stringify(patch)).toBeNull();
});
