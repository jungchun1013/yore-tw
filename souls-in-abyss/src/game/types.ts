// Shared types. Everything that changes numbers goes through Mod, so a new system
// (food, guild, events...) only has to register a ModSource in game/mods.ts.

export type StatKey = 'str' | 'dex' | 'int' | 'will' | 'luk';
export const PRIMARY: StatKey[] = ['str', 'dex', 'int', 'will', 'luk'];

export type ModKey =
  | StatKey
  | 'hp' | 'mp' | 'atk' | 'atkMin' | 'atkMax' | 'bal' | 'crit' | 'critDmg' | 'def' | 'prt' | 'speed' | 'magic'
  | 'xp' | 'gold' | 'drop' | 'heal'
  | 'petPower' | 'guard' | 'petHeal'
  | 'dmgTaken' | 'sanDrain';

/** add is applied before mul; mul values from every source are summed (0.1 = +10%). */
export interface Mod { key: ModKey; add?: number; mul?: number }

export type Weight = 'light' | 'medium' | 'heavy';
/** What an item is. A shield goes in the off hand; a heavy weapon needs both hands. */
export type Kind = 'weapon' | 'shield' | 'head' | 'body' | 'legs' | 'feet' | 'ring' | 'neck';
/** Where it is worn: four armour cells (helmet, armour, leggings, boots), two charm cells, and the two hands. */
export type Slot = 'head' | 'body' | 'legs' | 'feet' | 'ring' | 'neck' | 'weapon' | 'off';
export const SLOTS: Slot[] = ['head', 'body', 'legs', 'feet', 'ring', 'neck', 'weapon', 'off'];
export const ARMOR_KINDS: Kind[] = ['head', 'body', 'legs', 'feet'];
/** The slot each kind is worn in. */
export const SLOT_OF: Record<Kind, Slot> = { weapon: 'weapon', shield: 'off', head: 'head', body: 'body', legs: 'legs', feet: 'feet', ring: 'ring', neck: 'neck' };
export const twoHanded = (it: Item | undefined | null): boolean => !!it && it.kind === 'weapon' && it.weight === 'heavy';

export type BagSort = 'new' | 'rarity' | 'slot' | 'cp';
export interface Item {
  uid: number;
  kind: Kind;
  weight?: Weight;   // weapon and armor pieces
  ilvl: number;
  rarity: number;    // index into RARITY: 0 basic, 1 rare .. 4 legendary
  plus: number;      // blacksmith level
  affixes: Mod[];
  name: number;      // index into the name pool of its kind/weight
}

/** dye: the colour of the monster that joined you (data/creatures.ts). */
/** one pal you picked up; `uid` tells apart two of the same kind */
export interface PetState { boss?: boolean; uid: number; key: string; lvl: number; xp: number; bond: number; bondT: number; dye?: string; skillIds: string[]; disabledSkills?: string[] }

export interface Counters {
  kills: number; deaths: number; rebirths: number; bestPlus: number;
  fateLines: number; deepest: number; playSec: number; collapses?: number;
}

export interface Save {
  v: number;
  name: string;
  race: string;
  age: number;
  ageT: number;           // seconds into the current year
  lvl: number;
  xp: number;
  grown: Record<StatKey, number>;   // gained this life (levels + birthdays), lost on rebirth
  legacy: Record<StatKey, number>;  // kept forever, fed by rebirth
  gold: number;
  ap: number;
  skills: Record<string, number>;   // rank index: 0 = not learned, 1 = F ... 15 = 1
  equip: Partial<Record<Slot, Item>>;
  bag: Item[];
  nextUid: number;
  area: string;
  skillsOff?: string[];             // learned skills the player has taken off (missing in older saves: none)
  madRoll?: Record<string, number>;  // while mad: the Abyss's blessing (+) or curse (-) on each ability, whole percents
  peakLvl?: number;                  // highest level this life; levels lost to a collapse give no AP when regained
  visited?: string[];               // areas this soul has stood in (missing in older saves: just the current one)
  fieldbook: Record<string, { fights: number; dyes: string[] }>; // a sighting without a dye is still veiled
  chronicle: import('./chronicle').ChronicleEvent[];
  palFilters: import('./recruitment').PalFilters;
  bosses: Partial<Record<string, { key: string; hp: number; lvl: number; dye: string; friendly: boolean; losses: number }>>;
  pets: PetState[];
  activePet: number | null;      // uid of the pal travelling with you
  titles: string[];
  counters: Counters;
  autoSell: number;       // drops below this rarity are sold on pickup
  bagSort?: BagSort;      // how the bag page lists items; the bag itself stays in pickup order
  san: number;                        // sanity, 0..SAN_MAX
  pact: [string, string] | null;      // gift + curse for this life
  offers: [string, string][] | null;  // what the Abyss offers at the next rebirth
  lastSeen: number;
}

export type L = { zh: string; en: string };
