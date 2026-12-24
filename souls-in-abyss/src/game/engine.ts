import { recordEvent, type ChronicleEvent } from './chronicle';
import { acceptPal, canRecruit, captureChance } from './recruitment';
import { recordSighting } from './fieldbook';
import { fogLevel, fogText } from './veil';
import { petSkills, rollPetSkills, canAutoCast, skillPower } from '../data/pet-skills';
import { PRIMARY, type Item, type L, type Save, type PetState } from './types';
import { cpOf, derive, xpNeed, type Derived } from './stats';
import { difficulty, spawn, type Monster } from './monsters';
import { AREAS, areaOf } from '../data/areas';
import { LEVEL_SHARE, ageGrowth, raceOf } from '../data/races';
import { SKILLS, type SkillDef, activeRank } from '../data/skills';
import { PETS, BOND_MAX, BOND_SEC, FRIENDLY, FRIENDLY_CHANCE, PAL_SIZE, petOf, petXpNeed, stageOf } from '../data/pets';
import { TITLES } from '../data/titles';
import { FATE_CHANCE, FATE_LINES } from '../data/fate';
import { BAG_SIZE, DROP_CHANCE, RARITY } from '../data/items';
import { chance, pick, range, rnd } from '../core/rng';
import { randomDye } from '../data/creatures';
import { makeItem, nameOf, rollRarity, sellPrice } from './loot';
import { REBIRTH_AGE, YEAR_SEC } from './state';
import { tr } from '../core/i18n';
import { COLLAPSE, COLLAPSE_SEC, GLITCH, HALLUCINATIONS, LOSS_MAX, LOSS_MIN, SAN_REGEN, SAN_WAKE, WAKE, deathSanLoss, madInterval, madness, rollMad, sanTier } from '../data/sanity';
import { SAN_MAX } from './state';

/** A log line is a list of parts; styled parts carry a CSS class or a colour. */
export type Part = string | { text: string; cls?: string; color?: string; entry?: string; area?: string; history?: ChronicleEvent };
export type GameEvent =
  | { t: 'log'; parts: Part[]; cls?: string }
  | { t: 'hit'; from: 'hero' | 'mon' | 'pet'; dmg: number; crit?: boolean; skill?: string; blocked?: boolean; target?: 'pet' }
  | { t: 'spawn' } | { t: 'kill' } | { t: 'death' } | { t: 'level' } | { t: 'heal'; amt: number; target?: 'pet' }
  | { t: 'collapse' } | { t: 'wake' };

/** Running tally shown as "Loot in current map"; resets when you move. */
export interface MapLoot { sec: number; kills: number; deaths: number; gold: number; xp: number; items: number[] }

type DropResult = { label: Part } & ({ outcome: 'pickedUp' | 'missed' } | { outcome: 'autoSold'; sold: number });
type DropCounts = Record<DropResult['outcome'], number> & { byRarity: number[] };

/** Drop counts record each outcome. Gold, EXP and bag size are net changes, including any collapse. */
export interface OfflineRecap extends DropCounts {
  kills: number; deaths: number; gold: number; xp: number; items: number;
  ageFrom: number; ageTo: number; ap: number; pals: number; titles: number;
  levelFrom: number; levelTo: number; xpLv: number;
}

function lifeXp(s: Save): number {
  let total = s.xp;
  for (let l = 1; l < s.lvl; l++) total += xpNeed(l);
  return total;
}

export const COMBAT_STEP = .05;
const KILL_PAUSE = 0.6, RESPAWN = 5, PET_INTERVAL = 2.2;
/** Pals: a quarter of the monster's blows land on the pal; a downed pal rests this long. */
const PET_TARGET = 0.25, PET_REST = 20;
const ATTACKS = SKILLS.filter(s => s.act?.on === 'attack');
const DEFENDS = SKILLS.filter(s => s.act?.on === 'defend');

export class Game {
  s: Save;
  d!: Derived;
  hp = 0; mp = 0;
  petHp = 0; petMp = 0;
  mon!: Monster;
  monColor = '#555';
  loot: MapLoot = { sec: 0, kills: 0, deaths: 0, gold: 0, xp: 0, items: RARITY.map(() => 0) };
  private offlineDrops?: DropCounts;
  quiet = false;
  private veiledSighting = false;
  private heroT = 0; private monT = 0; private petT = 0;
  private pause = 0; private down = 0;
  private readonly petMana = new WeakMap<PetState, number>();
  private readonly spellTimes = new WeakMap<PetState, Record<string, number>>();
  petCooldown(p: PetState, id: string): number {
    return Math.max(0, (this.spellTimes.get(p)?.[id] ?? 0) - this.s.counters.playSec);
  }
  private petDown = 0; private petKey: number | null = null;
  private madT = 0;
  /** True while the screen is black after SAN hit 0. */
  collapsing = false;
  private listeners: ((e: GameEvent) => void)[] = [];

  constructor(s: Save) {
    this.s = s;
    this.refresh();
    this.hp = this.d.hp; this.mp = this.d.mp;
    this.newMonster();
  }

  on(f: (e: GameEvent) => void): void { this.listeners.push(f); }
  private emit(e: GameEvent): void { if (!this.quiet) for (const f of this.listeners) f(e); }

  /** Log a line. tpl may contain {0} {1} ... filled with styled parts. */
  say(tpl: L | string, args: Part[] = [], cls?: string): void {
    if (this.quiet) return;
    const text = typeof tpl === 'string' ? tpl : tr(tpl);
    const parts: Part[] = [];
    text.split(/(\{\d\})/).forEach(seg => {
      const m = /^\{(\d)\}$/.exec(seg);
      if (m) parts.push(args[Number(m[1])]); else if (seg) parts.push(seg);
    });
    this.emit({ t: 'log', parts, cls });
  }
  get fog(): number { return fogLevel(this.mon.cp, this.d.cp); }
  private damagePart(x: number, cls = 'num'): Part {
    return this.fog ? { text: fogText(this.fog, ''), cls } : this.n(x, cls);
  }
  private monPart(): Part {
    // when mad, names sometimes come out wrong
    const base = sanTier(this.s.san) === 2 && chance(0.3) ? tr(pick(GLITCH)) : tr(this.mon.name);
    const name = this.mon.label === 'friendly' ? tr(FRIENDLY) + base : base;
    return { text: fogText(this.fog, name, true), color: this.monColor };
  }
  private n(x: number, cls = 'num'): Part { return { text: String(Math.max(0, Math.round(x))), cls }; }

  /** Recompute derived stats; call after anything that changes gear, skills, level, pet or titles. */
  refresh(): void {
    const prev = this.d;
    this.d = derive(this.s);
    if (prev && this.hp > 0) this.hp = Math.min(this.d.hp, this.hp * (this.d.hp / prev.hp));
    if (prev) this.mp = Math.min(this.d.mp, this.mp);
  }

  remember(kind: ChronicleEvent['kind'], key: string): void {
    if (!recordEvent(this.s, kind, key) || this.quiet) return;
    const lines = {
      arrival: {zh:'踏入陌生地界。{0}', en:'A new land underfoot. {0}'},
      victory: {zh:'初勝，記於{0}。', en:'A first victory, inked in the {0}.'},
      companion: {zh:'從此多了一行足跡。{0}', en:'Another set of footsteps. {0}'},
      rebirth: {zh:'醒來時，{0}上還有前世的字跡。', en:'A past life lingers in the {0}.'},
    };
    this.say(lines[kind], [{text: tr({zh:'大事記',en:'History'}), history: this.s.chronicle[this.s.chronicle.length - 1]}], 'fate');
  }

  private friendly = false;
  newMonster(): void {
    const s = this.s;
    const prior = s.bosses[s.area];
    const m = this.mon = spawn(areaOf(s.area), prior);
    const returning = m.def.boss && prior?.key === m.def.key;
    this.friendly = returning ? prior!.friendly : PETS.some(p => p.mon === m.def.key) && chance(FRIENDLY_CHANCE);
    if (m.def.boss && !returning) {
      s.bosses[s.area] = { key: m.def.key, lvl: m.lvl, hp: m.hp, dye: m.dye, losses: 0, friendly: this.friendly };
    }
    this.monColor = difficulty(m.cp, this.d.cp).color;
    this.monT = m.interval * 0.8; this.heroT = 0;
    this.observe();
    this.emit({ t: 'spawn' });
    this.say(m.hp < m.maxHp
      ? { zh: '又遇見了 {0}。舊傷還在。', en: 'You meet {0} again. The old wounds remain.' }
      : { zh: '遭遇 {0}！', en: 'You meet {0}!' }, [this.monPart()]);
  }

  private observe(finished = false): void {
    const { def } = this.mon;
    const known = canRecruit(this.s, def.key);
    this.veiledSighting = !!this.fog;
    const { discovered, newNote } = recordSighting(this.s.fieldbook, this.mon, this.veiledSighting, finished);
    const eligible = known || canRecruit(this.s, def.key);
    // Discovery after a completed battle only helps on the next encounter.
    if (!finished && eligible && this.friendly && this.s.pets.length < PAL_SIZE) this.mon.label = 'friendly';
    if (this.quiet) return;
    const link = { text: this.veiledSighting ? '???' : tr(def.name), entry: def.key, area: this.s.area };
    if (discovered) this.say({ zh: '奈落手記收錄了 {0}', en: 'Recorded in the journal — {0}' }, [link]);
    if (!known && eligible)
      this.say({ zh: '看懂了 {0} 的示好。有些願意同行。', en: 'You can read {0} now. Some may follow you.' }, [link], 'pet');
    else if (newNote)
      this.say({ zh: '寫下了 {0} 的觀察紀錄', en: 'New field note — {0}' }, [link]);
  }

  resetLoot(): void { this.loot = { sec: 0, kills: 0, deaths: 0, gold: 0, xp: 0, items: RARITY.map(() => 0) }; }

  get downFor(): number { return this.down; }
  get heroAttackIn(): number {
    if (this.down > 0 || this.pause > 0 || this.mon.hp <= 0) return Infinity;
    return Math.max(0, this.d.interval - this.heroT);
  }
  /** The renderer reads this countdown so an icebolt also delays the wind-up. */
  get monsterAttackIn(): number {
    if (this.down > 0 || this.pause > 0 || this.mon.hp <= 0) return Infinity;
    return Math.max(0, this.mon.interval - this.monT);
  }
  get petDownFor(): number { return this.petDown; }
  get petAttackIn(): number {
    if (!this.s.activePet || this.down > 0 || this.petDown > 0) return Infinity;
    return Math.max(0, this.pause) + PET_INTERVAL - (this.s.activePet === this.petKey ? this.petT : 0);
  }
  /** The pal's own pools: a share of yours, growing with its stage and bond. */
  get petMaxHp(): number { const st = this.s.pets.find(p => p.uid === this.s.activePet); return st ? this.d.hp * [0.45, 0.6, 0.8][stageOf(st.lvl)] * (1 + st.bond * 0.02) : 0; }
  get petMaxMp(): number { return this.s.activePet ? this.d.mp * 0.6 : 0; }
  /** The pal's combat power on the same scale as the hero's and the monster's: its average hit per second against its own HP. */
  get petCp(): number {
    const st = this.s.pets.find(p => p.uid === this.s.activePet);
    if (!st) return 0;
    const avg = this.d.atkMin + (this.d.atkMax - this.d.atkMin) * this.d.bal;
    const hit = avg * (0.12 + st.lvl * 0.006) * [1, 1.5, 2.2][stageOf(st.lvl)] * this.d.petPower;
    return cpOf(hit / PET_INTERVAL, this.petMaxHp);
  }
  private petPart(): Part {
    const st = this.s.pets.find(p => p.uid === this.s.activePet)!;
    return { text: tr(petOf(st.key)!.stages[stageOf(st.lvl)].name), cls: 'pet' };
  }

  tick(dt: number): void {
    const s = this.s;
    s.counters.playSec += dt; this.loot.sec += dt;
    this.ageTick(dt);
    this.petBondTick(dt);
    this.mp = Math.min(this.d.mp, this.mp + this.d.mp * 0.01 * dt);
    if (s.activePet !== this.petKey) {
      const old = s.pets.find(p => p.uid === this.petKey), pal = s.pets.find(p => p.uid === s.activePet);
      if (old) this.petMana.set(old, this.petMp);
      this.petKey = s.activePet; this.petHp = this.petMaxHp; this.petDown = this.petT = 0;
      this.petMp = pal ? this.petMana.get(pal) ?? this.petMaxMp : 0;
    }
    if (s.activePet) {
      this.petMp = Math.min(this.petMaxMp, this.petMp + this.petMaxMp * 0.01 * dt);
      if (this.petDown > 0) {
        this.petDown -= dt;
        if (this.petDown <= 0) { this.petHp = this.petMaxHp; this.say({ zh: '{0} 回到你身邊', en: '{0} returns to your side' }, [this.petPart()], 'pet'); }
      }
    }
    if (areaOf(s.area).dread === 0 && s.san < SAN_MAX) this.setSan(s.san + SAN_REGEN * dt);
    this.madTick(dt);
    if (this.down > 0) {
      this.down -= dt;
      if (this.down <= 0) {
        if (this.collapsing) this.wake();
        this.hp = this.d.hp; this.mp = this.d.mp; this.petHp = this.petMaxHp; this.petDown = 0;
        this.say({ zh: '深淵賜予你重生', en: 'The Abyss grants you rebirth' }, [], 'fate');
        this.newMonster();
      }
      return;
    }
    if (this.pause > 0) { this.pause -= dt; if (this.pause <= 0) this.newMonster(); return; }

    if (this.veiledSighting && !this.fog) this.observe();
    this.heroT += dt;
    while (this.heroT >= this.d.interval && this.mon.hp > 0) { this.heroT -= this.d.interval; this.heroAttack(); }
    if (this.mon.hp <= 0) return;

    if (s.activePet && this.petDown <= 0) {
      this.petT += dt;
      while (this.petT >= PET_INTERVAL && this.mon.hp > 0) { this.petT -= PET_INTERVAL; this.petAttack(); }
      if (this.mon.hp <= 0) return;
    }

    this.monT += dt;
    while (this.monT >= this.mon.interval && this.hp > 0 && this.mon.hp > 0) { this.monT -= this.mon.interval; this.monAttack(); }
  }

  /** A physical roll: min..max, pulled toward max by balance. */
  private roll(): number {
    const d = this.d;
    const r = Math.max(0, Math.min(1, d.bal + (rnd() + rnd() - 1) * 0.45));
    return d.atkMin + (d.atkMax - d.atkMin) * r;
  }
  private vsArmor(x: number): number { return Math.max(1, x - this.mon.armor) * (1 - this.mon.prt); }
  private rank(sk: SkillDef): number { return activeRank(this.s, sk.key); }

  private heroAttack(): void {
    for (const sk of ATTACKS) {
      const r = this.rank(sk), a = sk.act!;
      if (!r || !chance(a.chance(r))) continue;
      const cost = a.mp ? a.mp(r) : 0;
      if (cost > this.mp) continue;
      this.mp -= cost;
      const crit = chance(this.d.crit);
      let dmg = a.mp ? this.d.magic * a.power(r) : this.roll() * a.power(r);
      if (a.effect !== 'pierce') dmg = this.vsArmor(dmg);
      if (crit) dmg *= this.d.critDmg;
      dmg *= range(0.95, 1.05);
      if (a.effect === 'slow') this.monT -= this.mon.interval * 0.5;
      this.say({ zh: '你使用 {0}，對 {1} 造成 {2} 傷害', en: 'You use {0}, cause {1} {2} damage.' }, [{ text: tr(sk.name), cls: 'skname' }, this.monPart(), this.damagePart(dmg, crit ? 'num crit' : 'num')]);
      this.damageMon(dmg, 'hero', crit, sk.key);
      return;
    }
    const crit = chance(this.d.crit);
    let dmg = this.vsArmor(this.roll());
    if (crit) dmg *= this.d.critDmg;
    this.say({ zh: '你對 {0} 造成 {1} 傷害', en: 'You cause {1} damage to {0}' }, [this.monPart(), this.damagePart(dmg, crit ? 'num crit' : 'num')]);
    this.damageMon(dmg, 'hero', crit);
  }

  private petAttack(): void {
    const st = this.s.pets.find(p => p.uid === this.s.activePet);
    if (!st) return;
    const maxMp = this.petMaxMp, maxHp = this.petMaxHp;
    const available = petSkills(st).filter(sk =>
      canAutoCast(st, sk) && this.petCooldown(st, sk.id) === 0 &&
      maxMp > 0 && this.petMp + 1e-6 >= maxMp * sk.mp / 100 &&
      (sk.effect !== 'heal' || this.hp < this.d.hp || this.petHp < maxHp));
    const spell = available.length ? pick(available) : undefined;
    const name = this.petPart();
    const power = spell ? skillPower(spell, st.lvl) : 1;
    if (spell) {
      const times = this.spellTimes.get(st) ?? {};
      times[spell.id] = this.s.counters.playSec + spell.cooldown;
      this.spellTimes.set(st, times);
      this.petMp = Math.max(0, this.petMp - maxMp * spell.mp / 100);
    }
    const healing = spell && spell.effect === 'heal' ? power / 100 : 0;
    const recovered = Math.min(this.d.hp - this.hp, this.d.hp * (this.d.petHeal + healing));
    if (recovered > 0) { this.hp += recovered; this.emit({ t: 'heal', amt: recovered }); }
    if (spell && healing) {
      const self = Math.min(maxHp - this.petHp, maxHp * healing);
      if (self > 0) { this.petHp += self; this.emit({ t:'heal', amt:self, target:'pet' }); }
      this.say({zh:'{0} 施放 {1}，你回復 {2} HP，夥伴回復 {3} HP',en:'{0} casts {1}. You recover {2} HP, your pal recovers {3} HP.'},
        [name, {text:tr(spell.name),cls:'skname'}, this.n(recovered), this.n(self)]);
      return;
    }
    const avg = this.d.atkMin + (this.d.atkMax - this.d.atkMin) * this.d.bal;
    const roll = (0.12 + st.lvl * 0.006) * [1, 1.5, 2.2][stageOf(st.lvl)] * this.d.petPower * range(0.9, 1.1);
    const dmg = spell && spell.effect === 'magic'
      ? Math.max(1, this.d.magic * roll * power) * (1 - this.mon.prt)
      : this.vsArmor(avg * roll * power);
    if (spell) this.say({zh:'{0} 使用 {1}，對 {2} 造成 {3} 傷害',en:'{0} uses {1} on {2} for {3} damage.'},
      [name, {text:tr(spell.name),cls:'skname'}, this.monPart(), this.damagePart(dmg)]);
    else this.say({zh:'{0} 對 {1} 造成 {2} 傷害',en:'{0} causes {2} damage to {1}'}, [name, this.monPart(), this.damagePart(dmg)]);
    this.damageMon(dmg, 'pet', false, spell ? spell.id : undefined);
  }

  private damageMon(dmg: number, from: 'hero' | 'pet', crit: boolean, skill?: string): void {
    this.mon.hp -= dmg;
    const boss = this.mon.def.boss && this.s.bosses[this.s.area];
    if (boss && this.mon.hp > 0) boss.hp = this.mon.hp;
    this.emit({ t: 'hit', from, dmg, crit, skill });
    if (this.mon.hp <= 0) this.onKill();
  }

  /** The monster turns on the pal: it shares your defences but not your guard, and rests when it falls. */
  private hitPet(): void {
    const raw = this.mon.atk * range(0.85, 1.15);
    const dmg = Math.max(1, raw - this.d.def) * (1 - this.d.prt) * this.d.dmgTaken;
    this.petHp -= dmg;
    this.emit({ t: 'hit', from: 'mon', dmg, target: 'pet' });
    this.say({ zh: '{0} 對 {1} 造成 {2} 傷害', en: '{0} causes {2} damage to {1}' }, [this.monPart(), this.petPart(), this.damagePart(dmg)]);
    if (this.petHp <= 0) {
      this.petHp = 0; this.petDown = PET_REST;
      this.say({ zh: '{0} 倒下了，先休息一下', en: '{0} is down and needs a rest' }, [this.petPart()], 'bad');
    }
  }

  private monAttack(): void {
    if (this.s.activePet && this.petDown <= 0 && chance(PET_TARGET)) { this.hitPet(); return; }
    let mult = 1;
    for (const sk of DEFENDS) {
      const r = this.rank(sk), a = sk.act!;
      if (!r || !chance(a.chance(r))) continue;
      if (a.effect === 'counter') {
        const dmg = this.vsArmor(this.roll() * a.power(r));
        this.say({ zh: '你使用 {0}，對 {1} 造成 {2} 傷害', en: 'You use {0}, cause {1} {2} damage.' }, [{ text: tr(sk.name), cls: 'skname' }, this.monPart(), this.damagePart(dmg)]);
        this.emit({ t: 'hit', from: 'mon', dmg: 0, blocked: true });
        this.damageMon(dmg, 'hero', false, sk.key);
        return;
      }
      mult = a.power(r);
      this.say({ zh: '你使用 {0}', en: 'You use {0}' }, [{ text: tr(sk.name), cls: 'skname' }]);
      break;
    }
    const raw = this.mon.atk * range(0.85, 1.15);
    const dmg = Math.max(1, raw - this.d.def) * (1 - this.d.prt) * (1 - this.d.guard) * this.d.dmgTaken * mult;
    this.hp -= dmg;
    this.emit({ t: 'hit', from: 'mon', dmg, blocked: mult < 1 });
    this.say({ zh: '{0} 對你造成 {1} 傷害', en: '{0} cause {1} damage to You' }, [this.monPart(), this.damagePart(dmg, 'num big')]);
    if (this.hp <= 0) {
      this.hp = 0; this.down = RESPAWN; this.s.counters.deaths++; this.loot.deaths++;
      const boss = this.mon.def.boss && this.s.bosses[this.s.area];
      if (boss) boss.losses++;
      this.observe(true);
      if (boss && boss.hp < this.mon.maxHp)
        this.say({zh:'頭目帶著傷，退回了暗處。',en:'The wounded boss vanishes into the dark.'}, [], 'fate');
      this.say({ zh: '你倒下了！', en: 'You die!' }, [], 'bad'); // the Abyss answers once the revive animation is over
      this.emit({ t: 'death' });
      this.deathSan();
      this.checkTitles();
    }
  }

  private onKill(): void {
    const s = this.s, m = this.mon, c = s.counters;
    const losses = m.def.boss ? s.bosses[s.area]?.losses ?? 0 : 0;
    if (m.def.boss) delete s.bosses[s.area];
    const stats = this.d;
    c.kills++; this.loot.kills++;
    this.observe(true);
    const idx = AREAS.findIndex(a => a.key === s.area);
    if (idx > c.deepest) c.deepest = idx;
    const diff = s.lvl - m.lvl;
    const xp = m.xp * this.d.xp * (diff > 5 ? Math.max(0.05, 1 - (diff - 5) * 0.12) : 1);
    const gold = m.gold * this.d.gold * range(0.8, 1.2);
    s.gold += gold;
    this.loot.gold += gold; this.loot.xp += xp;
    this.emit({ t: 'kill' });
    // one line per kill: EXP, gold and any drop together
    const drop = chance(DROP_CHANCE * this.d.drop) ? this.dropItem(m.lvl) : null;
    if (drop && this.offlineDrops) this.offlineDrops[drop.outcome]++;
    const goldPart: Part = { text: '$' + Math.floor(gold), cls: 'gold' };
    if (!drop) this.say({ zh: '獲得 {0} EXP、{1}', en: 'You get {0} EXP, {1}' }, [this.n(xp, 'xp'), goldPart]);
    else if (drop.outcome === 'missed') this.say({ zh: '獲得 {0} EXP、{1}。掉落 {2}，但背包裝不下了。', en: 'You get {0} EXP, {1}. {2} dropped, but your bag is full.' }, [this.n(xp, 'xp'), goldPart, drop.label]);
    else if (drop.outcome === 'autoSold') this.say({ zh: '獲得 {0} EXP、{1}、{2}（自動賣出 {3}）', en: 'You get {0} EXP, {1}, {2} (sold for {3})' }, [this.n(xp, 'xp'), goldPart, drop.label, { text: '$' + drop.sold, cls: 'gold' }]);
    else this.say({ zh: '獲得 {0} EXP、{1}、{2}', en: 'You get {0} EXP, {1}, {2}' }, [this.n(xp, 'xp'), goldPart, drop.label]);
    this.gainXp(xp);
    this.hp = Math.min(this.d.hp, this.hp + this.d.hp * this.d.heal);
    this.mp = Math.min(this.d.mp, this.mp + this.d.mp * this.d.heal);

    this.petKill(m.lvl);
    this.remember('victory', m.def.key);
    this.tryBefriend(stats, losses);
    if (chance(FATE_CHANCE)) { c.fateLines++; this.say(pick(FATE_LINES), [], 'fate'); }
    if (c.kills % 25 === 0) this.checkTitles();
    this.pause = KILL_PAUSE;
    if (sanTier(s.san) === 2 && chance(0.05)) this.say(pick(HALLUCINATIONS), [], 'mad');
  }

  /** SAN lost on dying in an area above your level (nothing on safe ground). WILL and a bonded pal soften it. */
  sanLossHere(): number {
    const s = this.s, a = areaOf(s.area);
    if (!a.dread) return 0;
    const pet = s.pets.find(p => p.uid === s.activePet);
    return deathSanLoss(a.min, s.lvl, this.d.prim.will, this.d.sanDrain, pet ? pet.bond : 0);
  }
  private deathSan(): void {
    const loss = this.sanLossHere();
    if (!loss) return;
    this.setSan(this.s.san - loss);
    this.say({ zh: 'SAN -{0}', en: 'SAN -{0}' }, [{ text: String(loss), cls: 'num' }], 'mad');
    if (this.s.san <= 0) {
      // the mind breaks: the screen goes black, and you wake on the surface with less than you had
      this.collapsing = true; this.down = COLLAPSE_SEC;
      this.s.counters.collapses = (this.s.counters.collapses || 0) + 1;
      this.say(COLLAPSE, [], 'mad');
      this.emit({ t: 'collapse' });
    }
  }

  /** While mad, the Abyss re-rolls its blessings and curses every 5 s (edge of madness) down to every 1 s (SAN 0). */
  private madTick(dt: number): void {
    const s = this.s, m = madness(s.san);
    if (m <= 0) {
      if (s.madRoll) { s.madRoll = undefined; this.madT = 0; this.refresh(); }
      return;
    }
    this.madT -= dt;
    if (this.madT > 0 && s.madRoll) return;
    this.madT = madInterval(m);
    s.madRoll = rollMad(m);
    this.refresh();
  }

  /** After the blackout: 30–50% of the gold, the bag and this life's EXP are gone (each rolled), and you wake on the first layer. */
  private wake(): void {
    const s = this.s;
    this.collapsing = false;
    const pg = range(LOSS_MIN, LOSS_MAX), pb = range(LOSS_MIN, LOSS_MAX), px = range(LOSS_MIN, LOSS_MAX);
    const goldLost = Math.floor(s.gold * pg);
    s.gold -= goldLost;
    const drop = Math.round(s.bag.length * pb);
    for (let i = 0; i < drop; i++) s.bag.splice(Math.floor(rnd() * s.bag.length), 1);
    // EXP: the whole life's worth, so the level falls back to wherever the rest of it reaches
    const lv0 = s.lvl;
    const total = lifeXp(s);
    const xpLost = Math.floor(total * px);
    let left = total - xpLost, lvl = 1;
    while (left >= xpNeed(lvl)) { left -= xpNeed(lvl); lvl++; }
    s.peakLvl = Math.max(s.peakLvl || 0, lv0);
    if (lvl < lv0) {
      // the growth those levels gave goes with them; it comes back on the way up, the AP do not
      const g = ageGrowth(raceOf(s.race), s.age);
      for (const k of PRIMARY) s.grown[k] = Math.max(0, s.grown[k] - g[k] * LEVEL_SHARE * (lv0 - lvl));
    }
    s.lvl = lvl; s.xp = left;
    const home = AREAS[0].key;
    s.area = home;
    if (s.visited && !s.visited.includes(home)) s.visited.push(home);
    s.san = SAN_WAKE; s.madRoll = undefined; this.madT = 0;
    this.resetLoot(); this.refresh();
    this.say(WAKE, [], 'fate');
    this.say({ zh: '失去 {0}、{1} 件物品、{2} EXP（Lv.{3} → Lv.{4}）', en: 'Lost {0}, {1} items, {2} EXP (Lv.{3} → Lv.{4})' },
      [{ text: '$' + goldLost, cls: 'gold' }, String(drop), { text: String(xpLost), cls: 'xp' }, String(lv0), String(lvl)], 'bad');
    this.emit({ t: 'wake' });
  }

  setSan(v: number): void {
    const before = sanTier(this.s.san);
    this.s.san = Math.max(0, Math.min(SAN_MAX, v));
    const after = sanTier(this.s.san);
    if (after !== before) {
      this.refresh();
      if (after > before) this.say(after === 2 ? { zh: '你開始聽見不該聽見的聲音。（瘋狂）', en: 'You begin to hear what you should not. (Mad)' } : { zh: '你的手在發抖。（動搖）', en: 'Your hands are shaking. (Shaken)' }, [], 'mad');
      else if (after === 0) this.say({ zh: '腦袋清楚多了。（清醒）', en: 'Your head clears. (Lucid)' }, [], 'good');
    }
  }

  private gainXp(x: number): void {
    const s = this.s;
    s.xp += x;
    let up = false;
    while (s.xp >= xpNeed(s.lvl)) {
      s.xp -= xpNeed(s.lvl); s.lvl++; up = true;
      const g = ageGrowth(raceOf(s.race), s.age);
      for (const k of PRIMARY) s.grown[k] += g[k] * LEVEL_SHARE;
      this.say({ zh: '升級！到達 Lv.{0}！', en: 'Level Up! You reach Lv.{0}!' }, [{ text: String(s.lvl), cls: 'good' }], 'good');
      if (s.lvl > (s.peakLvl || 0)) {
        s.peakLvl = s.lvl; s.ap++;
        this.say({ zh: '獲得 {0} 技能點！', en: 'You get {0} AP!' }, [{ text: '1', cls: 'ap' }], 'ap');
      }
    }
    if (up) { this.refresh(); this.hp = this.d.hp; this.mp = this.d.mp; this.emit({ t: 'level' }); }
  }

  private ageTick(dt: number): void {
    const s = this.s;
    s.ageT += dt;
    while (s.ageT + 1e-8 >= YEAR_SEC) {
      s.ageT = Math.max(0, s.ageT - YEAR_SEC); s.age++;
      const g = ageGrowth(raceOf(s.race), s.age);
      for (const k of PRIMARY) s.grown[k] += g[k];
      s.ap += 5;
      this.refresh();
      this.say({ zh: '你 {0} 歲了！', en: 'You are {0} now!' }, [{ text: String(s.age), cls: 'good' }], 'good');
      this.say({ zh: '獲得 {0} 技能點！', en: 'You get {0} AP!' }, [{ text: '5', cls: 'ap' }], 'ap');
      if (s.age === REBIRTH_AGE) this.say({ zh: '已達可轉生年齡。', en: 'Rebirth is now available.' }, [], 'fate');
    }
  }

  private lastPetTap = 0;
  /** Tapping the pal: it answers with a quip; once a minute the tap also deepens the bond a little. */
  petTap(): boolean {
    const st = this.s.pets.find(p => p.uid === this.s.activePet);
    if (!st) return false;
    const d = petOf(st.key)!;
    this.say(pick(d.quips), [], 'pet');
    const now = Date.now();
    if (now - this.lastPetTap > 60_000 && st.bond < BOND_MAX) { st.bondT += 30; this.lastPetTap = now; }
    return true;
  }

  private petBondTick(dt: number): void {
    const st = this.s.pets.find(p => p.uid === this.s.activePet);
    if (!st || st.bond >= BOND_MAX) return;
    st.bondT += dt;
    if (st.bondT >= BOND_SEC) {
      st.bondT -= BOND_SEC; st.bond++; this.refresh();
      const d = petOf(st.key)!;
      this.say({ zh: '和 {0} 的羈絆加深了（{1}）。', en: 'Your bond with {0} deepens ({1}).' }, [{ text: tr(d.stages[stageOf(st.lvl)].name), cls: 'pet' }, String(st.bond)], 'pet');
    }
  }

  private petKill(mlvl: number): void {
    const st = this.s.pets.find(p => p.uid === this.s.activePet);
    if (!st) return;
    const d = petOf(st.key)!;
    st.xp += mlvl >= st.lvl - 5 ? 1 : 0.3;
    while (st.xp >= petXpNeed(st.lvl)) {
      st.xp -= petXpNeed(st.lvl);
      const before = stageOf(st.lvl);
      st.lvl++;
      const after = stageOf(st.lvl);
      if (after > before) {
        if (after === 1) this.say({zh:'{0} 學會了 {1}！',en:'{0} learned {1}!'}, [this.petPart(), tr(petSkills(st)[1].name)], 'pet');
        else this.say({zh:'{0} 的技能效果提升了 25%！',en:'{0} gained 25% skill power!'}, [this.petPart()], 'pet');
      }
      this.refresh();
    }
    if (chance(0.02)) this.say(pick(d.quips), [], 'pet');
  }

  private tryBefriend(stats = this.d, losses = 0): void {
    const s = this.s, m = this.mon;
    if (m.label !== 'friendly' || !canRecruit(s, m.def.key) || s.pets.length >= PAL_SIZE || s.palFilters.mode === 'off') return;
    const d = PETS.find(p => p.mon === m.def.key);
    const boss = !!m.def.boss;
    if (d && chance(captureChance(stats.cp / m.cp, stats.prim.luk, boss, losses))) this.befriend(d.key, m.dye, boss, true);
  }

  befriend(key: string, dye?: string, boss = false, filter = false): void {
    const s = this.s, d = petOf(key);
    if (!d || s.pets.length >= PAL_SIZE) return;
    const p: PetState = { uid: s.nextUid, key, boss, skillIds: rollPetSkills(), lvl: 1, xp: 0, bond: 0, bondT: 0, dye: dye || randomDye(d.art) };
    if (filter && !acceptPal(s, p, boss)) return;
    s.nextUid++;
    s.pets.push(p);
    this.remember('companion', d.mon);
    if (s.activePet === null) s.activePet = p.uid;
    this.refresh();
    this.say({ zh: '{0} 想跟著你走！學會了 {1}。', en: '{0} joins you with {1}!' }, [{ text: tr(d.stages[0].name), cls: 'pet' }, tr(petSkills(p)[0].name)], 'pet');
    this.checkTitles();
  }

  /** Only the player's rarity filter can sell a drop, even when the bag is full. */
  private dropItem(lvl: number): DropResult {
    const s = this.s;
    const it = makeItem(s, lvl, rollRarity(this.d.drop));
    this.loot.items[it.rarity]++;
    if (this.offlineDrops) this.offlineDrops.byRarity[it.rarity]++;
    const label: Part = { text: `${tr(RARITY[it.rarity].name)} ${tr(nameOf(it))}`, color: RARITY[it.rarity].color };
    if (it.rarity < s.autoSell) {
      const g = sellPrice(it); s.gold += g;
      return { label, outcome: 'autoSold', sold: g };
    }
    if (s.bag.length >= BAG_SIZE) return { label, outcome: 'missed' };
    s.bag.push(it);
    return { label, outcome: 'pickedUp' };
  }

  checkTitles(): void {
    let got = false;
    for (const t of TITLES) {
      if (this.s.titles.includes(t.key) || !t.test(this.s.counters, this.s)) continue;
      this.s.titles.push(t.key); got = true;
      this.say({ zh: '獲得稱號「{0}」', en: 'Title earned: {0}' }, [{ text: tr(t.name), cls: 'title' }], 'title');
    }
    if (got) this.refresh();
  }

  /** Identical combat clock offline so short pauses and staggered attacks keep their timing. */
  fastForward(sec: number): OfflineRecap {
    const s = this.s, k0 = s.counters.kills, g0 = s.gold, l0 = s.lvl, b0 = s.bag.length, x0 = lifeXp(s);
    const ageFrom = s.age, ap0 = s.ap, deaths0 = s.counters.deaths, pals0 = s.pets.length, titles0 = s.titles.length;
    // A collapse resets the map tally, so count drops across the whole absence here.
    const drops: DropCounts = { pickedUp: 0, autoSold: 0, missed: 0, byRarity: RARITY.map(() => 0) };
    this.offlineDrops = drops;
    const wasQuiet = this.quiet;
    this.quiet = true;
    try {
      const steps = Math.floor(sec / COMBAT_STEP);
      for (let i = 0; i < steps; i++) this.tick(COMBAT_STEP);
    } finally { this.quiet = wasQuiet; this.offlineDrops = undefined; }
    return {
      kills: s.counters.kills - k0, gold: s.gold - g0, xp: lifeXp(s) - x0,
      ageFrom, ageTo: s.age, ap: s.ap - ap0, deaths: s.counters.deaths - deaths0,
      pals: s.pets.length - pals0, titles: s.titles.length - titles0,
      levelFrom: l0, levelTo: s.lvl, xpLv: s.lvl - l0, items: s.bag.length - b0, ...drops,
    };
  }

  itemOf(uid: number): Item | undefined {
    return this.s.bag.find(i => i.uid === uid) || Object.values(this.s.equip).find(i => i && i.uid === uid);
  }
}
