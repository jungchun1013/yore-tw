import type { Game } from './engine';
import { SLOT_OF, twoHanded, type Item, type Save, type Slot } from './types';
import { BAG_SIZE, SMITH_BREAK_FROM, SMITH_CHANCE, SMITH_DROP_FROM, SMITH_MAX, smithCost } from '../data/items';
import { SMITH_BONUS } from '../data/races';
import { MAX_RANK, rankCost, skillOf, canToggle } from '../data/skills';
import { AREAS } from '../data/areas';
import { REBIRTH_LINES } from '../data/fate';
import { chance, pick, rnd } from '../core/rng';
import { CURSES, GIFTS, PACT_OFFERS, giftOf, curseOf, type Pact } from '../data/pacts';
import { sellPrice, nameOf } from './loot';
import { LEGACY_RATE, REBIRTH_AGE, SAN_MAX, zeroStats } from './state';
import { PRIMARY } from './types';
import { heroName, lang, tr } from '../core/i18n';

/** Where an item would go. */
export function targetSlot(_s: Save, it: Item): Slot { return SLOT_OF[it.kind]; }

/** Why an item cannot be worn right now, or null. A heavy weapon takes both hands, so no shield beside it. */
export function equipBlock(s: Save, it: Item): 'twoHanded' | 'bagFull' | null {
  if (it.kind === 'shield' && twoHanded(s.equip.weapon)) return 'twoHanded';
  if (twoHanded(it) && s.equip.off && s.bag.length >= BAG_SIZE) return 'bagFull';
  return null;
}

export function equip(g: Game, uid: number): void {
  const s = g.s, i = s.bag.findIndex(x => x.uid === uid);
  if (i < 0) return;
  const it = s.bag[i];
  const block = equipBlock(s, it);
  if (block === 'twoHanded') { g.say({ zh: '雙手武器空不出手拿盾。', en: 'A two-handed weapon leaves no hand for a shield.' }, [], 'bad'); return; }
  if (block) return;
  s.bag.splice(i, 1);
  const to = targetSlot(s, it);
  const old = s.equip[to];
  s.equip[to] = it;
  if (old) s.bag.splice(i, 0, old);
  if (twoHanded(it) && s.equip.off) { s.bag.push(s.equip.off); delete s.equip.off; }
  g.refresh();
}

export function unequip(g: Game, slot: Slot): void {
  const s = g.s, it = s.equip[slot];
  if (!it || s.bag.length >= BAG_SIZE) return;
  delete s.equip[slot]; s.bag.push(it); g.refresh();
}

export function sell(g: Game, uid: number): void {
  const s = g.s, i = s.bag.findIndex(x => x.uid === uid);
  if (i < 0) return;
  s.gold += sellPrice(s.bag[i]); s.bag.splice(i, 1);
}
export function sellAll(g: Game): void { for (const it of g.s.bag.slice()) sell(g, it.uid); }

export function smithChance(g: Game, it: Item): number {
  return Math.min(1, (SMITH_CHANCE[it.plus] ?? 0) + (SMITH_BONUS[g.s.race] || 0));
}

/** Inclusive ranges refer to the item's level before paying the smith. */
export const SMITH_RULES = [
  { from: 0, to: SMITH_DROP_FROM - 1, failure: 'keep' },
  { from: SMITH_DROP_FROM, to: SMITH_BREAK_FROM - 1, failure: 'drop' },
  { from: SMITH_BREAK_FROM, to: SMITH_MAX - 1, failure: 'break' },
] as const;

export function smithPreview(g: Game, it: Item) {
  const rule = SMITH_RULES.find(r => it.plus >= r.from && it.plus <= r.to);
  if (!rule) return null;
  return {
    target: it.plus + 1, cost: smithCost(it.ilvl, it.plus), chance: smithChance(g, it),
    failure: rule.failure, onFailure: rule.failure === 'break' ? null : it.plus - (rule.failure === 'drop' ? 1 : 0),
  };
}

export function upgrade(g: Game, uid: number): 'ok' | 'fail' | 'drop' | 'break' | 'none' {
  const s = g.s, it = g.itemOf(uid);
  if (!it) return 'none';
  const attempt = smithPreview(g, it);
  if (!attempt || s.gold < attempt.cost) return 'none';
  s.gold -= attempt.cost;
  const name = tr(nameOf(it));
  if (chance(attempt.chance)) {
    it.plus = attempt.target;
    if (it.plus > s.counters.bestPlus) s.counters.bestPlus = it.plus;
    g.say({ zh: `鐵匠：「成了！」${name} +${it.plus}`, en: `Smith: "Done!" ${name} +${it.plus}` }, [], 'good');
    g.checkTitles(); g.refresh();
    return 'ok';
  }
  if (attempt.onFailure === null) {
    const i = s.bag.findIndex(x => x.uid === uid);
    if (i >= 0) s.bag.splice(i, 1); else for (const k of Object.keys(s.equip) as (keyof typeof s.equip)[]) if (s.equip[k]?.uid === uid) delete s.equip[k];
    g.refresh();
    g.say({ zh: `${name} +${it.plus} 化成粉末消失了`, en: `${name} +${it.plus} turned to dust and vanished` }, [], 'bad');
    return 'break';
  }
  if (attempt.failure === 'drop') {
    it.plus = attempt.onFailure; g.refresh();
    g.say({ zh: `鐵匠：「……抱歉。」${name} 掉回 +${it.plus}`, en: `Smith: "...Sorry." ${name} slips to +${it.plus}` }, [], 'bad');
    return 'drop';
  }
  g.say({ zh: `鐵匠：「再來一次。」強化失敗`, en: `Smith: "Again." Upgrade failed` }, [], 'bad');
  return 'fail';
}

export function learn(g: Game, key: string): void {
  const d = skillOf(key), s = g.s;
  if (!d) return;
  const lv = s.skills[key] || 0, cost = rankCost(lv);
  if (lv >= MAX_RANK || s.ap < cost) return;
  s.ap -= cost; s.skills[key] = lv + 1; g.refresh();
}

/** Take a learned skill off, or put it back on. */
export function toggleSkill(g: Game, key: string): void {
  const s = g.s;
  if (!skillOf(key) || !s.skills[key] || !canToggle(key)) return;
  const off = s.skillsOff || (s.skillsOff = []);
  const i = off.indexOf(key);
  if (i >= 0) off.splice(i, 1); else off.push(key);
  g.refresh();
}

export function goArea(g: Game, key: string): void {
  if (!AREAS.some(a => a.key === key) || g.s.area === key) return;
  const seen = g.s.visited || (g.s.visited = [g.s.area]);
  if (!seen.includes(key)) seen.push(key);
  g.s.area = key; g.remember('arrival', key); g.resetLoot(); g.newMonster();
}

export function setPet(g: Game, uid: number | null): void {
  if (uid !== null && !g.s.pets.some(p => p.uid === uid)) return;
  g.s.activePet = uid; g.refresh();
}

/** Part with a pal for good. The one travelling with you has to be swapped out first. */
export function releasePet(g: Game, uid: number): void {
  const s = g.s, i = s.pets.findIndex(p => p.uid === uid);
  if (i < 0 || s.activePet === uid) return;
  s.pets.splice(i, 1); g.refresh();
}

/** Roll the Abyss's offers once and keep them in the save, so reloading cannot reroll. */
export function pactOffers(g: Game): Pact[] {
  const s = g.s;
  if (!s.offers) {
    const gifts = GIFTS.slice(), out: Pact[] = [];
    for (let i = 0; i < PACT_OFFERS && gifts.length; i++) {
      const gift = gifts.splice(Math.floor(rnd() * gifts.length), 1)[0];
      const curses = CURSES.filter(c => c.stat !== gift.stat && !out.some(o => o[1] === c.key));
      out.push([gift.key, pick(curses).key]);
    }
    s.offers = out;
  }
  return s.offers;
}

/** Shared by the live preview and the commit. Never round the accumulated legacy. */
export function planRebirth(s: Save, race: string, age: number, pact = -1) {
  const gain = zeroStats(), legacy = zeroStats();
  for (const k of PRIMARY) {
    gain[k] = s.grown[k] * LEGACY_RATE;
    legacy[k] = s.legacy[k] + gain[k];
  }
  const changes = {
    race, age: Math.max(10, Math.min(17, age)), ageT: 0, grown: zeroStats(), legacy,
    lvl: 1, peakLvl: 1, xp: 0, san: SAN_MAX, madRoll: undefined, area: 'meadow',
    counters: { ...s.counters, rebirths: s.counters.rebirths + 1 },
    pact: s.offers?.[pact] ?? null, offers: null,
  };
  return { gain, changes };
}

/** pact: index into the offers, or -1 to refuse the Abyss. */
export function rebirth(g: Game, race: string, age: number, pact = -1): boolean {
  const s = g.s;
  if (s.age < REBIRTH_AGE) return false;
  Object.assign(s, planRebirth(s, race, age, pact).changes);
  g.remember('rebirth', s.race);
  g.refresh(); g.hp = g.d.hp; g.mp = g.d.mp; g.resetLoot(); g.newMonster();
  g.say({ zh: '{0} 的靈魂沉入深淵，又浮了上來。（第 {1} 次）', en: "{0}'s soul sinks into the Abyss and surfaces again. (#{1})" }, [heroName(s.name), String(s.counters.rebirths)], 'fate');
  if (s.pact) {
    const gi = giftOf(s.pact[0])!, cu = curseOf(s.pact[1])!;
    g.say({ zh: '深淵低語：{0}', en: 'The Abyss whispers: {0}' }, [{ text: gi.line[lang], cls: 'gift' }], 'fate');
    g.say({ zh: '你接受了 {0} 與 {1}。', en: 'You accept {0} and {1}.' }, [{ text: gi.name[lang], cls: 'gift' }, { text: cu.name[lang], cls: 'curse' }], 'fate');
  } else g.say({ zh: '你拒絕了深淵的交易。深淵似乎覺得很有趣。', en: 'You refuse the Abyss. It seems amused.' }, [], 'fate');
  if (chance(0.5)) g.say(pick(REBIRTH_LINES), [], 'fate');
  g.checkTitles();
  return true;
}
