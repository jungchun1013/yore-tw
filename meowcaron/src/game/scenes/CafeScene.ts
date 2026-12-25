import Phaser from 'phaser';
import { GameController, type GameEvent } from '../../core/controller';
import { CATS } from '../../content/cats';
import { PALETTE } from '../../content/palette';
import { drawBakery } from './bakery';
import { FRONT, STATIONS } from '../../content/upgrades';
import { SPECIES, pickSpecies } from '../../content/customers';
import { FURNITURE_ITEMS, FURNITURE_BY_ID } from '../../content/furniture';
import { HOUSE_DOOR, basketFront } from '../sprites/objects';
import { uiIconCanvas, type UiIcon } from '../sprites/uiIcons';
import { room } from '../shopPalette';
import { OBJECT_DENSITY, SHOP_GRID } from '../sprites/density';
import { JOURNAL_BY_ID, type PetReaction } from '../../content/journal';
import { equipmentTier, PET, isLovedCat, customerGapMultiplier, hasInfluencer, warpMultiplier, ABILITY, abilityReady, abilityUsed, abilityPrime, OFFLINE, RUSH } from '../../core/economy';
import { DIARY_TEXT, SPOT_TEXT, CUSTOMER_POSTS, pick } from '../../content/diarytext';
import { SPECIES_BY_ID } from '../../content/customers';
import type { DiaryKind, DiaryBg } from '../../core/types';
import { CAPTIONS, SUBJECT_NAMES } from '../../content/captions';
import { CAPTIONS_ZH, SUBJECT_ZH, DIARY_ZH, SPECIES_ZH, SPOT_TEXT_ZH, CUSTOMER_POSTS_ZH } from '../../content/zh';
import { t as tr, lang, nameOf, heroName } from '../../i18n';

const FONT = 'Nunito, "Avenir Next", "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", system-ui, sans-serif';
import { CAT_BY_ID } from '../../content/cats';
import { catCanvas, animalCanvas, macaronCanvas, shelfMacaronCanvas, starCanvas, propCanvas, beltCanvas, beltTurnCanvas, BELT_PITCH, BEND_LENGTH, bubbleCanvas, emoteCanvas, whiskCanvas, glowCanvas, furnitureCanvas, toyCanvas, packCanvas, doughCanvas, sackCanvas, ropeCanvas, seatCanvas, overrideCanvas, propRows, PROP_ANCHOR, PROP_NAMES, EMOTE_NAMES, BALL_HOOK, SACK_MOUTH, SPRITE_W } from '../sprites/pixel';
import { fmt } from '../../core/format';
import { BITE_CLOSE_MS, BITE_OPEN_MS, sfx } from '../../core/audio';

const HERO = { color: 'cream', accessory: 'none' };
const MAX_BELT_MACARONS = 40;
const DISPLAY_FLAVOURS = ['pink', 'mint', 'lemon'];
const DISPLAY_PACKAGES = ['gift_t0_pink', 'gift_t1_pistachio', 'gift_t2_sky', 'gift_t3_rose'];
const CUSTOMER = { firstAfterSec: 30, minGapSec: 60, maxGapSec: 120, browseSec: 8 };

type Mode = 'idle' | 'walk' | 'work' | 'lie' | 'react' | 'social' | 'nap' | 'rest' | 'climb' | 'play' | 'eat';
interface Roamer {
  sprite: Phaser.GameObjects.Image; gen: string; slot: number; phase: number;
  mode: Mode; next: Mode; tx: number; ty: number; timer: number; speed: number; petReadyAt: number;
  heart: Phaser.GameObjects.Image | null;
  /** squished flat (manager cat): stays flat while shuffling away */
  flat: boolean;
  /** after being snapped out of slacking the cat stays on task until this time (ms) */
  alertUntil: number;
  /** Flavour key of the stolen macaron, shared by all three bites. */
  eating?: string | null;
  /** seconds accumulator for periodic emotes while napping */
  napAcc: number;
  /** remaining waypoints before the final target */
  route: Pt[];
  /** facility this cat has claimed (one cat per facility) */
  spot: string | null;
  /** one-shot callback when the current walk ends (used for jobs like re-wrapping the display) */
  onArrive?: () => void;
}
interface Social { a: Roamer; b: Roamer; kind: 'cuddle' | 'fight'; started: boolean; until: number }
interface Chat { cat: Roamer; customer: Customer; started: boolean; until: number; acc: number; bubble?: Phaser.GameObjects.Image; turn?: number }
interface BeltMacaron { sprite: Phaser.GameObjects.Image; seg: number; t: number; color: string; flying?: boolean; wrapped?: boolean }
interface Crumb {
  sprite: Phaser.GameObjects.Image;
  vx: number; vy: number; floor: number; bounced: boolean; life: number;
}
interface Customer {
  species: string;
  sprite: Phaser.GameObjects.Image; bubble: Phaser.GameObjects.Image;
  glow?: Phaser.GameObjects.Image; hint?: Phaser.GameObjects.Text; visited?: boolean; fan?: boolean;
  mode: 'enter' | 'queue' | 'browse' | 'leave'; tx: number; ty: number; timer: number; served: boolean;
}
interface Pt { x: number; y: number }

/**
 * The bakery as a small factory room. Machines are spread across the floor and linked by an
 * L-shaped conveyor: mixer → piping → oven along the back, then down to the packing box.
 * Hired cats roam the floor (and can be petted); customers come in through the door to the
 * display cabinets. Depth is sorted by y so everything overlaps naturally.
 */
export class CafeScene extends Phaser.Scene {
  private hero!: Phaser.GameObjects.Image;
  private heroScale = 6;
  private heroY = 0;
  private bgImage: Phaser.GameObjects.Image | null = null;
  private belts: Phaser.GameObjects.TileSprite[] = [];
  private floorShade!: Phaser.GameObjects.Graphics;
  private beltTurns!: Phaser.GameObjects.Image[];
  private beltOverlay!: Phaser.GameObjects.TileSprite;
  private overlayFromY = 0;
  private beltH = 0; private backY = 0; private boxY = 0;
  private propScale = 3; private machineScale = 4;
  private props: Phaser.GameObjects.Image[] = [];
  private whisk!: Phaser.GameObjects.Image;
  private glow2!: Phaser.GameObjects.Image;
  /** the sack at the end of the line */
  private sack!: Phaser.GameObjects.Image;
  private sackFront!: Phaser.GameObjects.Image;
  private seats: Phaser.GameObjects.Image[] = [];
  /** pixel-style rainbow energy bar, left of the owner */
  private energyBar!: Phaser.GameObjects.Graphics;
  private barIcons: Phaser.GameObjects.Image[] = [];
  /** stanchion rope between the counter spot and the waiting line */
  private rope!: Phaser.GameObjects.Image;
  /** furniture placed in the four floor slots (rebuilt from state) */
  private lounge: { key: string; slot: number; img: Phaser.GameObjects.Image; dark?: Phaser.GameObjects.Rectangle; ball?: Phaser.GameObjects.Image; front?: Phaser.GameObjects.Image; use: 'nap' | 'rest' | 'play'; inside: boolean }[] = [];
  private pendingFurniture = true;
  private slotPos: Pt[] = [];
  private glow!: Phaser.GameObjects.Image;
  private whiskBoostUntil = 0;
  private whiskPhase = 0;
  private smokeAcc = 0;
  private stations: Pt[] = [];
  private path: Pt[] = [];
  private roamers: Roamer[] = [];
  private beltMacarons: BeltMacaron[] = [];
  private crumbs: Crumb[] = [];
  private spawnAcc = 0;
  private shelfLayer!: Phaser.GameObjects.Container;
  private counterTill!: Phaser.GameObjects.Image;
  private counterGlass!: Phaser.GameObjects.Graphics;
  private lastShelfCount = -1;
  private shelfAcc = 0;
  private boostOverlay!: Phaser.GameObjects.Rectangle;
  private unsub: (() => void) | null = null;
  private blinkAt = 0;
  private heroBlinking = false;
  private macaronKeys: string[] = [];
  private floatPool: Phaser.GameObjects.Text[] = [];
  private pendingRoamerRebuild = true;
  private returning = false;
  private pendingPropRefresh = true;
  private customers: Customer[] = [];
  private nextCustomerAt = CUSTOMER.firstAfterSec;
  private rushLeft = 0;
  private nextSocialAt = 30;
  /** special abilities are triggered by petting; this is when each becomes ready (session seconds) */
  private readyOutlines: Map<Roamer, Phaser.GameObjects.Image> = new Map();
  private shootingStar: Phaser.GameObjects.Image | null = null;
  private rainbowUntil = 0;
  private rainbowReadyAt = 0;
  private rainbowTaps: number[] = [];
  private trailAcc = 0;
  private social: Social | null = null;
  private chat: Chat | null = null;
  private sessionSec = 0;

  constructor(private ctrl: GameController) { super('cafe'); }

  create(): void {
    this.buildTextures();
    this.floorShade = this.add.graphics().setDepth(1);
    this.shelfLayer = this.add.container(0, 0).setDepth(1);
    this.counterTill = this.add.image(0, 0, 'counterTill');
    this.counterGlass = this.add.graphics();
    for (let i = 0; i < 3; i++) this.belts.push(this.add.tileSprite(0, 0, 10, 10, 'belt').setOrigin(0, 0.5));
    this.beltTurns = [0, 90].map(angle => this.add.image(0, 0, 'beltTurn0').setAngle(angle));
    this.beltOverlay = this.add.tileSprite(0, 0, 10, 10, 'belt').setOrigin(0, 0.5); // the stretch below the packaging machine, drawn over it
    for (const name of STATIONS) this.props.push(this.add.image(0, 0, `prop_${name}_t0`).setOrigin(0.5, 1));
    this.sack = this.add.image(0, 0, 'sack').setOrigin(0.5, 1); // stands on the floor under the belt's end
    const rim = SACK_MOUTH.y + 1;
    this.sackFront = this.add.image(0, 0, 'sack').setOrigin(0.5, 1).setCrop(0, rim, this.sack.width, this.sack.height - rim);
    this.rope = this.add.image(0, 0, 'rope').setOrigin(0.5, 1);
    this.rope2 = this.add.image(0, 0, 'rope').setOrigin(0.5, 1); // a second span: the queue is long
    this.seats = [this.add.image(0, 0, 'seat').setOrigin(0.5, 1), this.add.image(0, 0, 'seat').setOrigin(0.5, 1)];
    this.energyBar = this.add.graphics().setDepth(9401);
    this.whisk = this.add.image(0, 0, 'whisk');
    this.glow = this.add.image(0, 0, 'glow').setAlpha(0);
    this.glow2 = this.add.image(0, 0, 'glow').setAlpha(0).setVisible(false); // the deck oven's upper window

    this.boostOverlay = this.add.rectangle(0, 0, 10, 10, 0xbfe8d4, 0).setOrigin(0).setDepth(9000);

    this.hero = this.add.image(0, 0, 'hero_open').setInteractive({ useHandCursor: true });
    this.hero.on('pointerdown', () => this.onHeroTap());

    this.input.on('pointerdown', (p: Phaser.Input.Pointer, targets: Phaser.GameObjects.GameObject[]) => {
      if (targets.length === 0 && Math.hypot(p.x - this.hero.x, p.y - this.hero.y) < this.hero.displayWidth * 0.75) this.onHeroTap();
    });

    this.scale.on('resize', () => this.layout());
    this.layout();
    this.primeAbilities();
    this.unsub = this.ctrl.on((e) => this.onEvent(e));
    this.events.once('shutdown', () => {
      this.unsub?.();
      sfx.setNapping(false);
    });
    if (window.__mc) window.__mc.debug = {
      spawnCustomer: () => this.spawnCustomer(),
      customer: () => { const c = this.customers.find((x) => x.mode === 'browse') ?? this.customers[0]; return c ? { x: c.sprite.x, y: c.sprite.y - 8 * this.roamerScale(), mode: c.mode, species: c.species } : null; },
      roamer: () => { const r = this.roamers.find((x) => x.mode === 'idle' || x.mode === 'walk'); return r ? { x: r.sprite.x, y: r.sprite.y - 8 * this.roamerScale(), gen: r.gen, slot: r.slot } : null; },
      bless: () => this.doBless(),
      timeSkip: () => this.doTimeWarp(),
      shootStar: () => { this.spawnShootingStar(); return this.shootingStar ? { x: this.shootingStar.x, y: this.shootingStar.y } : null; },
      star: () => (this.shootingStar ? { x: this.shootingStar.x, y: this.shootingStar.y } : null),
      social: (kind: string) => this.startSocial(kind as 'cuddle' | 'fight' | 'nap' | 'rest'),
      climber: () => { const r = this.roamers.find((x) => x.spot === 'cattree'); return r ? { y: r.sprite.y, mode: r.mode } : null; },
      furniture: () => this.lounge.map((it) => it.key),
      play: () => { const r = this.freeRoamers()[0]; return r ? this.sendToPlay(r) : false; },
      eat: () => { const r = this.freeRoamers()[0]; if (!r) return false; this.sendToEat(r); return r.next === 'eat'; },
      hits: (x: number, y: number) => { const ptr = this.input.activePointer; ptr.x = x; ptr.y = y; const objs = this.input.hitTestPointer(ptr) as Phaser.GameObjects.Image[]; return objs.map((o) => ({ key: o.texture?.key, depth: o.depth, x: Math.round(o.x), y: Math.round(o.y), flip: o.flipX, angle: Math.round(o.angle), ox: o.originX, oy: o.originY })); },
      scene: () => this as unknown,
      eater: () => { const r = this.roamers.find((x) => x.mode === 'eat'); return r ? { x: r.sprite.x, y: r.sprite.y - 4 * this.roamerScale(), gen: r.gen } : null; },
      rainbow: () => this.nyanDash(),
      windower: () => { const r = this.roamers.find((x) => x.spot === 'window'); return r ? { x: Math.round(r.sprite.x), y: Math.round(r.sprite.y), tx: Math.round(r.tx), ty: Math.round(r.ty), mode: r.mode, next: r.next, route: r.route.length, counterY: Math.round(this.counters[0].y), topX: Math.round(this.counters[0].x) } : null; },
      napper: () => { const r = this.roamers.find((x) => x.mode === 'nap'); return r ? { x: r.sprite.x, y: r.sprite.y - 4 * this.roamerScale(), gen: r.gen, slot: r.slot } : null; },
    };
  }

  private buildTextures(): void {
    const add = (key: string, c: HTMLCanvasElement) => { if (!this.textures.exists(key)) this.textures.addCanvas(key, c); };
    add('hero_open', overrideCanvas('hero:open') ?? catCanvas(HERO.color, HERO.accessory, 'open'));
    add('hero_blink', overrideCanvas('hero:blink') ?? catCanvas(HERO.color, HERO.accessory, 'blink'));
    add('hero_happy', overrideCanvas('hero:happy') ?? catCanvas(HERO.color, HERO.accessory, 'happy'));
    add('hero_laugh', catCanvas(HERO.color, HERO.accessory, 'laugh'));
    for (const c of CATS) {
      add(`cat_${c.id}_open`, overrideCanvas(`cat:${c.id}:open`) ?? catCanvas(c.coat, c.accessory, 'open'));
      add(`cat_${c.id}_blink`, overrideCanvas(`cat:${c.id}:blink`) ?? catCanvas(c.coat, c.accessory, 'blink'));
      add(`cat_${c.id}_happy`, overrideCanvas(`cat:${c.id}:happy`) ?? catCanvas(c.coat, c.accessory, 'happy'));
      add(`cat_${c.id}_laugh`, catCanvas(c.coat, c.accessory, 'laugh'));
      add(`cat_${c.id}_back`, overrideCanvas(`cat:${c.id}:back`) ?? catCanvas(c.coat, c.accessory, 'back'));
      add(`cat_${c.id}_sleep`, overrideCanvas(`cat:${c.id}:sleep`) ?? catCanvas(c.coat, c.accessory, 'sleep'));
      add(`cat_${c.id}_fight`, overrideCanvas(`cat:${c.id}:fight`) ?? catCanvas(c.coat, c.accessory, 'fight'));
      add(`cat_${c.id}_sad`, overrideCanvas(`cat:${c.id}:sad`) ?? catCanvas(c.coat, c.accessory, 'sad'));
      add(`cat_${c.id}_chew`, overrideCanvas(`cat:${c.id}:chew`) ?? catCanvas(c.coat, c.accessory, 'chew'));
    }
    for (const k of Object.keys(PALETTE)) add(`mac_${k}`, macaronCanvas(k));
    this.macaronKeys = ['pink', 'mint', 'lemon', 'sky', 'lavender', 'peach', 'rose', 'pistachio'].map((k) => `mac_${k}`);
    add('star', starCanvas());
    add('belt', beltCanvas());
    for (let i = 0; i < BELT_PITCH; i++) add('beltTurn' + i, beltTurnCanvas(i));
    for (const name of PROP_NAMES) for (let t = 0; t <= 3; t++) add(`prop_${name}_t${t}`, propCanvas(name, t, OBJECT_DENSITY));
    add('counterTill', propCanvas('front', 1));
    add('sack', sackCanvas()); add('rope', ropeCanvas()); add('seat', seatCanvas());
    for (const macaron of this.macaronKeys) {
      const k = macaron.slice(4);
      add(`mac_shelf_${k}`, shelfMacaronCanvas(k));
      // Cut the chips from the actual pastry so the filling and both shell tones match.
      const pastry = this.textures.get(`mac_shelf_${k}`);
      pastry.add('shell', 0, 1, 2, 2, 2);
      pastry.add('cream', 0, 0, 4, 3, 2);
      pastry.add('shard', 0, 0, 4, 3, 3);
      pastry.add('speck', 0, 2, 3, 1, 1);
      pastry.firstFrame = '__BASE'; // add() otherwise defaults every belt item to the first chip
      add(`ball_${k}`, doughCanvas(k));
      for (let t = 0; t <= 3; t++) add(`gift_t${t}_${k}`, packCanvas(t, k));
    }
    for (const sp of SPECIES) for (const coat of sp.coats) { add(`cust_${sp.id}_${coat}`, animalCanvas(sp, coat)); add(`cust_${sp.id}_${coat}_happy`, animalCanvas(sp, coat, 'happy')); add(`cust_${sp.id}_${coat}_fan`, animalCanvas(sp, coat, 'open', true)); add(`cust_${sp.id}_${coat}_fan_happy`, animalCanvas(sp, coat, 'happy', true)); }
    add('bubble', bubbleCanvas());
    add('bubble_note', bubbleCanvas('note'));
    add('bubble_shades', bubbleCanvas('shades'));
    add('bubble_heart', bubbleCanvas('heart'));
    add('bubble_money', bubbleCanvas('money'));
    { const c = document.createElement('canvas'); c.width = 8; c.height = 8; const x = c.getContext('2d')!; const rows = ['..#...#.', '.#...#..', '.#...#..', '..#...#.', '...#...#', '..#...#.', '.#...#..', '.#...#..']; rows.forEach((r, y) => [...r].forEach((ch, xx) => { if (ch === '#') { x.fillStyle = '#FFFFFF'; x.fillRect(xx, y, 1, 1); } })); add('steam', c); }
    { const c = document.createElement('canvas'); c.width = 8; c.height = 6; const x = c.getContext('2d')!; ['#ff5f6d', '#ffb347', '#fff36b', '#7ee787', '#6fb3ff', '#c38cff'].forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i, 8, 1); }); add('icon_rainbow', c); }
    for (const e of EMOTE_NAMES) add(`emote_${e}`, emoteCanvas(e));
    add('emote_heart_red', emoteCanvas('heart', '#E8453C'));
    add('whisk', whiskCanvas());
    add('glow', glowCanvas());
    for (const f of FURNITURE_ITEMS) add(`furn_${f.sprite}`, furnitureCanvas(f.sprite, OBJECT_DENSITY));
    add('furn_hangball_ball', furnitureCanvas('hangball_ball', OBJECT_DENSITY));
    add('furn_basket_front', basketFront(furnitureCanvas('basket', OBJECT_DENSITY)));
    add('toy_yarn', toyCanvas('yarn'));
  }

  private narrow(): boolean { return this.scale.width < 700; }
  /** One pixel size for the whole scene: every sprite is drawn at this scale so pixels match. */
  private roamerScale(): number { return Math.max(2, Math.round(this.propScale * 0.8)); }

  // ---- layout -------------------------------------------------------------------------------

  /** Counter rectangles (top face) in stage coordinates. */
  private counters: { x: number; y: number; w: number; h: number }[] = [];
  /** Each machine has a short enamel worktop interrupting the belt. */
  private cellGfx: Phaser.GameObjects.Graphics[] = [];
  private rope2!: Phaser.GameObjects.Image;
  private display = { x: 0, y: 0, w: 0, h: 0 };
  private displayShelf = this.display;
  private counterStage = 0;
  private pastryScale = 1;
  /** packaging tier currently shown on the display counter (lags the bought tier until a cat has re-wrapped the stock) */
  private shelfTier = 0;
  private rewrapping = false;
  private wallH = 0;
  private counterFront = 0;

  private layout(): void {
    const w = this.scale.width, h = this.scale.height;
    const unit = Math.min(w, h);
    const narrow = this.narrow();
    this.propScale = Phaser.Math.Clamp(Math.round(unit / 180), 2, 4);
    this.machineScale = this.propScale;
    this.beltH = 8 * this.propScale;
    this.wallH = Math.round(h * 0.10);
    const depth = 13 * this.propScale;          // counter top-face depth
    this.counterFront = 4 * this.propScale;     // visible front face (3/4 view)

    // hero: the owner, drawn at double pixel size, sitting in the bottom-left corner (no frame)
    this.heroScale = this.propScale * 1.6; // the owner, a little smaller than before
    void narrow;
    this.cam = { x: 4 + 4 * this.heroScale, y: 0, w: 22 * this.heroScale + 8, h: 16 * this.heroScale + 8 }; // room on the left for the energy bar
    this.cam.y = h - this.cam.h - 4;
    const heroFeet = h - 6;
    this.heroY = heroFeet - 12 * this.heroScale;
    this.hero.setScale(this.heroScale).setPosition(this.cam.x + this.cam.w / 2, this.heroY).setDepth(9400);
    if (this.camGfx) { this.camGfx.destroy(); this.camGfx = null; }

    if (window.__mc) window.__mc.hero = () => ({ x: this.hero.x, y: this.hero.y });
    this.tweens.killTweensOf(this.hero);
    this.tweens.add({ targets: this.hero, y: this.heroY + 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // customer display counter along the front (bottom edge), right of the cam; customers order from the street side
    const dx = this.cam.x + this.cam.w + w * 0.02;
    // the display counter gives up its right end so a full empty bay sits between it and the front counter (the sack's spot)
    const sackGap = 28 * this.propScale;
    const rightCx = Math.min(w * 0.82 + 22 * this.roamerScale(), w - 13 * this.propScale - 2 * this.propScale); // room for the packaging table (26 px wide) beside the right-hand run
    const displayEndOrig = dx + Math.max(80, Math.min(w * 0.40, w * 0.62 - dx));
    // At phone scale, leave room for loose sweets and all four packages.
    this.display = { x: dx, y: h * (narrow ? 0.78 : 0.80), w: Math.max(92, displayEndOrig - sackGap - dx), h: depth };

    // U-shaped work counter: along the top, down the right side, then back along the front to the display counter
    // the work counter sits two cat-heights higher than before and one cat-width further right: more floor to roam
    const catH = 16 * this.roamerScale(), catW = 22 * this.roamerScale();
    const topY = Math.round(Math.max(narrow ? Math.min(74, h * 0.29) : 0, this.wallH + 6 * this.propScale, this.wallH + h * (narrow ? 0.34 : 0.27) - 2 * catH));
    const frontY = this.display.y;
    // Keep a visible strip of belt between the stations even at phone width.
    const topX0 = Math.round(Math.min(w * 0.22 + 2 * catW - 16 * this.propScale, rightCx - 82 * this.propScale));
    const topCounter = { x: topX0, y: topY, w: rightCx + depth / 2 - topX0, h: depth };
    const rightCounter = { x: rightCx - depth / 2, y: topY + depth, w: depth, h: frontY - (topY + depth) };
    const frontX0 = this.display.x + this.display.w + sackGap; // the front counter stays where it was; the bay is carved from the display counter
    const sackCx = frontX0 - sackGap / 2;
    const sackX = frontX0; // the belt stops at the counter's end; gifts drop off it into the sack
    const frontCounter = { x: frontX0, y: frontY, w: rightCx + depth / 2 - frontX0, h: depth };
    this.counters = [topCounter, rightCounter, frontCounter];
    this.drawDisplayCounter();

    this.backY = topY + depth / 2;
    const frontCy = frontY + depth / 2;
    this.boxY = frontCy;
    // The line: energy balls from pats and working cats gather in the mixer, which sends a ball onto the belt;
    // past the piping station, through the oven (→ macaron), round the corner, down the right side, through the
    // packaging machine at the bottom-right corner (→ gift in the macaron's colour) and into the sack at the end.
    // mixer, piping and oven spread evenly from the counter's left end to just before the corner
    const mx0 = topX0 + 12 * this.propScale, mx1 = rightCx - 30 * this.propScale;
    const ovenX = Math.max(mx0 + 35 * this.propScale, mx1 - 16 * this.propScale);
    this.stations = [
      { x: mx0, y: this.backY },                 // mixer: the belt starts here
      { x: (mx0 + mx1) / 2, y: -1000 },          // tray station: upgrades only, not on the floor (nothing to transform yet)
      { x: ovenX, y: this.backY },               // oven: balls become macarons
      { x: rightCx, y: frontCy - 2 * catH },     // packaging machine (the "box" upgrade line): on the right-hand belt, two cats above the corner
    ];
    this.path = [this.stations[0], this.stations[2], { x: rightCx, y: this.backY }, { x: rightCx, y: frontCy }, { x: sackX, y: frontCy }];
    const [back, down, front] = this.belts;
    const hb = this.beltH / 2; // the runs overlap by half a belt width at the two corners: no notches
    back.setPosition(this.stations[0].x, this.backY).setRotation(0)
      .setSize(rightCx + hb - this.stations[0].x, this.beltH).setTileScale(this.propScale / SHOP_GRID).setDepth(topCounter.y + topCounter.h + this.counterFront + 1);
    down.setPosition(rightCx, this.backY - hb).setRotation(Math.PI / 2)
      .setSize(frontCy - this.backY + 2 * hb, this.beltH).setTileScale(this.propScale / SHOP_GRID).setDepth(rightCounter.y + rightCounter.h + this.counterFront + 1);
    front.setPosition(rightCx + hb, frontCy).setRotation(Math.PI)
      .setSize(rightCx + hb - sackX, this.beltH).setTileScale(this.propScale / SHOP_GRID).setDepth(frontCounter.y + frontCounter.h + this.counterFront + 1);
    // below the packaging machine the belt runs in front of it: that stretch is a second tile sprite above the machine
    this.overlayFromY = this.stations[3].y + depth / 2;
    this.beltOverlay.setPosition(rightCx, this.overlayFromY).setRotation(Math.PI / 2)
      .setSize(frontCy - hb - this.overlayFromY, this.beltH).setTileScale(this.propScale / SHOP_GRID).setDepth(down.depth + 3);
    // Each bend sits above its own outgoing run, with room for a pastry above it.
    this.beltTurns[0].setPosition(rightCx, this.backY).setDisplaySize(this.beltH, this.beltH).setDepth(down.depth + 0.5);
    this.beltTurns[1].setPosition(rightCx, frontCy).setDisplaySize(this.beltH, this.beltH).setDepth(front.depth + 0.5);
    // The belt disappears beneath each machine's enamel worktop.
    const sc = this.machineScale;
    const topBase = topCounter.y + topCounter.h - 2;
    const cellW = 26 * sc;
    const lip = 2 * this.propScale;
    this.drawWorktops([
      { x: this.stations[0].x - cellW / 2, y: topCounter.y - lip, w: cellW, h: depth + 2 * lip, front: this.counterFront, depth: back.depth + 0.7 },
      { x: this.stations[2].x - cellW / 2, y: topCounter.y - lip, w: cellW, h: depth + 2 * lip, front: this.counterFront, depth: back.depth + 0.7 },
      { x: rightCx - cellW / 2, y: this.stations[3].y + depth / 2 + lip + 2 - (depth + 2 * lip), w: cellW, h: depth + 2 * lip, front: this.counterFront, depth: down.depth + 0.7 }, // the same table as the two above, across the right-hand run
    ]);
    this.props.forEach((p, i) => {
      const st = this.stations[i];
      // Above the belt and worktop so items slide through the machine.
      if (i === 1) { p.setVisible(false); return; } // the tray station stays off the floor for now
      if (i === 3) p.setOrigin(0.5, 1).setScale(sc / OBJECT_DENSITY).setPosition(st.x, st.y + depth / 2).setDepth(down.depth + 2); // across the right-hand run: items go in under it, the belt below it runs in front
      else p.setOrigin(0.5, 1).setScale(sc / OBJECT_DENSITY).setPosition(st.x, topBase).setDepth(topBase + 2 + this.counterFront + 4);
    });
    // the sack stands on the floor in its own bay, mouth up toward the belt end hanging above it
    const sackFeet = frontCounter.y + frontCounter.h + this.counterFront + 2;
    this.sack.setScale(sc / SHOP_GRID).setPosition(sackCx, sackFeet).setDepth(sackFeet + 1);
    this.sackFront.setScale(sc / SHOP_GRID).setPosition(sackCx, sackFeet).setDepth(this.sack.depth + 0.5);
    this.seats.forEach((im, i) => { const p = this.counterSeat(i); im.setScale(this.propScale).setPosition(p.x, p.y + 2).setDepth(p.y - 1); });
    // stanchion rope on the street side, at the display counter's right end: counter spot on the left, queue on the right
    const ropeY = Math.min(h - 2, this.display.y + this.display.h + this.counterFront + 16 * this.roamerScale() + 4);
    this.rope.setScale(sc).setPosition(this.display.x + this.display.w + 12 * sc, ropeY + 3).setDepth(ropeY + 3); // in front of the customers standing at the same line
    this.rope2.setScale(sc).setPosition(this.rope.x + 18 * sc, ropeY + 3).setDepth(ropeY + 3); // shares the middle stanchion
    this.placeMovingParts();

    // four furniture slots down the left side
    const fs = this.propScale;
    // all four on the left, zig-zagging down the wall so nothing overlaps
    const base = topY + depth + this.counterFront;
    // all four furniture spots run down the left wall, staggered, below the counter line
    const slotMaxY = this.cam.y - 2 * fs; // never down into the owner's corner (phones: the floor is short)
    this.slotPos = [ // spread out down the left wall
      { x: w * 0.08, y: Math.min(base + 68 * fs, slotMaxY) },
      { x: w * 0.17, y: base + 8 * fs },
      { x: w * 0.07, y: Math.min(base + 28 * fs, slotMaxY - 40 * fs) },
      { x: w * 0.17, y: Math.min(base + 48 * fs, slotMaxY - 20 * fs) },
    ];
    this.pendingFurniture = true;

    this.boostOverlay.setSize(w, h);
    this.bakeBackground(w, h);
    this.roamers.forEach((r) => { r.sprite.destroy(); r.heart?.destroy(); });
    this.clearCrumbs();
    this.roamers = [];
    this.pendingRoamerRebuild = true;
    this.pendingPropRefresh = true;
    this.rewrapping = false; // The old delivery route no longer exists after a resize.
    this.lastShelfCount = -1;
    this.refreshShelf();
    for (const m of this.beltMacarons) m.sprite.destroy();
    this.beltMacarons = [];
    for (const c of this.customers) { c.sprite.destroy(); c.bubble.destroy(); c.glow?.destroy(); c.hint?.destroy(); }
    this.customers = [];
  }

  /** Bake the room and the fixed worktops once at each viewport size. */
  private bakeBackground(w: number, h: number): void {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    drawBakery(g, w, h, this.wallH, this.propScale);
    // One worktop wraps around the entire line. The inset carries a short cast shadow.
    const [top, right, front] = this.counters;
    if (top && right && front) {
      for (const c of [top, right, front]) g.fillStyle(room.cream).fillRect(c.x, c.y, c.w, c.h);
      const u = this.propScale / SHOP_GRID;
      g.fillStyle(room.oatSide).fillRect(right.x, right.y, u*2, right.h);
      g.fillStyle(room.woodShade, .15).fillRect(right.x-2*u, right.y, 2*u, right.h);
      this.counterLip(g, top.x, top.y + top.h, right.x - top.x);
      this.counterLip(g, front.x, front.y + front.h, front.w);
    }
    const key = 'bg_room';
    if (this.textures.exists(key)) this.textures.remove(key);
    g.generateTexture(key, Math.ceil(w), Math.ceil(h));
    g.destroy();
    if (this.bgImage) this.bgImage.destroy();
    this.bgImage = this.add.image(0, 0, key).setOrigin(0).setDepth(0);
  }

  /** The same maple apron under the conveyor and the shop counter. */
  private counterLip(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number): void {
    const u = this.propScale / SHOP_GRID;
    g.fillStyle(room.oatSide).fillRect(x, y, w, this.counterFront);
    g.fillStyle(room.biscuit).fillRect(x, y, w, u);
    g.fillStyle(room.oatShade).fillRect(x, y + this.counterFront-u, w, u);
    g.fillStyle(room.woodShade, .18).fillRect(x - 2*u, y + this.counterFront, w, u*2);
  }

  /** Enamel worktops above the rails, below the pastries. */
  private drawWorktops(cells: { x: number; y: number; w: number; h: number; front: number; depth: number }[]): void {
    while (this.cellGfx.length < cells.length) this.cellGfx.push(this.add.graphics());
    this.cellGfx.forEach((g, i) => {
      const c = cells[i]; g.clear(); if (!c) return;
      g.setDepth(c.depth);
      g.fillStyle(room.cream).fillRect(c.x, c.y, c.w, c.h);
      const u = this.propScale / SHOP_GRID;
      g.fillStyle(room.oat).fillRect(c.x, c.y, 2*u, c.h);
      g.fillStyle(room.mist).fillRect(c.x, c.y + c.h, c.w, c.front);
      g.fillStyle(room.mistLight).fillRect(c.x, c.y + c.h, c.w, u);
      g.fillStyle(room.mistShade).fillRect(c.x, c.y + c.h + c.front - u, c.w, u);
    });
  }

  private frontStage(): number {
    const { upgrades } = this.ctrl.state;
    return upgrades.includes(FRONT.chilled) ? 2 : upgrades.includes(FRONT.checkout) ? 1 : 0;
  }

  /** The display counter is a live object (depth = its front edge) so sprites sort against it naturally. */
  private drawDisplayCounter(): void {
    const c = this.display;
    this.counterStage = this.frontStage();
    this.pastryScale = this.measurePastries();
    if (!this.counterGfx) this.counterGfx = this.add.graphics();
    const g = this.counterGfx;
    g.clear();
    g.fillStyle(room.cream).fillRect(c.x, c.y, c.w, c.h);
    const unit = this.propScale;
    g.fillStyle(room.oat).fillRect(c.x + unit, c.y + unit, c.w-2*unit, c.h-2*unit);
    this.counterLip(g, c.x, c.y + c.h, c.w);
    g.setDepth(c.y + c.h + this.counterFront);

    const till = this.counterTill.setVisible(this.counterStage > 0);
    const glass = this.counterGlass.clear().setVisible(this.counterStage === 2);
    if (!this.counterStage) return;
    const shelf = this.displayShelf;
    const reserved = c.w - shelf.w;
    const size = Math.floor(Math.min(reserved / till.width, (c.h - 2 * unit) / till.height));
    till.setDepth(g.depth + 1).setScale(size)
      .setPosition(Math.round(c.x + reserved / 2), Math.round(c.y + c.h / 2));
    if (this.counterStage !== 2) return;

    // The glass sits in front of the stock. Only its narrow steel rim is opaque.
    const p = this.pastryScale;
    const x = shelf.x, y = Math.round(c.y + unit), w = shelf.w, h = c.h - 2 * unit;
    glass.setDepth(g.depth + 1.25);
    glass.fillStyle(room.sky, 0.2).fillRect(x, y, w, h);
    glass.fillStyle(room.steelShade).fillRect(x, y, p, h).fillRect(x + w - p, y, p, h)
      .fillRect(x, y + h - p, w, p);
    glass.fillStyle(room.steel).fillRect(x, y, w, p);
    glass.fillStyle(room.cream, 0.9).fillRect(x + 2*p, y + p, 4*p, p)
      .fillRect(x + 2*p, y + 2*p, 2*p, p);
  }

  private measurePastries(): number {
    const sweetWidth = this.textures.getFrame('mac_shelf_pink').width;
    const packages = DISPLAY_PACKAGES.map(key => this.textures.getFrame(key));
    const giftWidth = packages.reduce((sum, frame) => sum + frame.width, 0);
    // Reserve space for two sweets and every box at the same integer scale
    // throughout the run. One gap per item, an extra split and side margins.
    const fullWidth = 2 * (sweetWidth + 1) + giftWidth + packages.length + 3;
    const { x, w } = this.display;
    const reserved = this.counterStage ? Math.floor(Math.min(w * 0.24, this.propScale * 11, w - fullWidth)) : 0;
    this.displayShelf = { ...this.display, x: Math.round(x) + reserved, w: Math.floor(w) - reserved };
    return Math.max(1, Math.min(this.propScale - 1, Math.floor(this.displayShelf.w / fullWidth)));
  }

  /** Use the same slots for the display and the cat's hand-off animation. */
  private shelfSlots() {
    const count = this.lastShelfCount;
    if (count <= 0) return [];
    const { x, y, w, h } = this.displayShelf;
    const scale = this.pastryScale;
    const sweetWidth = this.textures.getFrame('mac_shelf_pink').width;
    const packages = DISPLAY_PACKAGES.map(key => this.textures.getFrame(key));
    const giftCount = count >= 2 ? this.shelfTier + 1 : 0;
    const giftWidth = (n: number) => packages.slice(0, n).reduce((sum, frame) => sum + frame.width, 0);
    const minGap = scale;
    const split = giftCount ? 2 * scale : 0;
    const available = Math.floor(w) - 2 * scale - split;
    const boxes = giftWidth(giftCount) * scale;
    const capacity = Math.floor((available - boxes - giftCount * minGap + minGap) / (sweetWidth * scale + minGap));
    const loose = Math.min(capacity, count - (giftCount ? 1 : 0));
    const items = [
      ...DISPLAY_FLAVOURS.slice(0, loose).map(k => `mac_shelf_${k}`),
      ...DISPLAY_PACKAGES.slice(0, giftCount),
    ];
    const artWidth = loose * sweetWidth * scale + boxes;
    const gap = Math.min(2 * scale, Math.floor((available - artWidth) / Math.max(1, items.length - 1)));
    const rowWidth = artWidth + (items.length - 1) * gap + split;
    const baseline = Math.round(y + (h + Math.max(...packages.map(p => p.height)) * scale) / 2);
    let left = Math.round(x + (w - rowWidth) / 2);
    return items.map((key, i) => {
      if (i === loose) left += split;
      const frame = this.textures.getFrame(key);
      const itemW = frame.width * scale;
      const slot = { key, scale, x: left + itemW / 2, y: baseline - frame.height * scale / 2 };
      left += itemW + gap;
      return slot;
    });
  }

  private refreshShelf(): void {
    const count = Math.min(4, Math.floor(Math.log10(this.ctrl.state.totalEarned + 1) * 1.6));
    if (count === this.lastShelfCount) return;
    this.lastShelfCount = count;
    this.shelfLayer.removeAll(true);
    const slots = this.shelfSlots();
    if (this.rewrapping) slots.pop(); // Leave the new box's place open until delivery.
    for (const { key, x, y, scale } of slots) {
      this.shelfLayer.add(this.add.image(x, y, key).setScale(scale));
    }
    this.shelfLayer.setDepth(this.display.y + this.display.h + this.counterFront + 1);
  }

  /** A machine's anchor (whisk, nozzle, window, lid) in scene pixels for its current tier. */
  private anchor(i: number): Pt {
    const st = STATIONS[i], p = this.props[i];
    const a = PROP_ANCHOR[st][equipmentTier(this.ctrl.state, st)] ?? { x: 11, y: 12 };
    return { x: p.x + (a.x - 11) * p.scaleX * OBJECT_DENSITY, y: p.y - (24 - a.y) * p.scaleY * OBJECT_DENSITY };
  }
  /** Top edge of a machine (templates are bottom-aligned, so short machines are shorter). */
  private machineTop(i: number): number { const p = this.props[i]; return p.y - propRows(STATIONS[i], equipmentTier(this.ctrl.state, STATIONS[i])) * p.scaleY * OBJECT_DENSITY; }

  /** The whisk spins inside the mixer bowl and the oven window carries a flickering glow; both follow the tier's anchors. */
  private placeMovingParts(): void {
    const mixer = this.props[0], oven = this.props[2];
    const wa = this.anchor(0), ga = this.anchor(2);
    this.whisk.setVisible(!!PROP_ANCHOR.mixer[equipmentTier(this.ctrl.state, 'mixer')]); // the sifter and the spatula have no whisk
    this.whisk.setScale(this.propScale / SHOP_GRID).setPosition(wa.x, wa.y).setDepth(mixer.depth + 1);
    const deck = equipmentTier(this.ctrl.state, 'oven') === 3; // two decks, two fires
    const width = 1.5 * this.machineScale, height = (deck ? 1 : 1.5) * this.machineScale;
    this.glow.setScale(width, height).setPosition(ga.x, ga.y).setDepth(oven.depth + 1);
    this.glow2.setVisible(deck).setScale(width, height).setPosition(ga.x, ga.y - 8 * this.machineScale).setDepth(oven.depth + 1);
  }

  private refreshProps(): void {
    this.pendingPropRefresh = false;
    STATIONS.forEach((st, i) => {
      const key = `prop_${st}_t${equipmentTier(this.ctrl.state, st)}`;
      const p = this.props[i];
      if (p.texture.key !== key) {
        p.setTexture(key);
        const s = p.scaleX;
        this.tweens.add({ targets: p, scaleX: s * 1.25, scaleY: s * 1.25, duration: 160, yoyo: true, ease: 'Quad.out' });
        for (let k = 0; k < 6; k++) { const sp = this.add.image(p.x + (Math.random() - 0.5) * p.displayWidth, p.y - Math.random() * p.displayHeight, 'star').setScale(this.propScale * (0.6 + Math.random() * 0.6)).setDepth(p.depth + 3); this.tweens.add({ targets: sp, y: sp.y - 20, alpha: 0, duration: 600 + Math.random() * 300, delay: k * 60, onComplete: () => sp.destroy() }); }
      }
    });
    this.placeMovingParts();
    if (this.frontStage() !== this.counterStage) {
      const previousScale = this.pastryScale;
      this.drawDisplayCounter();
      if (previousScale !== this.pastryScale) {
        for (const item of this.beltMacarons) {
          if (!item.flying && item.sprite.active) item.sprite.setScale(this.pastryScale);
        }
      }
      this.lastShelfCount = -1;
      this.refreshShelf();
    }
    const boxTier = equipmentTier(this.ctrl.state, 'box');
    if (boxTier !== this.shelfTier) {
      this.rewrapping = false;
      this.shelfTier = boxTier;
      this.lastShelfCount = -1;
      this.refreshShelf();
    }
  }


  /** (Re)create the furniture sprites from the four slots in state. */
  private rebuildFurniture(): void {
    this.pendingFurniture = false;
    for (const it of this.lounge) { it.img.destroy(); it.dark?.destroy(); it.ball?.destroy(); it.front?.destroy(); }
    this.lounge = [];
    const fs = this.propScale;
    // Window light falls towards the left. Two short, tinted patches ground each prop.
    const shadow = this.floorShade.clear();
    const contact = (img: Phaser.GameObjects.Image, ratio: number) => {
      const width = Math.round(img.displayWidth * ratio / fs) * fs;
      const x = Math.round(img.x-width/2), y = Math.round(img.y);
      shadow.fillStyle(room.clayEdge, .12).fillRect(x-2*fs, y-fs, width+fs, fs*1.5);
      shadow.fillStyle(room.woodShade, .22).fillRect(x, y-fs*.5, width, fs);
    };
    contact(this.sack, .65);
    const halfWidth = (sprite: string) => this.textures.get('furn_' + sprite).getSourceImage().width * fs / (2 * OBJECT_DENSITY);
    const outerWidth = Math.max(...[0, 2].map(i => {
      const other = FURNITURE_BY_ID[this.ctrl.state.furnitureSlots[i] ?? ''];
      if (!other) return 0;
      const radius = halfWidth(other.sprite);
      return Math.max(radius + 2 * fs, this.slotPos[i].x) + radius;
    }));
    this.ctrl.state.furnitureSlots.forEach((id, slot) => {
      if (!id) return;
      const def = FURNITURE_BY_ID[id]; const spot = this.slotPos[slot];
      if (!def || !spot) return;
      const half = halfWidth(def.sprite);
      // Keep the inner column clear of wide tent roofs and away from the mixer.
      const inner = slot % 2 === 1;
      const minX = (inner ? outerWidth : 0) + half + 2 * fs;
      const maxX = this.counters[0].x - half - 4 * fs;
      const p = { x: Math.round(Math.max(half + fs, Math.min(maxX, Math.max(minX, spot.x)))), y: Math.round(spot.y) };
      const fd = 5 + p.y / 10000; // furniture lies on the floor: every walking cat passes in front of it; only cats using it sort inside/behind
      const img = this.add.image(p.x, p.y, `furn_${def.sprite}`).setOrigin(0.5, 1).setScale(fs / OBJECT_DENSITY).setDepth(fd);
      contact(img, def.id === 'cathouse' || def.id.startsWith('tent') ? .78 : .56);
      let dark: Phaser.GameObjects.Rectangle | undefined;
      if (def.inside) {
        const d = HOUSE_DOOR;
        dark = this.add.rectangle(p.x - half + d.x * fs, p.y - img.displayHeight + d.y * fs,
          d.w * fs, d.h * fs, room.cocoa).setOrigin(0, 0).setDepth(fd - 2);
      }
      let ball: Phaser.GameObjects.Image | undefined;
      if (def.id === 'hangball') {
        const hookX = p.x - img.displayWidth / 2 + BALL_HOOK.x * fs;
        const hookY = p.y - img.displayHeight + BALL_HOOK.y * fs;
        ball = this.add.image(hookX, hookY, 'furn_hangball_ball').setOrigin(0.5, 0).setScale(fs / OBJECT_DENSITY).setDepth(fd + 0.5);
      }
      let front: Phaser.GameObjects.Image | undefined;
      if (def.id === 'basket') front = this.add.image(p.x, p.y, 'furn_basket_front').setOrigin(0.5, 1).setScale(fs / OBJECT_DENSITY).setDepth(fd + 1.5); // over the cat (at fd + 1); the full basket stays behind it
      this.lounge.push({ key: def.id, slot, img, dark, ball, front, use: def.use, inside: def.inside });
    });
    // cats heading to / using a piece that is gone: back to the floor
    for (const r of this.roamers) {
      if (!r.spot || !FURNITURE_BY_ID[r.spot] || this.lounge.some(it => it.key === r.spot)) continue;
      if (r.mode === 'nap') this.endNap(r);
      r.spot = null; r.sprite.setAngle(0); r.mode = 'idle'; r.timer = 0.5;
    }
  }

  /** Rotate a cat around its body centre (origin moves from the feet to the middle of the body, position compensated). */
  private lieDown(sp: Phaser.GameObjects.Image, angle: number, duration: number, ease = 'Back.out'): void {
    const h = sp.displayHeight;
    if (sp.originY === 1) { sp.setOrigin(0.5, 0.67); sp.y -= h * 0.33; }
    this.tweens.add({ targets: sp, angle, duration, ease });
  }
  private getUp(sp: Phaser.GameObjects.Image, duration = 240): void {
    this.tweens.add({ targets: sp, angle: 0, duration, ease: 'Back.out', onComplete: () => { if (sp.active && sp.originY !== 1) { sp.y += sp.displayHeight * 0.33; sp.setOrigin(0.5, 1); } } });
  }

  // ---- roaming cats -------------------------------------------------------------------------

  /** The walkable rectangle (feet positions): below the top counter, right of the display counter & hero, left of the right counter. */
  private floorRect(): { x0: number; x1: number; y0: number; y1: number } {
    const s = this.roamerScale(), catW = 22 * s, catH = 16 * s;
    const top = this.counters[0], right = this.counters[1];
    const x0 = catW * 0.5 + 4;
    // Reserve the whole frame in either facing direction, plus two pixels for the chewing stretch.
    const x1 = Math.floor(right.x - (SPRITE_W / 2 + 2) * s);
    const y0 = top.y + top.h + this.counterFront + catH * 1.05;
    const y1 = this.display.y - 6;
    return { x0, x1, y0, y1 };
  }

  private randomFloorPoint(): Pt {
    const f = this.floorRect();
    const s = this.roamerScale();
    let best = { x: (f.x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2 };
    let clearance = -1;
    for (let i = 0; i < 12; i++) {
      const x = Phaser.Math.Between(f.x0, f.x1), y = Phaser.Math.Between(f.y0, f.y1);
      if (x < this.cam.x + this.cam.w + 11 * s && y > this.cam.y - 4) continue; // keep the cam corner clear
      if (x > this.display.x - 11 * s && x < this.display.x + this.display.w + 11 * s && y > this.display.y - 4) continue; // and the counter
      // Leave room to tap each cat, even when the whole staff comes back at once.
      let room = 1;
      for (const r of this.roamers) {
        room = Math.min(room, Math.max(Math.abs(x - r.sprite.x) / (22 * s), Math.abs(y - r.sprite.y) / (16 * s)));
      }
      if (room >= 1) return { x, y };
      if (room > clearance) { best = { x, y }; clearance = room; }
    }
    return best;
  }

  private stationSpot(): Pt {
    // with a packaging upgrade, the display counter is a work spot too: someone wraps boxes there
    if (equipmentTier(this.ctrl.state, 'box') > 0 && Math.random() < 0.3) return this.wrapSpot();
    const i = Phaser.Math.Between(0, 2);
    const s = this.roamerScale();
    const f = this.floorRect();
    if (i < 2) return { x: this.stations[i === 0 ? 0 : 2].x + (Math.random() < 0.5 ? -1 : 1) * 10 * s, y: f.y0 }; // by the mixer or the oven
    return { x: f.x1 - 2 * s, y: Phaser.Math.Between(f.y0, Math.max(f.y0, this.boxY - 20 * s)) };
  }

  /** Rainbow energy: a vertical pixel bar left of the owner, bottom aligned with the owner's feet; drains top-down. */
  /** Every running effect as a pixel bar, no words: the rainbow bar stands left of the owner; blessing (gold),
   *  time warp (sky) and catnip rush (green) lie above the owner's head and drain as they run out. */
  private drawEnergyBar(): void {
    const g = this.energyBar; g.clear();
    const u = this.heroScale; // one "pixel" of the owner
    const now = this.ctrl.now(), s = this.ctrl.state;
    const e = this.ctrl.rainbowEnergy;
    const icons: { key: string; x: number; y: number; scale: number }[] = [];
    if (e > 0) {
      const w = 3 * u, h = 14 * u, x = 4, bottom = this.heroY + 12 * u; // the owner's feet
      icons.push({ key: 'icon_rainbow', x: x + w / 2, y: bottom - h - 2 * u, scale: u * 0.45 });
      g.fillStyle(0x5a4038, 1).fillRect(x, bottom - h, w, h);              // outline
      g.fillStyle(0xfff7f0, 1).fillRect(x + u, bottom - h + u, w - 2 * u, h - 2 * u); // empty inside
      const bands = [0xff5f6d, 0xffb347, 0xfff36b, 0x7ee787, 0x6fb3ff, 0xc38cff];
      const inner = h - 2 * u, filled = Math.round((inner * e) / u) * u;  // snapped to pixels
      for (let i = 0; i < filled / u; i++) {
        const row = bottom - u - (i + 1) * u;
        g.fillStyle(bands[Math.floor((i / (inner / u)) * bands.length) % bands.length], 1).fillRect(x + u, row, w - 2 * u, u);
      }
    }
    const timed: { left: number; total: number; colour: number; icon: string }[] = [
      { left: s.blessedUntil - now, total: ABILITY.deity.durationMs, colour: 0xffd84d, icon: 'emote_sparkle' },
      { left: s.warpUntil - now, total: ABILITY.timecat.durationMs, colour: 0x6fb3ff, icon: 'emote_hourglass' },
      { left: s.boostUntil - now, total: RUSH.durationMs, colour: 0x7ee787, icon: 'emote_leaf' },
    ].filter((b) => b.left > 0);
    const bw = 16 * u, bh = 3 * u, x0 = this.cam.x + 4 + 4 * u; // room for the icon on the left
    let y = this.heroY - 10 * u; // just above the owner's ears, stacking upward
    for (const b of timed) {
      const top = y - bh;
      g.fillStyle(0x5a4038, 1).fillRect(x0, top, bw, bh);
      g.fillStyle(0xfff7f0, 1).fillRect(x0 + u, top + u, bw - 2 * u, bh - 2 * u);
      const inner = bw - 2 * u, filled = Math.round((inner * Math.min(1, b.left / b.total)) / u) * u;
      if (filled > 0) g.fillStyle(b.colour, 1).fillRect(x0 + u, top + u, filled, bh - 2 * u);
      icons.push({ key: b.icon, x: x0 - 2 * u, y: top + bh / 2, scale: u * 0.4 });
      y = top - u;
    }
    while (this.barIcons.length < icons.length) this.barIcons.push(this.add.image(0, 0, 'emote_sparkle').setDepth(9402));
    this.barIcons.forEach((im, i) => { const ic = icons[i]; im.setVisible(!!ic); if (ic) im.setTexture(ic.key).setPosition(ic.x, ic.y).setScale(ic.scale); });
  }

  /** Who is slacking right now: napping, cuddling, fighting or staring out of the window. Production follows. */
  private reportSlack(): void {
    const counts = { nap: 0, love: 0, fight: 0, window: 0, play: 0, eat: 0 };
    for (const r of this.roamers) {
      if (r.mode === 'nap') counts.nap++;
      else if (r.mode === 'rest' && (r.spot === 'window' || r.spot === 'fishbowl')) counts.window++;
      else if (r.mode === 'play') counts.play++;
      else if (r.mode === 'eat') counts.eat++;
    }
    if (this.social?.started) { if (this.social.kind === 'cuddle') counts.love = 2; else counts.fight = 2; }
    sfx.setNapping(counts.nap > 0);
    this.ctrl.setSlack(counts);
  }

  /** Go and play with a toy (scratching post, hanging ball) if one is free. */
  private sendToPlay(r: Roamer): boolean {
    const s = this.roamerScale();
    const toys = this.lounge.filter((it) => it.use === 'play' && !this.spotTaken(it.key, r));
    if (!toys.length) return false;
    const it = Phaser.Utils.Array.GetRandom(toys);
    const side = it.key === 'scratcher' ? (it.img.x < this.scale.width * 0.5 ? 1 : -1) : 0;
    const tx = it.key === 'hangball' && it.ball ? it.ball.x : it.img.x + side * 10 * s;
    this.setLoungeTarget(r, { x: tx, y: it.img.y + 2 }, 'play');
    r.spot = it.key;
    return true;
  }
  private startPlay(r: Roamer): void {
    const it = this.lounge.find((x) => x.key === r.spot);
    if (!it) { r.mode = 'idle'; r.timer = 0.5; r.spot = null; return; }
    r.timer = Phaser.Math.FloatBetween(6, 10); r.napAcc = 0.3;
    const sp = r.sprite, s = this.roamerScale();
    if (it.key === 'scratcher') {
      // Neko Atsume pose: up on the hind legs, body stretched tall, leaning into the post with both paws
      const d = it.img.x < sp.x ? -1 : 1;
      sp.setFlipX(d > 0); // face the post (sprites face left by default)
      this.tweens.add({ targets: sp, scaleY: s * 1.35, scaleX: s * 0.9, angle: d * 16, x: sp.x + d * 2 * s, duration: 260, ease: 'Quad.out' });
    } else if (it.key === 'hangball') {
      sp.setFlipX(false);
      this.lieDown(sp, 180, 320, 'Quad.out'); // flops onto its back, paws up, right under the ball
    } else sp.setFlipX(it.img.x > sp.x); // face the toy
    this.writeDiary('play', [r.gen], undefined, it.key);
  }
  /** Sneak off to the right-hand belt, where fresh macarons roll past at cat height. */
  private sendToEat(r: Roamer): void {
    const s = this.roamerScale(), catH = 16 * s, hb = this.beltH / 2;
    const y0 = this.backY + hb + catH * 2.3, y1 = this.stations[3].y - catH * 0.3; // a row below the corner, above the packaging machine: still macarons, not gifts
    if (y1 <= y0) return;
    this.setTarget(r, { x: this.floorRect().x1, y: Phaser.Math.FloatBetween(y0, y1) }, 'eat');
    r.spot = 'belt';
  }
  private startEat(r: Roamer): void {
    sfx.prepareSnack(r.gen);
    r.timer = Phaser.Math.FloatBetween(8, 14); r.napAcc = 0.6;
    r.sprite.setFlipX(true); // face the belt on its right
    this.writeDiary('eat', [r.gen]);
  }
  /** One bite: the nearest macaron on the belt vanishes, the cat chomps, crumbs drop to the floor and stay a while. */
  private eatOnce(r: Roamer, bite = 0): void {
    const sp = r.sprite, s = this.roamerScale();
    if (bite === 0) { // the first bite of the burst takes a macaron off the belt (if one is passing); the next two chew it
      const near = this.beltMacarons.filter((m) => m.seg === 2 && !m.wrapped && !m.flying && Math.abs(m.sprite.y - (sp.y - 6 * s)) < 12 * s);
      const m = near[0];
      r.eating = m?.color ?? null;
      if (m) {
        this.beltMacarons.splice(this.beltMacarons.indexOf(m), 1);
        const mouth = this.mouthAt(sp, s * 1.08, s * 0.88);
        this.tweens.add({ targets: m.sprite, ...mouth, scale: 0, duration: BITE_CLOSE_MS, ease: 'Quad.in', onComplete: () => m.sprite.destroy() });
      }
    }
    const flavour = r.eating;
    if (!flavour) return;
    sp.setTexture(`cat_${r.gen}_open`);
    sfx.catVoice('snack', r.gen, { bite });
    this.tweens.add({ targets: sp, scaleY: s * 0.88, scaleX: s * 1.08, duration: 95, yoyo: true, ease: 'Quad.out' });
    this.time.delayedCall(BITE_CLOSE_MS, () => {
      if (r.mode !== 'eat' || !sp.active) return;
      sp.setTexture(`cat_${r.gen}_chew`);
      this.scatterCrumbs(sp, flavour, bite);
    });
    if (bite === 2) this.time.delayedCall(245, () => {
      if (r.mode === 'eat' && sp.active) sp.setTexture(`cat_${r.gen}_open`);
    });
  }

  /** CAT_CHEW centres its mouth at (9.5, 15.5) in the bottom-anchored 24 px sprite. */
  private mouthAt(sp: Phaser.GameObjects.Image, sx = sp.scaleX, sy = sp.scaleY): Pt {
    return { x: sp.x + (sp.flipX ? 2.5 : -2.5) * sx, y: sp.y - 8.5 * sy };
  }

  private scatterCrumbs(sp: Phaser.GameObjects.Image, flavour: string, bite: number): void {
    const s = this.roamerScale(), mouth = this.mouthAt(sp);
    const count = [8, 10, 16][bite], force = [0.9, 1, 1.06][bite];
    const chips = ['shell', 'speck', 'cream', 'shell', 'speck', 'shard', 'shell', 'speck'];
    // Short cheek-level arcs and drops. The last bite gets its emphasis from more chips.
    const launch = [-22, -6, 10, 24];
    for (let i = 0; i < count; i++) {
      const lane = Math.floor(i / 2) % 4;
      const direction = i % 2 ? 1 : -1;
      const vx = direction * (22 - 3 * lane + Math.random() * 6) * s * force;
      const vy = (launch[lane] + Math.random() * 8 - 4) * s * force;
      const frame = chips[(i + bite) % chips.length];
      const chip = this.add.image(mouth.x + direction * s, mouth.y, `mac_shelf_${flavour}`, frame)
        .setScale(s).setDepth(sp.depth + 1).setAngle(90 * (i % 4));
      this.crumbs.push({
        sprite: chip, vx, vy, floor: sp.y + (1 + Math.random() * 3) * s, bounced: false,
        life: i % 5 === 0 ? 3 + Math.random() * 2 : 0.45 + Math.random() * 0.45,
      });
    }
    while (this.crumbs.length > 96) this.crumbs.shift()!.sprite.destroy();
  }

  private updateCrumbs(dt: number): void {
    const s = this.roamerScale(), gravity = 300 * s, wall = this.counters[1].x - 2 * s;
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const c = this.crumbs[i], sp = c.sprite;
      if (c.bounced && c.vy === 0) {
        c.life -= dt;
        if (c.life <= 0) { sp.destroy(); this.crumbs.splice(i, 1); }
        else if (c.life < 0.4) sp.setAlpha(c.life / 0.4);
        continue;
      }
      sp.x += c.vx * dt;
      if (sp.x > wall && c.vx > 0) { sp.x = wall; c.vx *= -0.33; }
      sp.y += (c.vy + gravity * dt / 2) * dt;
      c.vy += gravity * dt;
      if (sp.y < c.floor) continue;
      sp.y = c.floor;
      if (c.bounced) { c.vy = 0; continue; }
      c.bounced = true;
      c.vy *= -0.24;
      c.vx *= 0.2;
      sp.setDepth(2).setAngle(0); // underneath passing paws after the first impact
    }
  }

  private clearCrumbs(): void {
    for (const c of this.crumbs) c.sprite.destroy();
    this.crumbs.length = 0;
  }

  /** One scratch (post) or one swat (hanging ball). */
  private playOnce(r: Roamer): void {
    const it = this.lounge.find((x) => x.key === r.spot);
    const sp = r.sprite, s = this.roamerScale();
    if (!it || !sp.active) return;
    if (it.key === 'scratcher') {
      // a rake down the rope: the stretched cat drags a little, claw marks appear where the paws are
      const d = it.img.x < sp.x ? -1 : 1;
      this.tweens.add({ targets: sp, y: sp.y + 3 * s, scaleY: sp.scaleY * 0.94, duration: 90, yoyo: true, ease: 'Quad.out' });
      const mark = this.add.image(it.img.x + d * 1 * this.propScale, it.img.y - (16 + Math.random() * 6) * this.propScale, 'emote_scratch').setScale(this.propScale * 0.6).setFlipX(d < 0).setDepth(it.img.depth + 1).setAlpha(0.9);
      this.tweens.add({ targets: mark, alpha: 0, duration: 700, delay: 200, onComplete: () => mark.destroy() });
      sfx.boing(2.6);
    } else if (it.key === 'hangball' && it.ball) {
      // lying on its back, a paw bats the ball: the ball swings away and back
      this.tweens.add({ targets: sp, angle: 180 + (Math.random() < 0.5 ? -8 : 8), duration: 100, yoyo: true, ease: 'Quad.out' });
      const d = Math.random() < 0.5 ? -1 : 1;
      this.tweens.killTweensOf(it.ball);
      this.tweens.add({ targets: it.ball, angle: d * 32, duration: 220, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: it.ball, angle: 0, duration: 900, ease: 'Elastic.out', easeParams: [1.1, 0.5] }) });
      const spark = this.add.image(it.ball.x + d * 4 * this.propScale, it.ball.y + 10 * this.propScale, 'star').setScale(this.propScale * 0.5).setDepth(it.img.depth + 2);
      this.tweens.add({ targets: spark, y: spark.y - 12, alpha: 0, duration: 350, onComplete: () => spark.destroy() });
      sfx.boing(3.0);
    }
  }

  /** The two little seats behind the display counter (left and right of the middle). */
  private counterSeat(i: number): Pt { return { x: this.display.x + this.display.w * (i === 0 ? 0.3 : 0.7), y: this.display.y - 4 }; }

  /** Behind the display counter, where a cat stands to wrap boxes. */
  private wrapSpot(): Pt { return { x: this.display.x + this.display.w * (0.45 + Math.random() * 0.4), y: this.display.y - 5 }; }
  private atWrapSpot(r: Roamer): boolean { return Math.abs(r.sprite.y - (this.display.y - 5)) < 3 && r.sprite.x > this.display.x + this.display.w * 0.3 && r.sprite.x < this.display.x + this.display.w * 1.05; }

  /** A cat ties a box: a little gift pops up over its paws and hops onto the counter. */
  private wrapOnce(r: Roamer, onDelivered?: () => void): void {
    if (this.shelfTier < 1 || !r.sprite.active || (this.rewrapping && !onDelivered)) return;
    const slots = this.shelfSlots().filter(slot => slot.key.startsWith('gift_'));
    const to = onDelivered ? slots[slots.length - 1] : Phaser.Utils.Array.GetRandom(slots);
    if (!to) { onDelivered?.(); return; }
    const s = this.roamerScale();
    const g = this.add.image(r.sprite.x, r.sprite.y - 12 * s, to.key).setScale(0.1).setDepth(this.shelfLayer.depth + 1);
    this.tweens.add({ targets: g, scale: to.scale, y: g.y - 6 * s, duration: 260, ease: 'Back.out', onComplete: () => {
      this.tweens.add({ targets: g, x: to.x, y: to.y, duration: 320, ease: 'Quad.in', onComplete: () => {
        onDelivered?.();
        this.tweens.add({ targets: g, alpha: 0, duration: 250, delay: 400, onComplete: () => g.destroy() });
      } });
    } });
    r.sprite.setTexture(`cat_${r.gen}_happy`);
    this.time.delayedCall(700, () => { if (r.sprite.active && r.mode === 'work') r.sprite.setTexture(`cat_${r.gen}_open`); });
  }

  /** Bring only the newly unlocked package to the right of the existing stock. */
  private rewrapDisplay(): void {
    const target = this.wrapSpot();
    const distance = (c: Roamer) => Math.hypot(c.sprite.x - target.x, c.sprite.y - target.y);
    const staff = this.freeRoamers().filter(c => c.mode !== 'walk' || c.next !== 'social');
    // A sleeping helper can get up for a delivery without triggering a player pat or reward.
    const r = staff.sort((a, b) => distance(a) - distance(b))[0] ?? this.roamers.find(c => c.mode === 'nap');
    const tier = this.shelfTier = equipmentTier(this.ctrl.state, 'box');
    this.rewrapping = !!r;
    this.lastShelfCount = -1;
    this.refreshShelf();
    if (!r) return;
    const finish = () => {
      if (!this.rewrapping || this.shelfTier !== tier) return;
      this.rewrapping = false;
      this.lastShelfCount = -1;
      this.refreshShelf();
    };
    if (r.mode === 'nap') this.endNap(r);
    this.leaveLounge(r, target, 'work');
    r.timer = 12; r.napAcc = 0;
    const timeout = this.time.delayedCall(15000, finish); // Only guard an interrupted walk.
    r.onArrive = () => {
      if (!this.rewrapping || this.shelfTier !== tier) return;
      timeout.remove();
      r.sprite.setFlipX(false);
      this.wrapOnce(r, finish);
      sfx.buy();
    };
  }

  /** Walk to a lounge spot (above the counter) via the gap on the left so cats never cross the counter. */
  private setLoungeTarget(r: Roamer, p: Pt, next: Mode): void {
    const top = this.counters[0];
    if (p.y > top.y + top.h) { this.setTarget(r, p, next); return; } // not actually above the counter
    const gapX = Math.max(14 * this.roamerScale(), top.x - 12 * this.roamerScale());
    const below = top.y + top.h + this.counterFront + 14 * this.roamerScale();
    if (r.sprite.y <= top.y) { this.setTarget(r, p, next); return; }
    this.setTarget(r, { x: gapX, y: Math.max(r.sprite.y, below) }, next);
    r.route = [{ x: gapX, y: p.y }, p];
  }

  /** Leave the lounge: back through the gap before heading onto the floor. */
  private leaveLounge(r: Roamer, p: Pt, next: Mode): void {
    const top = this.counters[0];
    if (r.sprite.y >= top.y) { this.setTarget(r, p, next); return; }
    const gapX = Math.max(14 * this.roamerScale(), top.x - 12 * this.roamerScale());
    const below = top.y + top.h + this.counterFront + 14 * this.roamerScale();
    this.setTarget(r, { x: gapX, y: r.sprite.y }, next);
    r.route = [{ x: gapX, y: below }, p];
  }

  private setTarget(r: Roamer, p: Pt, next: Mode): void {
    r.route = [];
    r.onArrive = undefined;
    if (next !== 'nap' && next !== 'rest' && next !== 'climb' && next !== 'play') r.spot = null;
    const right = this.counters[1];
    r.tx = p.y >= right.y && p.y < right.y + right.h ? Math.min(p.x, this.floorRect().x1) : p.x;
    r.ty = p.y; r.mode = 'walk'; r.next = next;
    r.timer = next === 'work' ? Phaser.Math.FloatBetween(3, 7) : Phaser.Math.FloatBetween(1, 4);
    r.sprite.setFlipX(r.tx > r.sprite.x); // sprites face left by default: flip when heading right
  }

  private rebuildRoamers(): void {
    this.pendingRoamerRebuild = false;
    const want: { gen: string; slot: number }[] = [];
    const counts = CATS.map((c) => this.ctrl.state.gens[c.id] ?? 0);
    const maxShown = this.narrow() ? 10 : 18;
    for (let round = 0; want.length < maxShown; round++) {
      let added = false;
      CATS.forEach((c, i) => { if (counts[i] > round && want.length < maxShown) { want.push({ gen: c.id, slot: round }); added = true; } });
      if (!added) break;
    }
    this.roamers = this.roamers.filter((r) => {
      const keep = want.some((x) => x.gen === r.gen && x.slot === r.slot);
      if (!keep) { r.sprite.destroy(); r.heart?.destroy(); }
      return keep;
    });
    const s = this.roamerScale();
    for (const wc of want) {
      if (this.roamers.some((r) => r.gen === wc.gen && r.slot === wc.slot)) continue;
      const p = this.randomFloorPoint();
      const sprite = this.add.image(p.x, p.y, `cat_${wc.gen}_open`).setOrigin(0.5, 1).setScale(s).setAlpha(0).setDepth(p.y)
        .setInteractive({ useHandCursor: true });
      const r: Roamer = { sprite, gen: wc.gen, slot: wc.slot, phase: Math.random() * Math.PI * 2, mode: 'idle', next: 'idle', tx: p.x, ty: p.y, timer: Phaser.Math.FloatBetween(0.2, 2), speed: (18 + Math.random() * 14) * s / 2, petReadyAt: 0, heart: null, flat: false, napAcc: 0, route: [], spot: null, alertUntil: 0 };
      sprite.setData('roamer', r);
      // the topmost cat gets the tap; when cats overlap under the finger a slacking one wins over whoever is walking across it
      // (per-sprite, not the scene-level pointerdown: that one is skipped whenever a HUD element sits over the canvas)
      sprite.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
        const under = (this.input.hitTestPointer(ptr) as Phaser.GameObjects.GameObject[]).map((o) => o.getData('roamer') as Roamer | undefined).filter((x): x is Roamer => !!x);
        this.petCat(under.find((x) => this.isSlacking(x)) ?? r);
      });
      this.roamers.push(r);
      this.tweens.add({ targets: sprite, alpha: 1, duration: 300 });
    }
    if (this.returning) { this.returning = false; this.resumeShop(); }
  }

  /** Settle a few helpers into real beds. Keep at least one free cat on duty. */
  private resumeShop(): void {
    const free = Phaser.Utils.Array.Shuffle(this.freeRoamers().filter(r =>
      !r.spot && (r.mode !== 'walk' || r.next === 'idle' || r.next === 'work')));
    const baker = free.pop();
    if (!baker) return;
    this.leaveLounge(baker, this.stationSpot(), 'work');
    const sleeping = this.roamers.filter(r => r.mode === 'nap' || (r.mode === 'walk' && r.next === 'nap')).length;
    const limit = Math.min(3, Math.ceil(this.roamers.length / 6));
    const beds = this.napSpots().filter(bed => !this.spotTaken(bed.key));
    const count = Math.min(free.length, beds.length, limit - sleeping);
    for (let i = 0; i < count; i++) {
      const r = free.pop()!, bed = beds[i];
      r.sprite.setPosition(bed.x, bed.y);
      r.spot = bed.key;
      // Stagger waking without triggering a furniture reward for loading a save.
      this.beginNap(r, 18 + i * 12 + Math.random() * 8);
    }
    if (free.length >= 3) this.sendToPlay(free[0]);
  }

  private beginNap(r: Roamer, seconds: number): void {
    const sp = r.sprite;
    r.mode = 'nap'; r.next = 'idle'; r.route = []; r.timer = seconds; r.napAcc = Math.random();
    this.tweens.killTweensOf(sp);
    sp.setTexture('cat_' + r.gen + '_sleep').setAngle(0).setAlpha(1);
    if (r.spot === 'oven') sp.setTint(0xffd9bf);
    else if (r.spot) sp.setFlipX(true);
  }

  private endNap(r: Roamer): void {
    this.tweens.killTweensOf(r.sprite);
    r.mode = 'idle'; r.timer = 1; r.spot = null;
    r.sprite.clearTint().setAngle(0).setScale(this.roamerScale()).setTexture('cat_' + r.gen + '_open');
  }

  // The two counter seats reuse the resting pose, but the cats are on duty.
  private counterSeatIndex(r: Roamer): number {
    if (r.mode !== 'rest') return -1;
    return r.spot === 'counter1' ? 0 : r.spot === 'counter2' ? 1 : -1;
  }

  private onCounterDuty(r: Roamer): boolean {
    return this.counterSeatIndex(r) >= 0 ||
      (r.mode === 'work' && this.atWrapSpot(r)) ||
      (r.mode === 'social' && this.chat?.cat === r && this.chat.started);
  }

  private cheerCounterCat(r: Roamer): void {
    const sp = r.sprite, s = this.roamerScale();
    if (this.cheering.has(sp)) return;
    this.cheering.add(sp);
    sp.setTexture(`cat_${r.gen}_happy`);
    const note = this.add.image(sp.x - 8 * s, sp.y - 16 * s, 'emote_note').setScale(s).setDepth(8000);
    this.tweens.add({ targets: note, x: note.x - 4 * s, y: note.y - 9 * s, alpha: 0,
      delay: 180, duration: 750, ease: 'Quad.out', onComplete: () => note.destroy() });
    // No mode change or position tween while wrapping a box or serving a customer.
    if (r.mode === 'rest') {
      r.timer = Math.max(r.timer, 0.8);
      this.tweens.add({ targets: sp, y: sp.y - 3 * s, duration: 130, yoyo: true, ease: 'Quad.out' });
    }
    this.time.delayedCall(750, () => {
      this.cheering.delete(sp);
      if (sp.active && this.chat?.cat !== r && sp.texture.key === `cat_${r.gen}_happy`) {
        sp.setTexture(`cat_${r.gen}_open`);
      }
    });
    sfx.catVoice('counter', r.gen);
  }
  private cheering = new WeakSet<Roamer['sprite']>();

  private isSlacking(r: Roamer): boolean {
    if (this.onCounterDuty(r)) return false;
    return r.mode === 'nap' || r.mode === 'rest' || r.mode === 'play' || r.mode === 'eat' ||
      (r.mode === 'social' && !!this.social?.started && (r === this.social.a || r === this.social.b));
  }

  private caughtReaction(r: Roamer, reaction: 'sad' | 'innocent' | 'laugh'): void {
    const sp = r.sprite, s = this.roamerScale(), key = `cat_${r.gen}_`;
    const mark = { sad: 'exclaim', innocent: 'question', laugh: 'note' }[reaction];
    const icon = this.add.image(sp.x + 7 * s, sp.y - 18 * s, 'emote_' + mark).setScale(s * 0.9).setDepth(8000);
    this.tweens.add({ targets: icon, y: icon.y - 16, alpha: 0, duration: 700, delay: 200, onComplete: () => icon.destroy() });
    // A second tap can start a pat immediately. Never overwrite its expression.
    const change = (ms: number, from: string, to: string) => this.time.delayedCall(ms, () => {
      if (sp.active && (r.mode === 'idle' || to === 'open') && sp.texture.key === key + from) sp.setTexture(key + to);
    });
    if (reaction === 'innocent') {
      sp.setTexture(key + 'open');
      for (const t of [230, 570]) {
        change(t, 'open', 'blink');
        change(t + 110, 'blink', 'open');
      }
    } else {
      sp.setTexture(key + reaction);
      change(reaction === 'laugh' ? 1050 : 1400, reaction, 'open');
      if (sp.originY === 1) this.tweens.add({
        targets: sp, y: sp.y - (reaction === 'laugh' ? 2 : 6) * s, repeat: reaction === 'laugh' ? 1 : 0,
        duration: 110, yoyo: true, ease: 'Quad.out',
      });
    }
    sfx.catVoice(reaction, r.gen);
  }

  private petCat(r: Roamer): void {
    if (r.mode === 'react' || r.mode === 'lie' || r.mode === 'climb') return;
    // a moment worth posting: tap a cat mid-interaction while an Influencer is on staff
    const moment: DiaryKind | null = r.mode === 'social' && this.social && (r === this.social.a || r === this.social.b) ? this.social.kind : (this.chat && this.chat.cat === r && this.chat.started) ? 'chat' : r.mode === 'nap' ? 'nap' : r.mode === 'rest' ? 'rest' : r.mode === 'play' ? 'play' : r.mode === 'eat' ? 'eat' : null;
    const onDuty = this.onCounterDuty(r);
    if (onDuty) this.cheerCounterCat(r);
    const slacking = this.isSlacking(r);
    if (moment && hasInfluencer(this.ctrl.state) && Math.random() < 0.5) {
      const cats = moment === 'chat' && this.chat ? [r.gen, this.chat.customer.species] : moment === 'cuddle' || moment === 'fight' ? [this.social!.a.gen, this.social!.b.gen] : [r.gen];
      const spot = (moment === 'nap' || moment === 'rest' || moment === 'play') && r.spot ? (r.spot.startsWith('counter') ? 'counter' : r.spot) : null;
      const pool = spot ? (lang() === 'zh' ? SPOT_TEXT_ZH : SPOT_TEXT)[spot] : null;
      const text = pick(pool ?? (lang() === 'zh' ? DIARY_ZH : DIARY_TEXT)[moment]).replace(/\{a\}/g, this.catName(cats[0])).replace(/\{b\}/g, this.catName(cats[1] ?? cats[0]));
      this.ctrl.snapshot(moment, cats, text, spot ? (spot as DiaryBg) : this.pickBg(moment));
      this.banner('camera', tr('bannerSnap'), '#7A5AA8');
      this.cameras.main.flash(120, 255, 255, 255);
      if (!slacking) return; // a chat with a customer goes on; a slacker is still snapped out of it below
    }

    if (onDuty) return;
    if (r.mode === 'nap') this.endNap(r);
    if (r.mode === 'social' && this.social && (this.social.a === r || this.social.b === r)) {
      for (const cat of [this.social.a, this.social.b]) {
        cat.mode = cat.next = 'idle';
        cat.timer = 1;
        cat.sprite.setTexture(`cat_${cat.gen}_open`);
      }
      this.social = null;
    }
    if (r.sprite.texture.key.endsWith('_back')) r.sprite.setTexture(`cat_${r.gen}_open`);
    if (r.mode === 'eat') { r.mode = 'idle'; r.spot = null; r.timer = 0.5; this.tweens.killTweensOf(r.sprite); r.sprite.setScale(this.roamerScale()).setTexture(`cat_${r.gen}_open`); }
    if (r.mode === 'rest' || r.mode === 'play') { r.mode = 'idle'; r.spot = null; this.tweens.killTweensOf(r.sprite); if (r.sprite.originY !== 1) this.getUp(r.sprite, 200); else r.sprite.setAngle(0).setScale(this.roamerScale()); }
    if (slacking) { // The next tap is still a normal pat.
      r.timer = Phaser.Math.FloatBetween(1.5, 3); r.alertUntil = this.time.now + 60_000; // snapped out of it: stays on task for a minute
      r.sprite.setAlpha(1);
      this.caughtReaction(r, pick(['sad', 'innocent', 'laugh']));
      this.ctrl.wake(r.gen, moment ?? r.mode, r.slot);
      return;
    }
    const reaction: PetReaction = JOURNAL_BY_ID[r.gen]?.pet ?? 'happy';
    const sp = r.sprite;
    const s = this.roamerScale();
    this.tweens.killTweensOf(sp);
    sp.setScale(s).setAlpha(1);
    const emote = (key: string, n: number, spread: number) => {
      for (let i = 0; i < n; i++) {
        const e = this.add.image(sp.x + (Math.random() - 0.5) * spread, sp.y - 16 * s, `emote_${key}`).setScale(s).setDepth(8000).setAlpha(0.95);
        this.tweens.add({ targets: e, y: e.y - 40 - Math.random() * 30, alpha: 0, duration: 900 + Math.random() * 300, delay: i * 120, ease: 'Quad.out', onComplete: () => e.destroy() });
      }
    };
    const fired = this.triggerAbility(r);
    // small bonus, once per cat per cooldown
    if (!fired && this.time.now >= r.petReadyAt) {
      r.petReadyAt = this.time.now + PET.cooldownMs;
      const value = this.ctrl.petBonus(r.gen, r.slot, reaction);
      const t = this.add.text(sp.x, sp.y - 18 * s, '+' + fmt(value), { fontFamily: FONT, fontSize: '20px', fontStyle: '900', color: '#5A4038', stroke: '#FFFFFF', strokeThickness: 4 }).setOrigin(0.5).setDepth(8001);
      this.tweens.add({ targets: t, y: t.y - 70, alpha: 0, duration: 900, ease: 'Quad.out', onComplete: () => t.destroy() });
    } else {
      this.ctrl.recordPet(r.gen, r.slot, reaction, 0);
    }
    // every reaction is a happy one: > < face, a meow, hearts — they just show it differently
    sp.setTexture(`cat_${r.gen}_happy`);
    sfx.catVoice('pet', r.gen, { ability: fired });
    const faceBack = (ms: number) => this.time.delayedCall(ms, () => { if (sp.active && sp.texture.key.endsWith('_happy')) sp.setTexture(`cat_${r.gen}_open`); });
    if (reaction === 'happy' || reaction === 'sparkle') {
      // hops in place
      r.mode = 'react'; r.timer = 1.2;
      emote(reaction === 'sparkle' ? 'sparkle' : 'heart', 3, 30);
      faceBack(1200);
      this.tweens.add({ targets: sp, y: sp.y - 14 * (s / 3), duration: 140, yoyo: true, repeat: 2, ease: 'Quad.out', onComplete: () => { if (r.mode === 'react') r.mode = 'idle'; } });
    } else if (reaction === 'flat') {
      // squashes to ~70% and boings back up three times, in place
      r.mode = 'react'; r.timer = 1.3;
      emote('heart', 2, 14);
      faceBack(1300);
      const bounce = (n: number) => {
        if (!sp.active || n === 0) { if (sp.active) sp.setScale(s, s); return; }
        this.tweens.add({ targets: sp, scaleY: s * 0.72, scaleX: s * 1.14, duration: 110, ease: 'Quad.out', yoyo: true, onComplete: () => bounce(n - 1) });
      };
      bounce(3);
    } else if (reaction === 'wiggle') {
      // squeezes eyes shut and wiggles
      r.mode = 'react'; r.timer = 1.4;
      emote('heart', 2, 16);
      faceBack(1400);
      this.tweens.add({ targets: sp, angle: 6, duration: 90, yoyo: true, repeat: 7, onComplete: () => { sp.setAngle(0); if (r.mode === 'react') r.mode = 'idle'; } });
    } else {
      // flops over, dozes off (zzz), wiggles, gets up
      r.mode = 'lie'; r.timer = 2.0;
      emote('zzz', 2, 12);
      emote('heart', 1, 0);
      faceBack(1700);
      this.lieDown(sp, sp.flipX ? -90 : 90, 360, 'Sine.in'); // keels over
    }
  }

  private updateRoamers(dt: number, time: number): void {
    const s = this.roamerScale();
    for (const r of this.roamers) {
      const sp = r.sprite;
      if (r.mode === 'walk') {
        const dx = r.tx - sp.x, dy = r.ty - sp.y;
        const d = Math.hypot(dx, dy);
        const step = r.speed * dt * (warpMultiplier(this.ctrl.state, this.ctrl.now()) > 1 ? 2 : 1);
        if (d <= step) {
          sp.setPosition(r.tx, r.ty);
          if (r.route.length) { const n = r.route.shift()!; r.tx = n.x; r.ty = n.y; sp.setFlipX(n.x > sp.x); continue; }
          r.mode = r.next;
          if (r.onArrive) { const f = r.onArrive; r.onArrive = undefined; f(); }
          if (r.mode === 'nap') {
            this.beginNap(r, Phaser.Math.FloatBetween(16, 30));
            this.onEnterFurniture(r);
            this.writeDiary('nap', [r.gen], undefined, r.spot ?? 'oven');
          }
          if (r.next === 'rest') { r.timer = Phaser.Math.FloatBetween(12, 20); r.napAcc = 1.5; sp.setFlipX(false); if (r.spot === 'window' || r.spot === 'fishbowl') sp.setTexture(`cat_${r.gen}_back`); this.writeDiary('rest', [r.gen], undefined, r.spot?.startsWith('counter') ? 'counter' : r.spot ?? 'counter'); }
          if (r.next === 'climb') this.climbTree(r, true);
          if (r.next === 'play') this.startPlay(r);
          if (r.next === 'eat') this.startEat(r);
          if (r.flat) { r.flat = false; sfx.boing(1.7); this.tweens.add({ targets: sp, scaleX: s, scaleY: s, duration: 420, ease: 'Elastic.out', easeParams: [1.2, 0.4] }); }
        } else {
          sp.setPosition(sp.x + (dx / d) * step, sp.y + (dy / d) * step);
          if (warpMultiplier(this.ctrl.state, this.ctrl.now()) > 1 && Math.floor(time / 160) !== Math.floor((time - dt * 1000) / 160)) { // ))) behind a hurrying cat
            const back = sp.flipX ? -1 : 1; // behind the cat: left when it faces right
            const e = this.add.image(sp.x + back * 12 * s, sp.y - 7 * s, 'emote_speed').setScale(s * 0.7).setFlipX(sp.flipX).setAlpha(0.8).setDepth(sp.depth - 1); // head, tail, ))) — the arcs bulge away from the cat
            this.tweens.add({ targets: e, x: e.x + back * 8, alpha: 0, duration: 260, onComplete: () => e.destroy() });
          }
          if (r.next === 'social') { r.napAcc += dt; if (r.napAcc > 0.7) { r.napAcc = 0; const e = this.add.image(sp.x + 6 * s, sp.y - 18 * s, 'emote_note').setScale(s * 0.8).setDepth(8000); this.tweens.add({ targets: e, y: e.y - 22, alpha: 0, duration: 700, onComplete: () => e.destroy() }); } }
          if (r.flat) { const j = Math.sin(time / 55 + r.phase); sp.setScale(s * (1.18 - j * 0.1), s * (0.68 + j * 0.1)); } // jelly wobble: width and height out of phase
          else sp.setScale(s, s * (1 + Math.abs(Math.sin(time / 90 + r.phase)) * 0.06));
        }
      } else if (r.mode === 'lie') {
        r.timer -= dt;
        if (r.timer <= 0) { r.mode = 'idle'; r.timer = 0.5; this.getUp(sp, 240); }
      } else if (r.mode === 'react') {
        r.timer -= dt;
        if (r.timer <= 0 && !r.flat) r.mode = 'idle';
      } else if (r.mode === 'social') {
        sp.setScale(s, s * (1 + Math.sin(time / 200 + r.phase) * 0.04));
      } else if (r.mode === 'nap') {
        r.timer -= dt; r.napAcc += dt;
        sp.setScale(s, s * (0.9 + Math.sin(time / 560 + r.phase) * 0.025));
        if (r.spot === 'oven' && Math.random() < dt * 1.5) { // toasty by the oven: little wisps of warm air rise off the sleeper
          const w = this.add.image(sp.x + (Math.random() - 0.5) * 14 * s, sp.y - 2 * s, 'steam').setScale(s * 0.6).setAlpha(0.6).setDepth(sp.depth + 1);
          this.tweens.add({ targets: w, y: w.y - 16 * s, x: w.x + (Math.random() - 0.5) * 6 * s, alpha: 0, scale: s * 0.5, duration: 1300, ease: 'Quad.out', onComplete: () => w.destroy() });
        }
        if (r.napAcc > 1.6) { r.napAcc = 0; const e = this.add.image(sp.x + 6 * s, sp.y - 10 * s, 'emote_zzz').setScale(s * 0.8).setDepth(8000); this.tweens.add({ targets: e, y: e.y - 24, alpha: 0, duration: 1200, onComplete: () => e.destroy() }); }
        if (r.timer <= 0) this.endNap(r);
      } else if (r.mode === 'play') {
        r.timer -= dt; r.napAcc += dt;
        if (r.napAcc > (r.spot === 'hangball' ? 0.7 : 0.45)) { r.napAcc = 0; this.playOnce(r); }
        if (r.timer <= 0) { r.mode = 'idle'; r.timer = 0.5; r.spot = null; this.tweens.killTweensOf(sp); if (r.spot === null && sp.originY !== 1) this.getUp(sp, 240); else this.tweens.add({ targets: sp, scaleX: s, scaleY: s, angle: 0, duration: 200, ease: 'Quad.out' }); }
      } else if (r.mode === 'eat') {
        r.timer -= dt; r.napAcc += dt;
        if (r.napAcc > 1 && r.timer > 0.72) {
          r.napAcc = 0;
          this.eatOnce(r);
          if (r.eating) BITE_OPEN_MS.slice(1).forEach((delay, i) => this.time.delayedCall(delay, () => {
            if (r.mode === 'eat' && sp.active) this.eatOnce(r, i + 1);
          }));
        }
        if (r.timer <= 0) { r.mode = 'idle'; r.timer = 0.5; r.spot = null; sp.setTexture(`cat_${r.gen}_open`); }
      } else if (r.mode === 'climb') {
        // driven by tweens (see climbTree)
      } else if (r.mode === 'rest') {
        r.timer -= dt;
        sp.setScale(s, s * (1 + Math.sin(time / 500 + r.phase) * 0.025));
        if (r.spot === 'window' || r.spot === 'fishbowl') { r.napAcc += dt; if (r.napAcc > 2.4) { r.napAcc = 0; const e = this.add.image(sp.x + 7 * s, sp.y - 18 * s, 'emote_dream').setScale(s * 0.8).setDepth(8000); this.tweens.add({ targets: e, y: e.y - 18, alpha: 0, duration: 1400, onComplete: () => e.destroy() }); } }
        if (r.spot === 'cattree') { // happy on top of the tree: a note now and then, with a little head-bob
          r.napAcc += dt;
          if (r.napAcc > 1.6) { r.napAcc = 0; const e = this.add.image(sp.x + (Math.random() < 0.5 ? -7 : 7) * s, sp.y - 17 * s, 'emote_note').setScale(s * 0.8).setDepth(sp.depth + 1); this.tweens.add({ targets: e, y: e.y - 20, x: e.x + (Math.random() - 0.5) * 10, alpha: 0, duration: 1100, ease: 'Quad.out', onComplete: () => e.destroy() }); this.tweens.add({ targets: sp, y: sp.y - 2 * s, duration: 120, yoyo: true, ease: 'Quad.out' }); }
        }
        if (r.timer <= 0) { if (sp.texture.key.endsWith('_back')) sp.setTexture(`cat_${r.gen}_open`); if (r.spot === 'cattree' && this.lounge.some((it) => it.key === 'cattree')) this.climbTree(r, false); else { r.mode = 'idle'; r.timer = 0.5; r.spot = null; } }
      } else {
        r.timer -= dt;
        sp.setScale(s, s * (1 + Math.sin(time / (r.mode === 'work' ? 160 : 400) + r.phase) * 0.03));
        if (r.mode === 'work' && this.atWrapSpot(r)) { r.napAcc += dt; if (r.napAcc > 2.2) { r.napAcc = 0; this.wrapOnce(r); } }
        if (r.timer <= 0) {
          const roll = Math.random();
          const inLoungeNow = r.sprite.y < this.counters[0].y || time < r.alertUntil; // a freshly woken cat does not slack off again straight away
          if (roll < 0.28) this.leaveLounge(r, this.stationSpot(), 'work');
          else if (roll < 0.40 && !inLoungeNow) this.sendToNap(r);
          else if (roll < 0.50 && !inLoungeNow) this.sendToRest(r);
          else if (roll < 0.58 && !inLoungeNow) {
            // Keep a successful toy choice even with food on the belt.
            if (!this.sendToPlay(r)) this.leaveLounge(r, this.randomFloorPoint(), 'idle');
          } else if (roll < 0.66 && !inLoungeNow && this.beltMacarons.some((m) => m.seg === 2 && !m.wrapped && !m.flying)) this.sendToEat(r); // something tasty is going past on the right-hand belt
          else if (roll >= 0.58) this.leaveLounge(r, this.randomFloorPoint(), 'idle');
        }
      }
      const spotItem = (r.mode === 'nap' || r.mode === 'rest' || r.mode === 'climb' || r.mode === 'play') && r.spot ? this.lounge.find((it) => it.key === r.spot) : undefined;
      // The seat stays behind its occupant throughout a hop, even at the apex.
      const seat = this.counterSeatIndex(r);
      const feetY = seat >= 0 ? this.counterSeat(seat).y : sp.originY === 1 ? sp.y : sp.y + sp.displayHeight * 0.33;
      sp.setDepth(r.mode === 'eat' ? this.belts[1].depth + 2.5 : spotItem ? (spotItem.inside ? spotItem.img.depth - 1 : spotItem.img.depth + 1) : feetY); // a cat eating off the belt stands in front of it
      // loved cats carry a little heart while their boost lasts
      const loved = isLovedCat(this.ctrl.state, r.gen, r.slot, this.ctrl.now());
      if (loved && !r.heart) r.heart = this.add.image(sp.x, sp.y, 'emote_heart').setScale(s * 0.9).setDepth(sp.y + 1);
      if (!loved && r.heart) { r.heart.destroy(); r.heart = null; }
      if (r.heart) r.heart.setPosition(sp.x + 7 * s, sp.y - 17 * s + Math.sin(time / 250 + r.phase) * 2).setDepth(sp.y + 1).setAlpha(0.9);
      if (r.mode !== 'react' && r.mode !== 'nap' && r.mode !== 'rest' && r.mode !== 'eat' && sp.texture.key.endsWith('_open') && Math.random() < 0.0015) {
        sp.setTexture('cat_' + r.gen + '_blink');
        this.time.delayedCall(120, () => { if (sp.active && sp.texture.key.endsWith('_blink')) sp.setTexture('cat_' + r.gen + '_open'); });
      }
    }
  }

  // ---- machine animations ---------------------------------------------------------------------

  /** A batch reached station i (0 mixer, 1 piping, 2 oven, 3 packing): play that machine's little action. */
  private animateStation(i: number): void {
    const p = this.props[i];
    if (!p || this.tweens.isTweening(p)) return;
    const sx = p.scaleX, sy = p.scaleY;
    if (i === 0) { // mixer: the whisk spins up for a moment; the sifter sheds a little flour
      this.whiskBoostUntil = this.time.now + 1200;
      if (equipmentTier(this.ctrl.state, 'mixer') === 1) for (let k = 0; k < 5; k++) { const scale = p.scaleX * OBJECT_DENSITY; const n = this.add.rectangle(p.x + (Math.random() - 0.5) * 10 * scale, p.y - 18 * scale, scale, scale, 0xf2e2c6).setDepth(p.depth + 1); this.tweens.add({ targets: n, y: n.y + 7 * scale, alpha: 0, duration: 500 + Math.random() * 300, delay: k * 90, ease: 'Quad.in', onComplete: () => n.destroy() }); }
    } else if (i === 1) { // tray station: the tray dips as a ball lands on it
      this.tweens.add({ targets: p, scaleY: sy * 0.94, scaleX: sx * 1.03, duration: 110, yoyo: true, ease: 'Quad.out', onComplete: () => p.setScale(sx, sy) });
    } else if (i === 2) { // oven: a bright flare as the batch goes in, plus a bigger puff of smoke
      this.glow.setAlpha(0.55);
      this.smoke(1.3);
    } else { // gift machine: a squeeze as a tray goes through
      this.tweens.add({ targets: p, scaleY: sy * 0.9, scaleX: sx * 1.04, duration: 80, yoyo: true, onComplete: () => p.setScale(sx, sy) });
    }
  }

  private smoke(size: number): void {
    const oven = this.props[2];
    const puff = this.add.image(oven.x + (Math.random() - 0.5) * oven.displayWidth * 0.4, this.machineTop(2) + 2, 'steam')
      .setScale(this.propScale * 0.8 * size).setAlpha(0.7).setDepth(oven.depth + 2); // steam off the hot oven
    this.tweens.add({ targets: puff, y: puff.y - 30 * size, x: puff.x + (Math.random() - 0.5) * 12, alpha: 0, scale: this.propScale * 0.7 * size, duration: 1100, ease: 'Quad.out', onComplete: () => puff.destroy() });
  }

  // ---- belt ---------------------------------------------------------------------------------

  private spawnBeltMacaron(fromHero = false): void {
    if (this.beltMacarons.length >= MAX_BELT_MACARONS) return;
    const color = Phaser.Utils.Array.GetRandom(this.macaronKeys).slice(4);
    const scale = this.pastryScale;
    const start = this.path[0];
    const m = this.add.image(start.x, start.y, `ball_${color}`).setScale(scale * 0.2).setAlpha(0).setDepth(this.belts[0].depth + 1);
    const item: BeltMacaron = { sprite: m, seg: 0, t: 0, color, flying: true };
    this.beltMacarons.push(item);
    const sendOut = () => { // the mixer sends the ball onto the belt
      if (!m.active) return;
      this.animateStation(0);
      m.setAlpha(1);
      this.tweens.add({ targets: m, scale: this.pastryScale, duration: 160, ease: 'Back.out', onComplete: () => {
        item.flying = false;
        if (m.active) m.setScale(this.pastryScale);
      } });
    };
    // macaron energy: a ball in the macaron's colour flies into the mixer from the owner (a pat) or from a working cat
    const worker = fromHero ? null : Phaser.Utils.Array.GetRandom(this.roamers.filter((r) => r.mode !== 'lie' && r.mode !== 'climb' && r.sprite.active)) as Roamer | undefined;
    const from = fromHero ? { x: this.hero.x + this.hero.displayWidth * 0.3, y: this.hero.y - this.hero.displayHeight * 0.3 } : worker ? { x: worker.sprite.x, y: worker.sprite.y - 10 * this.roamerScale() } : null;
    if (from) {
      const ball = this.add.image(from.x, from.y, `ball_${color}`).setScale(scale * 0.8).setDepth(5000);
      const mixer = this.anchor(0);
      this.tweens.add({ targets: ball, x: mixer.x, y: mixer.y, scale, duration: fromHero ? 380 : 520, ease: 'Quad.in', onComplete: () => { ball.destroy(); sendOut(); } });
    } else sendOut();
    void this.props[1];
  }

  /** A fixed machine wobbles as something passes through / lands in it. */
  private bounce(img: Phaser.GameObjects.Image): void {
    if (this.tweens.isTweening(img)) return;
    const sx = img.scaleX, sy = img.scaleY;
    this.tweens.add({ targets: img, scaleY: sy * 0.9, scaleX: sx * 1.06, duration: 90, yoyo: true, onComplete: () => img.setScale(sx, sy) });
  }

  /** Swap a belt item's look with a little pop (macaron → tray → gift). */
  private transformItem(m: BeltMacaron, key: string): void {
    const sp = m.sprite;
    if (!sp.active || !this.textures.exists(key)) return;
    sp.setTexture(key);
    const s = this.propScale;
    const size = this.pastryScale;
    sp.setScale(size);
    this.tweens.add({ targets: sp, scale: size * 1.1, duration: 90, yoyo: true, ease: 'Quad.out',
      onComplete: () => { if (sp.active) sp.setScale(this.pastryScale); } });
    if (key.startsWith('mac_')) { const f = this.add.image(sp.x, sp.y, 'star').setScale(s * 0.8).setAlpha(0.9).setDepth(sp.depth + 1); this.tweens.add({ targets: f, scale: s * 2, alpha: 0, duration: 260, onComplete: () => f.destroy() }); }
  }

  private updateBelt(dt: number): void {
    const cps = this.ctrl.cps();
    const flow = cps <= 0 ? 0 : 0.5; // passive energy: one ball every 2 s, from a random cat on the floor
    const scroll = cps <= 0 ? 0 : Math.min(1.8, 0.3 + Math.log10(1 + cps) * 0.5);
    const warp = warpMultiplier(this.ctrl.state, this.ctrl.now()) > 1 ? 2 : 1; // Time Cat: the line runs at double speed too
    const beltScale = this.propScale / SHOP_GRID;
    const [back, down, front] = this.belts;
    // Each run overlaps its bend by a full texture width. Carry the weave
    // phase across the curved distance rather than restarting at each turn.
    back.tilePositionX -= (scroll > 0 ? 24 + scroll * 6 : 0) * warp * dt / beltScale;
    const bend = (run: Phaser.GameObjects.TileSprite, turn: Phaser.GameObjects.Image) => {
      const u = run.tilePositionX + (run.width - this.beltH) / beltScale;
      const phase = ((Math.round(u) % BELT_PITCH) + BELT_PITCH) % BELT_PITCH;
      const key = 'beltTurn' + phase;
      if (turn.texture.key !== key) turn.setTexture(key);
      return u + BEND_LENGTH - this.beltH / beltScale;
    };
    down.tilePositionX = bend(back, this.beltTurns[0]);
    front.tilePositionX = bend(down, this.beltTurns[1]);
    this.beltOverlay.tilePositionX = down.tilePositionX + (this.overlayFromY - (this.backY - this.beltH / 2)) / beltScale;
    this.spawnAcc += flow * dt;
    while (this.spawnAcc >= 1) { this.spawnAcc -= 1; this.spawnBeltMacaron(false); }
    const speed = ((this.scale.width * 0.6) / 7) * warp; // px per second
    for (let i = this.beltMacarons.length - 1; i >= 0; i--) {
      const m = this.beltMacarons[i];
      if (!m.sprite.active) { this.beltMacarons.splice(i, 1); continue; }
      if (m.flying) continue;
      let remaining = speed * dt;
      while (remaining > 0 && m.seg < this.path.length - 1) {
        const a = this.path[m.seg], b = this.path[m.seg + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const left = (1 - m.t) * len;
        if (remaining < left) { m.t += remaining / len; remaining = 0; }
        else { remaining -= left; m.seg++; m.t = 0; if (m.seg === 1) { this.animateStation(2); this.transformItem(m, `mac_shelf_${m.color}`); } }
      }
      if (m.seg >= this.path.length - 1) {
        this.beltMacarons.splice(i, 1);
        // end of the line: the gift hops into the big sack
        // off the end of the belt and down into the sack's mouth
        const mouth = {
          x: this.sack.x + (SACK_MOUTH.x - this.sack.width / 2) * this.sack.scaleX,
          y: this.sack.y + (SACK_MOUTH.y - this.sack.height) * this.sack.scaleY,
        };
        m.sprite.setDepth(this.sack.depth + 1);
        this.tweens.add({ targets: m.sprite, x: mouth.x, y: mouth.y, scale: this.pastryScale * 0.6, duration: 240, ease: 'Quad.in', onComplete: () => {
          m.sprite.setDepth(this.sack.depth + 0.25); // between the back of the bag and its cuff
          this.tweens.add({ targets: m.sprite, y: mouth.y + 5 * this.propScale, alpha: 0, duration: 150, ease: 'Quad.in', onComplete: () => m.sprite.destroy() });
          this.bounce(this.sack);
          this.bounce(this.sackFront);
        } });
        continue;
      }
      const a = this.path[m.seg], b = this.path[m.seg + 1];
      let x = a.x + (b.x - a.x) * m.t, y = a.y + (b.y - a.y) * m.t;
      // Ease the pastry around the same centre line without changing the
      // elapsed time or the moments when it enters the oven and wrapper.
      const hb = this.beltH / 2, cx = this.path[2].x;
      const alongTop = y - this.backY - (cx - x);
      const alongBottom = y - this.boxY + (cx - x);
      if (m.seg <= 2 && Math.abs(alongTop) < hb) {
        const angle = Math.PI / 4 * (1 + alongTop / hb);
        x = cx - hb + hb * Math.sin(angle);
        y = this.backY + hb - hb * Math.cos(angle);
      } else if (m.seg >= 2 && Math.abs(alongBottom) < hb) {
        const angle = Math.PI / 4 * (1 + alongBottom / hb);
        x = cx - hb + hb * Math.cos(angle);
        y = this.boxY - hb + hb * Math.sin(angle);
      }
      m.sprite.setPosition(x, y);
      const run = m.seg <= 1 ? (x + m.sprite.displayWidth/2 >= cx - hb ? 1 : 0) : m.seg === 2 ? (y + m.sprite.displayHeight/2 >= this.path[3].y - hb ? 2 : 1) : 2;
      m.sprite.setDepth(run === 1 && y >= this.overlayFromY ? this.beltOverlay.depth + 1 : this.belts[run].depth + 1); // out of the machine: on the overlay stretch
      if (m.seg === 2 && !m.wrapped && y >= this.stations[3].y) { m.wrapped = true; this.animateStation(3); this.transformItem(m, `gift_t${equipmentTier(this.ctrl.state, 'box')}_${m.color}`); } // through the packaging machine
    }
  }

  // ---- customers ----------------------------------------------------------------------------

  private static readonly QUEUE_MAX = 5;

  /** Queue spots along the street side of the counter, front of the line on the right. */
  /** The queue runs left → right: the first customer stands at the left end of the display counter, the next ones
   *  line up to the right with one animal's width between neighbours (tighter only if the screen is too narrow). */
  /** The one being served stands in front of the counter's middle (tappable); everyone else waits side by side
   *  to the right, beyond the stanchion rope. */
  private queueSpot(i: number): Pt {
    const s = this.roamerScale();
    const y = Math.min(this.scale.height - 2, this.display.y + this.display.h + this.counterFront + 16 * s + 4);
    if (i === 0) return { x: this.display.x + this.display.w * 0.5, y };
    const lineX0 = this.display.x + this.display.w + 42 * this.propScale + 11 * s; // past both rope spans
    return { x: Math.min(this.scale.width - 11 * s, lineX0 + (i - 1) * 22 * s), y };
  }

  private spawnCustomer(): void {
    const waiting = this.customers.filter((c) => c.mode !== 'leave');
    if (waiting.length >= CafeScene.QUEUE_MAX) return;
    const s = this.roamerScale();
    const species = pickSpecies();
    const coat = Phaser.Utils.Array.GetRandom(species.coats);
    const spot = this.queueSpot(waiting.length);
    const startX = this.scale.width + 16 * s;
    const fan = this.rushLeft > 0; // brought in by a Meowstagram post
    const key = fan && this.textures.exists(`cust_${species.id}_${coat}_fan`) ? `cust_${species.id}_${coat}_fan` : `cust_${species.id}_${coat}`;
    const sprite = this.add.image(startX, spot.y, key).setOrigin(0.5, 1).setScale(s).setDepth(spot.y).setAlpha(0).setFlipX(false).setInteractive({ useHandCursor: true }); // walks in from the right, facing left
    const bubble = this.add.image(startX, spot.y - 18 * s, fan ? 'bubble_shades' : 'bubble').setOrigin(0.5, 1).setScale(s).setDepth(spot.y + 1).setVisible(false).setInteractive({ useHandCursor: true });
    const c: Customer = { species: species.id, sprite, bubble, mode: 'enter', tx: spot.x, ty: spot.y, timer: 0, served: false, fan };
    const onTap = () => this.serveCustomer(c);
    sprite.on('pointerdown', onTap); bubble.on('pointerdown', onTap);
    this.tweens.add({ targets: sprite, alpha: 1, duration: 250 });
    this.customers.push(c);
  }

  private serveCustomer(c: Customer): void {
    if (c.mode !== 'browse' || c.served) return;
    c.served = true;
    c.glow?.destroy(); c.hint?.destroy(); c.glow = undefined; c.hint = undefined;
    const value = this.ctrl.serveCustomer(c.species);
    if ((SPECIES_BY_ID[c.species]?.weight ?? 99) < 10) this.writeDiary('customer', [c.species]);
    // once the shop has a Meowstagram, happy customers post their own photo and tag it (fans always do)
    if ((hasInfluencer(this.ctrl.state) || this.ctrl.state.followers > 0) && (c.fan || Math.random() < 0.3)) {
      this.ctrl.customerPost(c.species, pick(lang() === 'zh' ? CUSTOMER_POSTS_ZH : CUSTOMER_POSTS).replace('{shop}', '@meowcaron.official'));
      this.banner('camera', tr('bannerTagged'), '#7A5AA8');
    }
    c.bubble.setTexture('bubble_money').setVisible(true); // paying
    this.time.delayedCall(900, () => { if (c.bubble.active) c.bubble.setVisible(false); });
    const happyKey = `${c.sprite.texture.key}_happy`;
    if (this.textures.exists(happyKey)) c.sprite.setTexture(happyKey);
    const px = c.sprite.x, py = c.sprite.y - 10 * this.roamerScale();
    for (let i = 0; i < 10; i++) {
      const m = this.add.image(px, py, Phaser.Utils.Array.GetRandom(this.macaronKeys)).setScale(this.propScale / SHOP_GRID).setDepth(8000);
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      this.tweens.add({ targets: m, x: px + Math.cos(ang) * 90, y: py + Math.sin(ang) * 90 + 60, alpha: 0, duration: 650, ease: 'Quad.out', onComplete: () => m.destroy() });
    }
    const t = this.add.text(px, py - 20, '+' + fmt(value), { fontFamily: FONT, fontSize: '26px', fontStyle: '900', color: '#7A3A4A', stroke: '#FFFFFF', strokeThickness: 5 }).setOrigin(0.5).setDepth(8001);
    this.tweens.add({ targets: t, y: py - 110, alpha: 0, duration: 1100, ease: 'Quad.out', onComplete: () => t.destroy() });
    this.tweens.add({ targets: c.sprite, y: c.sprite.y - 12, duration: 120, yoyo: true, repeat: 1 });
    c.mode = 'leave';
  }

  private updateCustomer(dt: number, time: number): void {
    this.sessionSec += dt;
    if (this.sessionSec >= this.nextCustomerAt && this.ctrl.cps() > 0) {
      this.spawnCustomer();
      const gap = this.rushLeft > 0 ? Phaser.Math.Between(2, 4) : Phaser.Math.Between(CUSTOMER.minGapSec, CUSTOMER.maxGapSec) * customerGapMultiplier(this.ctrl.state);
      if (this.rushLeft > 0) this.rushLeft--;
      this.nextCustomerAt = this.sessionSec + gap;
    }
    const s = this.roamerScale();
    const speed = 60 * s;
    // queue order: everyone not leaving, in arrival order
    const line = this.customers.filter((c) => c.mode !== 'leave');
    line.forEach((c, i) => { const spot = this.queueSpot(i); c.tx = spot.x; c.ty = spot.y; });
    for (let idx = this.customers.length - 1; idx >= 0; idx--) {
      const c = this.customers[idx];
      const sp = c.sprite;
      if (c.mode === 'leave') {
        const gx = this.scale.width + 16 * s, dx = gx - sp.x, step = speed * dt;
        if (dx <= step) { sp.destroy(); c.bubble.destroy(); c.glow?.destroy(); c.hint?.destroy(); this.customers.splice(idx, 1); continue; }
        sp.x += step; sp.setFlipX(true); sp.setScale(s, s * (1 + Math.abs(Math.sin(time / 90)) * 0.06)); // leaving to the right
        sp.setDepth(sp.y); continue;
      }
      const dx = c.tx - sp.x, dy = c.ty - sp.y, d = Math.hypot(dx, dy), step = speed * dt;
      const front = line[0] === c;
      if (d > step) {
        sp.setPosition(sp.x + (dx / d) * step, sp.y + (dy / d) * step);
        sp.setFlipX(dx > 0);
        sp.setScale(s, s * (1 + Math.abs(Math.sin(time / 90)) * 0.06));
        if (c.mode === 'browse') { c.mode = 'queue'; c.bubble.setVisible(false); }
      } else {
        sp.setPosition(c.tx, c.ty);
        if (front && c.mode !== 'browse') {
          c.mode = 'browse'; c.timer = CUSTOMER.browseSec; c.bubble.setVisible(true);
          if (!c.served && !c.visited) {
            c.visited = true;
            this.ctrl.recordCustomerVisit(c.species);
            if (Math.random() < 0.5) this.startChat(c);
          }
        } else if (!front) { c.mode = 'queue'; sp.setScale(s, s * (1 + Math.sin(time / 400 + idx) * 0.03)); }
      }
      if (c.mode === 'browse') {
        c.timer -= dt;
        sp.setScale(s, s * (1 + Math.sin(time / 300) * 0.03));
        if (c.timer <= 0) { c.mode = 'leave'; c.bubble.setVisible(false); c.glow?.destroy(); c.hint?.destroy(); c.glow = undefined; c.hint = undefined; }
      }
      sp.setDepth(sp.y);
      c.bubble.setPosition(sp.x, sp.y - 17 * s + Math.sin(time / 200) * 2).setDepth(sp.y + 1);
    }
  }

  // ---- walk-in easter eggs: the fish plush gets hugged, the tent has a secret, the house snores --

  private onEnterFurniture(r: Roamer): void {
    const sp = r.sprite, s = this.roamerScale();
    const item = this.lounge.find((it) => it.key === r.spot);
    const inHouse = item?.key === 'cathouse';
    if (item?.key === 'fish') {
      // bunny-kicks the fish plush: the fish wriggles, hearts pop
      this.time.delayedCall(1200, () => {
        if (!sp.active || r.mode !== 'nap') return;
        this.tweens.add({ targets: item.img, angle: 6, duration: 90, yoyo: true, repeat: 7, onComplete: () => item.img.setAngle(0) });
        this.tweens.add({ targets: sp, angle: `+=${sp.flipX ? -12 : 12}`, duration: 90, yoyo: true, repeat: 7 });
        for (let i = 0; i < 3; i++) {
          const e = this.add.image(sp.x + (Math.random() - 0.5) * 20, sp.y - 14 * s, 'emote_heart_red').setScale(s * 0.9).setDepth(9000);
          this.tweens.add({ targets: e, y: e.y - 30, alpha: 0, duration: 900, delay: i * 300, onComplete: () => e.destroy() });
        }
        this.writeDiary('boxwalk', [r.gen]);
      });
    } else if (item?.key === 'tent' || item?.key === 'tent2') {
      // a little lamp comes on; sometimes the cat finds a ball of yarn in there
      const lamp = this.add.image(item.img.x - 1.5 * this.propScale, item.img.y - 13 * this.propScale, 'glow').setScale(s * 0.8).setAlpha(0.7).setDepth(item.img.depth + 0.5);
      this.tweens.add({ targets: lamp, alpha: 0.4, duration: 600, yoyo: true, repeat: 10, onComplete: () => lamp.destroy() });
      if (Math.random() < 0.3) this.time.delayedCall(3000, () => {
        if (!sp.active || r.mode !== 'nap') return;
        const value = this.ctrl.petBonus(r.gen, r.slot, 'treasure') * 4;
        const yarn = this.add.image(item.img.x, item.img.y - 10 * s, 'toy_yarn').setScale(s / SHOP_GRID).setDepth(9000);
        this.tweens.add({ targets: yarn, y: yarn.y - 30, duration: 500, ease: 'Back.out' });
        this.tweens.add({ targets: yarn, alpha: 0, duration: 400, delay: 1400, onComplete: () => yarn.destroy() });
        const t = this.iconLabel(item.img.x, item.img.y - 16 * s, 'yarn', `+${fmt(value)}`, 20, '#7A3A4A').setDepth(9001);
        this.tweens.add({ targets: t, y: t.y - 60, alpha: 0, duration: 1300, onComplete: () => t.destroy() });
        this.writeDiary('treasure', [r.gen]);
        r.timer = Math.min(r.timer, 1.5);
      });
    } else if (inHouse && item) {
      // the whole house breathes while someone sleeps inside
      this.tweens.add({ targets: item.img, scaleX: item.img.scaleX * 1.03, scaleY: item.img.scaleY * 0.98, duration: 900, yoyo: true, repeat: 5, ease: 'Sine.inOut' });
    }
  }

  /** New shop / wipe: drop every running effect so nothing from the old shop lingers. */
  private resetTransient(): void {
    this.rainbowUntil = 0; this.rainbowTaps = [];
    this.clearCrumbs();
    this.hero.clearTint();
    this.social = null; this.chat = null;
    this.hourglasses.forEach((g) => g.destroy()); this.hourglasses = [];
    if (this.shootingStar) { this.shootingStar.destroy(); this.shootingStar = null; }
    this.rushLeft = 0;
    this.primeAbilities();
  }

  /** Every special cat the player owns gets its first charge soon after hiring; later charges take hours. */
  private primeAbilities(): void { for (const k of Object.keys(ABILITY)) if ((this.ctrl.state.gens[k] ?? 0) > 0) abilityPrime(this.ctrl.state, k, this.ctrl.now()); }

  private blessIcons: Phaser.GameObjects.Image[] = [];
  private updateBlessIcons(s: number): void {
    const active = this.ctrl.now() < this.ctrl.state.blessedUntil;
    const cats = active ? this.roamers : []; // shop-wide: everyone is blessed
    while (this.blessIcons.length < cats.length) this.blessIcons.push(this.add.image(0, 0, 'emote_sparkle').setScale(s).setDepth(8000));
    while (this.blessIcons.length > cats.length) this.blessIcons.pop()!.destroy();
    cats.forEach((r, i) => this.blessIcons[i].setPosition(r.sprite.x - 12 * s, r.sprite.y - 14 * s + Math.sin(this.time.now / 220 + i) * 2).setDepth(r.sprite.depth + 1).setAngle(Math.sin(this.time.now / 300 + i) * 15));
  }

  // ---- rainbow cat (easter egg) ----------------------------------------------------------------

  private startRainbow(): void {
    const now = this.time.now;
    this.rainbowUntil = now + 8000;
    this.rainbowReadyAt = now + 60_000;
    this.rainbowTaps = [];
    this.ctrl.rainbow();
    this.cameras.main.flash(300, 255, 255, 255);
    this.writeDiary('rainbow', ['shopcat']);
  }

  /** Rainbow Cat ability: zooms across the shop (right to left) leaving a rainbow; everyone goes RGB for 8 s. */
  private nyanDash(): void {
    const burst = this.ctrl.rainbow(true); // starts the ×2 effect with a full energy bar
    const banner = this.banner('rainbow', tr('bannerNyan'), '#C9668A');
    const w = this.scale.width, h = this.scale.height;
    const s = this.roamerScale() + 1;
    const y = this.wallH + h * 0.18;
    const flyer = this.add.image(w + 40, y, 'cat_rainbow_happy').setScale(s).setFlipX(false).setDepth(9350); // tail trails behind as it flies left
    // continuous rainbow ribbon (six bands) that stays until the dash is over, plus twinkling pixel stars
    const segs: Phaser.GameObjects.Rectangle[] = [];
    const trail = this.time.addEvent({ delay: 40, loop: true, callback: () => {
      if (!flyer.active) return;
      [0xff5f6d, 0xffb347, 0xfff36b, 0x7ee787, 0x6fb3ff, 0xc38cff].forEach((c, i) => {
        segs.push(this.add.rectangle(flyer.x + 9 * s, flyer.y - 9 * (s / 3) - 7 + i * 3, 10, 3, c, 0.95).setOrigin(0, 0.5).setDepth(9340));
      });
      if (Math.random() < 0.5) {
        const st = this.add.image(Phaser.Math.Between(0, w), Phaser.Math.Between(this.wallH, h * 0.6), 'star').setScale(1 + Math.random() * 1.5).setAlpha(0.9).setDepth(9330);
        this.tweens.add({ targets: st, alpha: 0, duration: 600, yoyo: true, onComplete: () => st.destroy() });
      }
    } });
    this.tweens.add({ targets: flyer, x: -60, duration: 3200, ease: 'Linear', onComplete: () => {
      trail.remove(); flyer.destroy();
      segs.forEach((g, i) => this.tweens.add({ targets: g, alpha: 0, duration: 500, delay: (i % 6) * 40, onComplete: () => g.destroy() }));
    } });
    this.tweens.add({ targets: flyer, y: y + 14, duration: 260, yoyo: true, repeat: 6, ease: 'Sine.inOut' });
    const t = this.iconLabel(w / 2, y + 60, 'rainbow', `+${fmt(burst)}`, 24, '#7A3A4A').setDepth(9351);
    this.tweens.add({ targets: t, y: this.riseBelowBanner(t, banner, 50), alpha: 0, duration: 1500, delay: 600, onComplete: () => t.destroy() });
    this.writeDiary('rainbow', ['rainbow']);
  }

  private updateRainbow(time: number, dt: number): void {
    const active = time < this.rainbowUntil || this.ctrl.rainbowActive();
    // the Rainbow Cat itself never stops cycling (lightly, over its pink coat)
    for (const r of this.roamers) if (r.gen === 'rainbow' && !active) {
      const c = Phaser.Display.Color.HSVToRGB((time / 1200 + r.phase) % 1, 0.3, 1) as Phaser.Types.Display.ColorObject;
      r.sprite.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
    }
    if (!active) {
      if (this.hero.isTinted) { this.hero.clearTint(); for (const r of this.roamers) if (r.gen !== 'rainbow') r.sprite.clearTint(); }
      return;
    }
    const hue = (time / 400) % 1;
    const color = Phaser.Display.Color.HSVToRGB(hue, 0.55, 1) as Phaser.Types.Display.ColorObject;
    this.hero.setTint(Phaser.Display.Color.GetColor(color.r, color.g, color.b));
    this.roamers.forEach((r, i) => {
      const c = Phaser.Display.Color.HSVToRGB((hue + i * 0.08) % 1, 0.5, 1) as Phaser.Types.Display.ColorObject;
      r.sprite.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
    });
    // rainbow trail streaming out behind the owner
    this.trailAcc += dt;
    if (this.trailAcc > 0.06) {
      this.trailAcc = 0;
      const colors = [0xff5f6d, 0xffb347, 0xfff36b, 0x7ee787, 0x6fb3ff, 0xc38cff];
      const x0 = this.hero.x + this.hero.displayWidth * 0.45, y0 = this.hero.y;
      colors.forEach((c, i) => {
        const seg = this.add.rectangle(x0, y0 + i * 6, 14, 6, c, 0.9).setOrigin(0, 0.5).setDepth(9380);
        this.tweens.add({ targets: seg, x: x0 + 160 + Math.random() * 60, y: seg.y - 20 - Math.random() * 30, alpha: 0, duration: 900, ease: 'Quad.out', onComplete: () => seg.destroy() });
      });
    }
  }

  // ---- diary ---------------------------------------------------------------------------------

  private catName(id: string): string {
    if (id === 'shopcat') return heroName(this.ctrl.state.heroName);
    if (CAT_BY_ID[id]) return nameOf(CAT_BY_ID[id]);
    const sp = SPECIES_BY_ID[id];
    return sp ? (lang() === 'zh' && SPECIES_ZH[id] ? SPECIES_ZH[id].name : sp.name) : id;
  }

  private writeDiary(kind: DiaryKind, cats: string[], n?: number | string, spot?: string | null): void {
    const pool = spot ? (lang() === 'zh' ? SPOT_TEXT_ZH : SPOT_TEXT)[spot] : undefined;
    const text = pick(pool ?? (lang() === 'zh' ? DIARY_ZH : DIARY_TEXT)[kind])
      .replace(/\{a\}/g, kind === 'post' ? String(n ?? '') : this.catName(cats[0] ?? 'shopcat'))
      .replace(/\{b\}/g, this.catName(cats[1] ?? cats[0] ?? 'shopcat'))
      .replace(/\{n\}/g, String(n ?? ''));
    this.ctrl.diary(kind, cats, text, spot ? (spot as DiaryBg) : this.pickBg(kind));
  }

  /** Where the photo for a diary moment is taken: not only inside the shop. */
  private pickBg(kind: DiaryKind): DiaryBg {
    const any: DiaryBg[] = ['kitchen', 'counter', 'front', 'park', 'roof', 'alley'];
    switch (kind) {
      case 'nap': return pick<DiaryBg>(['oven', 'alley', 'park', 'roof']);
      case 'rest': return pick<DiaryBg>(['counter', 'front']);
      case 'cuddle': return pick<DiaryBg>(['kitchen', 'park', 'roof', 'front', 'alley']);
      case 'fight': return pick<DiaryBg>(['kitchen', 'alley', 'park']);
      case 'bless': return 'kitchen';
      case 'timeskip': return 'kitchen';
      case 'star': return pick<DiaryBg>(['roof', 'night']);
      case 'post': return pick(any);
      case 'customer': return pick<DiaryBg>(['counter', 'front']);
      case 'prestige': return 'front';
      case 'rainbow': return 'night';
      case 'chat': return 'counter';
      case 'boxwalk': return 'kitchen';
      case 'treasure': return 'kitchen';
      default: return pick(any);
    }
  }

  // ---- special abilities (pet a charged special cat) -----------------------------------------

  private isReady(gen: string): boolean { return abilityReady(this.ctrl.state, gen, this.ctrl.now()); }

  /** Petting a special cat whose ability is charged fires it. */
  private triggerAbility(r: Roamer): boolean {
    const gen = r.gen;
    if (!this.isReady(gen)) return false;
    if (gen === 'cosmic' && this.shootingStar) return false;
    if (gen === 'rainbow' && (this.time.now < this.rainbowUntil || this.ctrl.rainbowActive())) return false;
    abilityUsed(this.ctrl.state, gen, this.ctrl.now());
    if (gen === 'deity') this.doBless();
    else if (gen === 'timecat') this.doTimeWarp();
    else if (gen === 'cosmic') this.spawnShootingStar();
    else if (gen === 'rainbow') this.nyanDash();
    else if (gen === 'influencer') this.postNow();
    return true;
  }

  /** Goose-yellow glowing outline on special cats whose ability is ready to be petted. */
  private updateAbilities(): void {
    for (const r of this.roamers) {
      const ready = this.isReady(r.gen) && !(r.gen === 'cosmic' && this.shootingStar) && !(r.gen === 'rainbow' && (this.time.now < this.rainbowUntil || this.ctrl.rainbowActive()));
      let o = this.readyOutlines.get(r);
      if (ready && !o) { o = this.add.image(0, 0, r.sprite.texture.key).setOrigin(0.5, 1).setTintFill(0xffe066); this.readyOutlines.set(r, o); }
      if (!ready && o) { o.destroy(); this.readyOutlines.delete(r); o = undefined; }
      if (o) {
        const pulse = 1.14 + Math.sin(this.time.now / 180) * 0.04;
        // mirror the cat exactly, including a lying-down cat's shifted origin, so the glow never slips off it
        o.setTexture(r.sprite.texture.key).setOrigin(r.sprite.originX, r.sprite.originY).setPosition(r.sprite.x, r.sprite.y + (r.sprite.originY === 1 ? 1 : 0)).setFlipX(r.sprite.flipX).setAngle(r.sprite.angle)
          .setScale(r.sprite.scaleX * pulse, r.sprite.scaleY * pulse).setDepth(r.sprite.depth - 0.5).setAlpha(0.85 + Math.sin(this.time.now / 180) * 0.15);
      }
    }
    for (const [r, o] of this.readyOutlines) if (!r.sprite.active) { o.destroy(); this.readyOutlines.delete(r); }
  }

  /** Keep the sprite and label together for movement, fading and disposal. */
  private iconLabel(x: number, y: number, icon: UiIcon, text: string, size: number, color: string): Phaser.GameObjects.Container {
    const key = `ui_${icon}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, uiIconCanvas(icon));
    const sprite = this.add.image(0, 0, key).setOrigin(0, 0.5);
    const style = (px: number) => ({ fontSize: `${px}px`, strokeThickness: Math.round(px * 0.22) });
    const label = this.add.text(0, 0, text, { fontFamily: FONT, fontStyle: '900', color, stroke: '#FFFFFF', ...style(size) }).setOrigin(0, 0.5);
    // Allow for Back.out overshoot. Fit long translations at the final font size
    // so the resting icon can still be rendered at an integer pixel scale.
    const gap = 6;
    const available = Math.floor(this.scale.width * 0.94) - gap;
    const fit = Math.min(1, available / (label.width + size));
    sprite.setScale(Math.max(1, Math.round(size * fit / sprite.height)));
    const room = available - sprite.displayWidth;
    if (label.width > room) label.setStyle(style(Math.max(1, Math.floor(size * room / label.width))));
    const width = sprite.displayWidth + gap + label.width;
    const height = Math.max(sprite.displayHeight, label.height);
    sprite.x = -width / 2;
    label.x = sprite.x + sprite.displayWidth + gap;
    const edge = width / 2 + 4;
    const cx = Phaser.Math.Clamp(x, edge, this.scale.width - edge);
    const cy = Phaser.Math.Clamp(y, height / 2, this.scale.height - height / 2);
    return this.add.container(cx, cy, [sprite, label]).setSize(width, height);
  }

  /** Big banner in the middle of the stage so it is obvious where a buff came from. */
  private banner(icon: UiIcon, text: string, color: string): Phaser.GameObjects.Container {
    const w = this.scale.width, h = this.scale.height;
    const t = this.iconLabel(w / 2, h * 0.38, icon, text, 30, color).setDepth(9600).setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 220, ease: 'Back.out' });
    this.tweens.add({ targets: t, y: t.y - 40, alpha: 0, duration: 900, delay: 1300, ease: 'Quad.in', onComplete: () => t.destroy() });
    return t;
  }

  /** Leave the headline readable as a second label rises under it on short screens. */
  private riseBelowBanner(label: Phaser.GameObjects.Container, banner: Phaser.GameObjects.Container, distance: number): number {
    const limit = banner.y + (banner.height + label.height) / 2 + 6;
    label.y = Math.min(this.scale.height - label.height / 2, Math.max(label.y, limit + distance));
    return Math.min(label.y, Math.max(limit, label.y - distance));
  }

  /** Cat Deity: a blessing of light for the whole shop. */
  private doBless(): void {
    const { mult } = this.ctrl.bless();
    this.banner('sparkle', tr('bannerBless', { m: mult.toFixed(2) }), '#9A6B00');
    this.cameras.main.flash(600, 255, 236, 170);
    this.starShower();
    const s = this.roamerScale();
    for (const r of this.roamers) {
      const e = this.add.image(r.sprite.x, r.sprite.y - 18 * s, 'emote_sparkle').setScale(s).setDepth(8000);
      this.tweens.add({ targets: e, y: e.y - 40, alpha: 0, duration: 1200, delay: Math.random() * 400, onComplete: () => e.destroy() });
      if (r.mode === 'idle' || r.mode === 'walk' || r.mode === 'work') { r.sprite.setTexture(`cat_${r.gen}_happy`); this.time.delayedCall(1500, () => { if (r.sprite.active && r.mode !== 'react') r.sprite.setTexture(`cat_${r.gen}_open`); }); }
    }
    this.writeDiary('bless', ['deity'], mult.toFixed(2));
  }

  private warpRippleAcc = 0;
  private hourglasses: Phaser.GameObjects.Image[] = [];

  /** Time Cat: a time warp — the whole shop runs faster for a while. */
  private doTimeWarp(): void {
    const { mult, seconds } = this.ctrl.timeWarp();
    const banner = this.banner('hourglass', tr('bannerWarp', { m: mult, s: seconds }), '#3A5A8E');
    this.cameras.main.flash(400, 196, 222, 245);
    const w = this.scale.width, h = this.scale.height;
    const t = this.iconLabel(w / 2, h * 0.45, 'hourglass', tr('warpFloat', { m: mult, s: seconds }), 26, '#3A4A6E').setDepth(8600);
    this.tweens.add({ targets: t, y: this.riseBelowBanner(t, banner, 60), alpha: 0, duration: 1600, ease: 'Quad.out', onComplete: () => t.destroy() });
    for (const r of this.roamers) if (r.gen === 'timecat') this.tweens.add({ targets: r.sprite, angle: 360, duration: 500, onComplete: () => r.sprite.setAngle(0) });
    this.writeDiary('timeskip', ['timecat'], mult);
  }

  /** While warped: blue clock ripples, hourglasses over the time cats, everyone moves faster. */
  private updateWarp(dt: number, time: number): void {
    const warped = warpMultiplier(this.ctrl.state, this.ctrl.now()) > 1;
    const s = this.roamerScale();
    this.updateBlessIcons(s);
    if (!warped) {
      if (this.hourglasses.length) { this.hourglasses.forEach((g) => g.destroy()); this.hourglasses = []; }
      return;
    }
    const timecats = this.roamers.filter((r) => r.gen === 'timecat');
    while (this.hourglasses.length < timecats.length) this.hourglasses.push(this.add.image(0, 0, 'emote_hourglass').setScale(s).setDepth(8000));
    while (this.hourglasses.length > timecats.length) this.hourglasses.pop()!.destroy();
    timecats.forEach((r, i) => this.hourglasses[i].setPosition(r.sprite.x - 7 * s, r.sprite.y - 19 * s + Math.sin(time / 220 + i) * 2).setDepth(r.sprite.y + 1).setAngle(Math.sin(time / 300) * 12));
    this.warpRippleAcc += dt;
    if (this.warpRippleAcc > 0.7) {
      this.warpRippleAcc = 0;
      const src = timecats[0]?.sprite ?? this.hero;
      const ring = this.add.circle(src.x, src.y - 8 * s, 10).setStrokeStyle(3, 0x6fa8dc, 0.8).setDepth(8500);
      this.tweens.add({ targets: ring, radius: 160, alpha: 0, duration: 900, ease: 'Quad.out', onUpdate: () => ring.setRadius(ring.radius), onComplete: () => ring.destroy() });
    }
  }

  /** Cosmic Cat: a shooting star crosses the sky; tap it for stardust. */
  /** Cosmic Cat: stardust rains over the whole shop; one stardust is banked at once (no catching), plus a burst. */
  private spawnShootingStar(): void {
    if (this.shootingStar) return;
    sfx.ability('stardust');
    const banner = this.banner('dust', tr('bannerStar'), '#6A4A9E');
    const w = this.scale.width, h = this.scale.height;
    const marker = this.add.image(-100, -100, 'star').setVisible(false); // marks "rain in progress" for the glow / cooldown checks
    this.shootingStar = marker;
    const s = this.propScale;
    for (let i = 0; i < 34; i++) {
      const x = Math.random() * w, y1 = this.wallH + 20 + Math.random() * (h - this.wallH - 40);
      const star = this.add.image(x, -10 - Math.random() * 60, 'star').setScale(s * (0.5 + Math.random() * 0.7)).setDepth(9300).setAlpha(0.95);
      this.tweens.add({ targets: star, y: y1, angle: 360 * (Math.random() > 0.5 ? 1 : -1), duration: 900 + Math.random() * 900, delay: i * 55, ease: 'Quad.in', onComplete: () => {
        for (let k = 0; k < 3; k++) { const m = this.add.image(star.x, star.y, 'star').setScale(s * 0.3).setDepth(9300); this.tweens.add({ targets: m, x: star.x + (Math.random() - 0.5) * 30, y: star.y - 10 - Math.random() * 16, alpha: 0, duration: 400, onComplete: () => m.destroy() }); }
        this.tweens.add({ targets: star, alpha: 0, scale: 0.2, duration: 220, onComplete: () => star.destroy() });
      } });
    }
    this.time.delayedCall(900, () => {
      const { fragments, starGained, burst } = this.ctrl.stardustRain();
      const cat = this.roamers.find((r) => r.gen === 'cosmic');
      const px = cat ? cat.sprite.x : w / 2, py = cat ? cat.sprite.y - 24 * this.roamerScale() : h * 0.4;
      const amount = starGained ? '+1' : `${fragments}/10`;
      const t = this.iconLabel(px, py, starGained ? 'star' : 'dust', `${amount}  +${fmt(burst)}`, 24, '#7A5A1A').setDepth(9301);
      this.tweens.add({ targets: t, y: this.riseBelowBanner(t, banner, 70), alpha: 0, duration: 1200, onComplete: () => t.destroy() });
      if (cat) { cat.sprite.setTexture('cat_cosmic_happy'); this.time.delayedCall(1500, () => { if (cat.sprite.active && cat.mode !== 'react') cat.sprite.setTexture('cat_cosmic_open'); }); }
      this.writeDiary('star', ['cosmic'], fragments);
    });
    this.time.delayedCall(3200, () => { marker.destroy(); this.shootingStar = null; });
  }

  // ---- cat-to-cat moments (cuddle, play-fight) and solo breaks (nap, rest) -------------------

  private freeRoamers(): Roamer[] {
    return this.roamers.filter(r => !r.onArrive && (r.mode === 'idle' || r.mode === 'walk' || r.mode === 'work'));
  }

  /** Start a social moment; returns false if no cats were free. */
  private startSocial(kind: 'cuddle' | 'fight' | 'nap' | 'rest'): boolean {
    const free = Phaser.Utils.Array.Shuffle(this.freeRoamers());
    const s = this.roamerScale();
    if (kind === 'nap') { const r = free[0]; if (!r) return false; this.sendToNap(r); return true; }
    if (kind === 'rest') { const r = free[0]; if (!r) return false; this.sendToRest(r); return true; }
    if (free.length < 2 || this.social) return false;
    const [a, b] = free;
    // Move the pair together. The defending cat also slides 2px and tilts up to 14°.
    const p = this.randomFloorPoint(), floor = this.floorRect();
    const halfGap = 9 * s, margin = halfGap + (kind === 'fight' ? 8 * s : 0);
    const center = Phaser.Math.Clamp(p.x, floor.x0 + margin, floor.x1 - margin);
    this.setTarget(a, { x: center - halfGap, y: p.y }, 'social');
    this.setTarget(b, { x: center + halfGap, y: p.y }, 'social');
    this.social = { a, b, kind, started: false, until: 0 };
    return true;
  }

  /** One cat per facility: a spot is taken while a cat is heading there, sleeping or resting on it. */
  private spotTaken(key: string, except?: Roamer): boolean {
    return this.roamers.some((o) => o !== except && o.spot === key && (o.mode === 'nap' || o.mode === 'rest' || o.mode === 'climb' || o.mode === 'play' || (o.mode === 'walk' && (o.next === 'nap' || o.next === 'rest' || o.next === 'climb' || o.next === 'play'))));
  }

  /** Use the same anchors for a returning shift and a cat walking to bed. */
  private napSpots() {
    const s = this.roamerScale(), f = this.floorRect();
    const beds = this.lounge.filter(it => it.use === 'nap').map(it => {
      const tent = it.key.startsWith('tent');
      const dx = tent ? -1.5 * this.propScale : it.key === 'cathouse' ? -3 * this.propScale : 0;
      const dy = it.inside || tent ? -2 * s : it.key === 'basket' ? -3 * s : -it.img.displayHeight / 2 + 8 * s;
      return { key: it.key, weight: it.key === 'cathouse' ? 3 : 2, x: it.img.x + dx, y: it.img.y + dy };
    });
    beds.push({ key: 'oven', weight: 1,
      x: Phaser.Math.Clamp(this.stations[2].x - 16 * s + (Math.random() - 0.5) * 20, f.x0, f.x1), y: f.y0 + 4 });
    return beds;
  }

  private sendToNap(r: Roamer): void {
    const options = this.napSpots().filter(o => !this.spotTaken(o.key, r));
    if (!options.length) { this.leaveLounge(r, this.randomFloorPoint(), 'idle'); return; } // everything is taken: wander instead
    const total = options.reduce((a, o) => a + o.weight, 0);
    let pick = Math.random() * total;
    const chosen = options.find((o) => (pick -= o.weight) <= 0) ?? options[0];
    this.setLoungeTarget(r, chosen, 'nap');
    r.spot = chosen.key;
  }

  /** Pick a resting spot: beside the fish plush (one cat), or at the counter (room for several). */
  private sendToRest(r: Roamer): void {
    const s = this.roamerScale();
    const tree = this.lounge.find((x) => x.key === 'cattree');
    // the cat tree is climbed: walk to its foot first, then hop up platform by platform
    const bowl = this.lounge.find((x) => x.key === 'fishbowl');
    const roll = Math.random();
    if (bowl && roll < 0.25 && !this.spotTaken('fishbowl', r)) { this.setLoungeTarget(r, { x: bowl.img.x, y: bowl.img.y + 6 * s }, 'rest'); r.spot = 'fishbowl'; } // sits in front of the bowl, back to us, staring
    else if (tree && roll < 0.4 && !this.spotTaken('cattree', r)) { this.setLoungeTarget(r, { x: tree.img.x + 4 * s, y: tree.img.y + 1 }, 'climb'); r.spot = 'cattree'; }
    else if (roll < 0.7 && !this.spotTaken('window', r)) { this.setLoungeTarget(r, { x: this.scale.width / 2 + (Math.random() - 0.5) * 40, y: this.wallH + 13 * s }, 'rest'); r.spot = 'window'; } // walks round the counter to the back wall and stares out of the window: slacking
    else { // two seats at the counter, never more than two cats
      const seat = ['counter1', 'counter2'].find((k) => !this.spotTaken(k, r));
      if (!seat) { this.leaveLounge(r, this.randomFloorPoint(), 'idle'); return; }
      this.setTarget(r, this.counterSeat(seat === 'counter1' ? 0 : 1), 'rest'); r.spot = seat;
    }
  }

  /** Climb the cat tree from its foot to the top platform (up) or back down (down): four hops, paws alternating. */
  private climbTree(r: Roamer, up: boolean): void {
    const sp = r.sprite, s = this.roamerScale();
    const tree = this.lounge.find((it) => it.key === 'cattree');
    if (!tree) { r.mode = 'idle'; r.timer = 0.5; r.spot = null; return; }
    r.mode = 'climb';
    const foot = { x: tree.img.x + 4 * s, y: tree.img.y + 1 };
    const top = { x: tree.img.x, y: tree.img.y - tree.img.displayHeight + 3 * s };
    const from = up ? foot : top, to = up ? top : foot;
    const hops = 4;
    sp.setPosition(from.x, from.y);
    const hop = (i: number) => {
      if (!sp.active || r.mode !== 'climb') return;
      if (i >= hops) {
        sp.setPosition(to.x, to.y).setScale(s, s).setFlipX(false);
        if (!up) sp.setTexture(`cat_${r.gen}_open`);
        if (up) { r.mode = 'rest'; r.timer = Phaser.Math.FloatBetween(12, 20); r.napAcc = 1.2; sp.setTexture(`cat_${r.gen}_happy`); this.writeDiary('rest', [r.gen]); }
        else { r.mode = 'idle'; r.timer = 0.4; r.spot = null; }
        return;
      }
      const k = (i + 1) / hops;
      sp.setFlipX(i % 2 === 0); // paws reach up on alternating sides
      this.tweens.add({ targets: sp, x: from.x + (to.x - from.x) * k + (i % 2 ? -1.5 : 1.5) * s, y: from.y + (to.y - from.y) * k, duration: up ? 260 : 200, ease: up ? 'Quad.out' : 'Quad.in', onComplete: () => hop(i + 1) });
      this.tweens.add({ targets: sp, scaleY: s * (up ? 1.12 : 0.9), scaleX: s * (up ? 0.92 : 1.08), duration: up ? 130 : 100, yoyo: true, ease: 'Quad.out' }); // stretch on the way up, squat on the way down
    };
    hop(0);
  }

  private updateSocial(time: number): void {
    if (this.sessionSec >= this.nextSocialAt && this.roamers.length >= 1) {
      this.nextSocialAt = this.sessionSec + Phaser.Math.Between(40, 90);
      const roll = Math.random();
      this.startSocial(roll < 0.6 ? 'cuddle' : 'fight');
    }
    const so = this.social;
    if (!so) return;
    const ok = (r: Roamer) => r.sprite.active && (r.mode === 'walk' || r.mode === 'social');
    if (!ok(so.a) || !ok(so.b)) { // someone got petted or left: call it off
      for (const r of [so.a, so.b]) if (r.sprite.active && r.mode === 'social') { r.mode = 'idle'; r.timer = 1; }
      this.social = null; return;
    }
    if (!so.started && so.a.mode === 'social' && so.b.mode === 'social') {
      so.started = true;
      so.until = this.sessionSec + (so.kind === 'cuddle' ? 9 : 6);
      const s = this.roamerScale();
      so.a.sprite.setFlipX(so.b.sprite.x > so.a.sprite.x); so.b.sprite.setFlipX(so.a.sprite.x > so.b.sprite.x); // face each other
      for (const r of [so.a, so.b]) r.sprite.setTexture(`cat_${r.gen}_${so.kind === 'fight' ? 'fight' : 'happy'}`); // >^< when squabbling
      if (so.kind === 'cuddle') {
        this.tweens.add({ targets: so.a.sprite, x: so.a.sprite.x + 3 * s, duration: 400, ease: 'Quad.out' });
        this.tweens.add({ targets: so.b.sprite, x: so.b.sprite.x - 3 * s, duration: 400, ease: 'Quad.out' });
        for (let i = 0; i < 8; i++) { // one heart at a time, right between them
          const e = this.add.image((so.a.sprite.x + so.b.sprite.x) / 2, so.a.sprite.y - 18 * s, 'emote_heart_red').setScale(s * 0.9).setDepth(8000);
          this.tweens.add({ targets: e, y: e.y - 36, alpha: 0, duration: 1000, delay: i * 1100, onComplete: () => e.destroy() });
        }
      } else {
        // a squabble: they take turns pouncing; the other one gets knocked back a little, sparks fly, anger marks pop
        const dir = so.b.sprite.x > so.a.sprite.x ? 1 : -1;
        const mid = (so.a.sprite.x + so.b.sprite.x) / 2;
        for (let i = 0; i < 8; i++) {
          const att = i % 2 === 0 ? so.a : so.b, def = i % 2 === 0 ? so.b : so.a, d = i % 2 === 0 ? dir : -dir;
          this.time.delayedCall(200 + i * 650, () => {
            if (!att.sprite.active || !def.sprite.active || att.mode !== 'social' || def.mode !== 'social') return;
            const ax = att.sprite.x, ay = att.sprite.y;
            const scratch = i % 4 < 2; // two scratches, then two swats
            if (scratch) this.tweens.add({ targets: att.sprite, angle: d * 18, scaleY: s * 1.1, duration: 100, ease: 'Quad.out', yoyo: true, onComplete: () => { att.sprite.setAngle(0).setScale(s, s); } }); // rear up and rake
            else this.tweens.add({ targets: att.sprite, x: ax + d * 4 * s, y: ay - 6 * s, duration: 110, ease: 'Quad.out', yoyo: true, onComplete: () => att.sprite.setPosition(ax, ay) }); // hop and swat
            this.time.delayedCall(100, () => {
              if (!def.sprite.active || this.social !== so) return;
              this.tweens.add({ targets: def.sprite, angle: d * 14, x: def.sprite.x + d * 2 * s, duration: 90, yoyo: true, ease: 'Quad.out', onComplete: () => def.sprite.setAngle(0) });
              if (scratch) { const m = this.add.image(def.sprite.x - d * 4 * s, ay - 11 * s, 'emote_scratch').setScale(s * 0.7).setDepth(8000); this.tweens.add({ targets: m, alpha: 0, y: m.y - 6, duration: 450, delay: 120, onComplete: () => m.destroy() }); }
              else for (let k = 0; k < 3; k++) { const sp = this.add.image(mid + (Math.random() - 0.5) * 10 * s, ay - 10 * s, 'star').setScale(s * 0.6).setDepth(8000); this.tweens.add({ targets: sp, x: sp.x + (Math.random() - 0.5) * 30, y: sp.y - 10 - Math.random() * 20, alpha: 0, duration: 400, onComplete: () => sp.destroy() }); }
              sfx.boing(scratch ? 2.6 : 2.2);
            });
            const mark = this.add.image(att.sprite.x - d * 6 * s, ay - 20 * s, 'emote_anger').setScale(s * 0.9).setDepth(8001);
            this.tweens.add({ targets: mark, y: mark.y - 10, alpha: 0, duration: 600, delay: 150, onComplete: () => mark.destroy() });
          });
        }
      }
      this.writeDiary(so.kind, [so.a.gen, so.b.gen]);
    }
    if (so.started && this.sessionSec >= so.until) {
      for (const r of [so.a, so.b]) { r.mode = 'idle'; r.timer = Phaser.Math.FloatBetween(0.5, 2); if (r.sprite.active) r.sprite.setTexture(`cat_${r.gen}_open`); }
      this.social = null;
    }
    void time;
  }

  // ---- chatting with customers ------------------------------------------------------------------

  private startChat(c: Customer): boolean {
    if (this.chat) return false;
    const free = this.freeRoamers().filter((r) => r.mode !== 'walk' || r.next === 'idle');
    const cat = free[Math.floor(Math.random() * free.length)];
    if (!cat) return false;
    const s = this.roamerScale();
    this.setTarget(cat, { x: Phaser.Math.Clamp(c.sprite.x, this.display.x + 11 * s, this.display.x + this.display.w - 11 * s), y: this.display.y - 4 }, 'social');
    cat.speed *= 1.4;
    this.chat = { cat, customer: c, started: false, until: 0, acc: 0 };
    return true;
  }

  private updateChat(dt: number): void {
    const ch = this.chat;
    if (!ch) return;
    const alive = ch.cat.sprite.active && ch.customer.sprite.active && ch.customer.mode === 'browse' && (ch.cat.mode === 'walk' || ch.cat.mode === 'social');
    if (!alive) { ch.bubble?.destroy(); if (ch.cat.sprite.active && ch.cat.mode === 'social') { ch.cat.mode = 'idle'; ch.cat.timer = 1; } this.chat = null; return; }
    if (!ch.started && ch.cat.mode === 'social') {
      ch.started = true;
      ch.until = this.sessionSec + 10;
      ch.customer.timer += 10; // stays to chat
      ch.cat.sprite.setFlipX(false);
      ch.cat.sprite.setTexture(`cat_${ch.cat.gen}_happy`);
      const happy = `${ch.customer.sprite.texture.key}_happy`;
      if (this.textures.exists(happy)) ch.customer.sprite.setTexture(happy);
      ch.customer.bubble.setVisible(false);
      this.writeDiary('chat', [ch.cat.gen, ch.customer.species]);
    }
    if (ch.started) {
      ch.acc += dt;
      if (ch.acc > 1.6) {
        ch.acc = 0;
        const s = this.roamerScale();
        ch.turn = ((ch.turn ?? 0) + 1) % 4;
        const catTurn = ch.turn % 2 === 0;
        const who = catTurn ? ch.cat.sprite : ch.customer.sprite;
        ch.bubble?.destroy();
        // the same kind of speech bubble the customer uses, taking turns
        ch.bubble = this.add.image(who.x, who.y - 17 * s, ch.turn === 3 ? 'bubble_heart' : 'bubble_note').setOrigin(0.5, 1).setScale(s).setDepth(9000);
      }
      if (this.sessionSec >= ch.until) {
        ch.bubble?.destroy();
        ch.cat.mode = 'idle'; ch.cat.timer = 1; ch.cat.speed /= 1.4;
        if (ch.cat.sprite.active) ch.cat.sprite.setTexture(`cat_${ch.cat.gen}_open`);
        ch.customer.bubble.setVisible(true);
        this.chat = null;
      }
    }
  }

  // ---- Meowstagram ----------------------------------------------------------------------------

  private updatePosts(): void { /* posting is manual now: pet a charged Influencer Cat */ }

  private postNow(): void {
    if (!hasInfluencer(this.ctrl.state)) return;
    // photograph a random floor cat, or a machine / the owner
    const pool: string[] = [...this.roamers.map((r) => r.gen), 'mixer', 'oven', 'shopcat'];
    const subject = Phaser.Utils.Array.GetRandom(pool);
    const zh = lang() === 'zh';
    const name = (zh ? SUBJECT_ZH : SUBJECT_NAMES)[subject] ?? (CAT_BY_ID[subject] ? tr('ourCat', { name: zh ? nameOf(CAT_BY_ID[subject]) : CAT_BY_ID[subject].name.toLowerCase() }) : subject);
    const caption = Phaser.Utils.Array.GetRandom(zh ? CAPTIONS_ZH : CAPTIONS).replace('{subject}', name);
    this.ctrl.postPhoto(subject, caption);
    this.banner('camera', tr('bannerPost'), '#7A5AA8');
    this.writeDiary('post', [CAT_BY_ID[subject] ? subject : 'influencer'], caption);
    this.rushLeft = Phaser.Math.Between(2, 4); // the post brings a small crowd of fans, close together
    this.nextCustomerAt = Math.min(this.nextCustomerAt, this.sessionSec + 2);
    // the influencer cat strikes a pose
    const inf = this.roamers.find((r) => r.gen === 'influencer');
    if (inf) { inf.sprite.setTexture('cat_influencer_happy'); this.time.delayedCall(1500, () => { if (inf.sprite.active) inf.sprite.setTexture('cat_influencer_open'); }); this.cameras.main.flash(120, 255, 255, 255); }
  }

  // ---- events & effects ----------------------------------------------------------------------

  private onEvent(e: GameEvent): void {
    if (e.type === 'click') { this.burst(e.value, e.combo); this.spawnBeltMacaron(true); }
    if (e.type === 'buy' || e.type === 'prestige' || e.type === 'offline' || e.type === 'reset') this.pendingRoamerRebuild = true;
    if (e.type === 'buy') abilityPrime(this.ctrl.state, e.gen, this.ctrl.now());
    if (e.type === 'buy' && e.gen === 'kitten' && !this.ctrl.state.tutorial.includes('wake')) { // onboarding: the new kitten soon dozes off, to be tapped awake
      this.time.delayedCall(2000, () => {
        if (this.ctrl.state.tutorial.includes('wake') || this.roamers.some(r => r.mode === 'nap')) return;
        const r = this.freeRoamers().find(c => c.gen === 'kitten' && c.next !== 'social');
        if (r) { r.spot = null; this.beginNap(r, 120); }
      });
    }
    if (e.type === 'offline' && e.seconds >= OFFLINE.dozeAfterSeconds) this.returning = true;
    if (e.type === 'upgrade' || e.type === 'prestige' || e.type === 'reset') this.pendingPropRefresh = true;
    if (e.type === 'upgrade' && e.id.startsWith('equip_box_')) this.rewrapDisplay();
    if (e.type === 'buy') this.cheer(e.gen);
    if (e.type === 'prestige') { this.starShower(); this.writeDiary('prestige', ['shopcat'], e.stars); this.resetTransient(); }
    if (e.type === 'reset') this.resetTransient();
    if (e.type === 'boost') this.cameras.main.flash(300, 191, 232, 212);
    if (e.type === 'furniture' || e.type === 'prestige' || e.type === 'reset') this.pendingFurniture = true;
  }

  private heroHappyUntil = 0;
  private heroFace: 'happy' | 'laugh' = 'happy';
  private tapsSinceMeow = 0;
  private counterGfx: Phaser.GameObjects.Graphics | null = null;
  private camGfx: Phaser.GameObjects.Graphics | null = null;
  private cam = { x: 0, y: 0, w: 0, h: 0 };

  private onHeroTap(): void {
    this.ctrl.click();
    // easter egg: 12 pats within 2.5 s → rainbow cat
    const now = this.time.now;
    this.rainbowTaps = this.rainbowTaps.filter((t) => now - t < 3000); this.rainbowTaps.push(now);
    if (this.rainbowTaps.length >= 24 && now >= this.rainbowReadyAt && now >= this.rainbowUntil) this.startRainbow();
    this.tapsSinceMeow++;
    // expression follows the streak: .w. normally, >w< when pats come quickly, > ∀ < on a long streak
    const recent = this.rainbowTaps.length;
    if (recent >= 10) { this.heroFace = 'laugh'; this.heroHappyUntil = this.time.now + 700; }
    else if (recent >= 4) { this.heroFace = 'happy'; this.heroHappyUntil = this.time.now + 600; }
    this.tapsSinceMeow = 0;
    this.tweens.killTweensOf(this.hero);
    this.hero.setScale(this.heroScale).setY(this.heroY);
    this.tweens.add({ targets: this.hero, scaleX: this.heroScale * 1.1, scaleY: this.heroScale * 0.9, duration: 60, yoyo: true, ease: 'Quad.out', onComplete: () => {
      this.tweens.add({ targets: this.hero, y: this.heroY + 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } });
  }

  private burst(value: number, combo: number): void {
    const n = Math.min(8, 2 + Math.floor(combo / 2));
    const px = this.input.activePointer.x || this.hero.x, py = this.input.activePointer.y || this.hero.y;
    for (let i = 0; i < n; i++) {
      const m = this.add.image(px, py, Phaser.Utils.Array.GetRandom(this.macaronKeys)).setScale(this.propScale / SHOP_GRID).setDepth(8000);
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const dist = 50 + Math.random() * 80;
      this.tweens.add({ targets: m, x: px + Math.cos(ang) * dist, y: py + Math.sin(ang) * dist + 50, alpha: 0, angle: (Math.random() - 0.5) * 240, scale: this.propScale * 0.5 / SHOP_GRID, duration: 500 + Math.random() * 250, ease: 'Quad.out', onComplete: () => m.destroy() });
    }
    const t = this.floatPool.pop() ?? this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '24px', fontStyle: '900', color: '#5A4038', stroke: '#FFFFFF', strokeThickness: 5 }).setOrigin(0.5).setDepth(8001);
    t.setText('+' + fmt(value)).setPosition(px + (Math.random() - 0.5) * 30, py - 30).setAlpha(1).setScale(combo > 6 ? 1.25 : 1).setVisible(true);
    this.tweens.add({ targets: t, y: py - 110, alpha: 0, duration: 800, ease: 'Quad.out', onComplete: () => { t.setVisible(false); this.floatPool.push(t); } });
  }

  private cheer(gen: string): void {
    for (const r of this.roamers) if (r.gen === gen && r.mode !== 'lie' && r.mode !== 'react') this.tweens.add({ targets: r.sprite, y: r.sprite.y - 10, duration: 120, yoyo: true, ease: 'Quad.out' });
  }

  private starShower(): void {
    const w = this.scale.width, h = this.scale.height;
    for (let i = 0; i < 28; i++) {
      const s = this.add.image(Math.random() * w, -20 - Math.random() * h * 0.5, 'star').setScale(3 + Math.random() * 2).setDepth(8500);
      this.tweens.add({ targets: s, y: h + 30, angle: 360 * (Math.random() > 0.5 ? 1 : -1), duration: 1400 + Math.random() * 800, delay: Math.random() * 400, ease: 'Quad.in', onComplete: () => s.destroy() });
    }
    this.cameras.main.flash(500, 244, 220, 154);
  }

  update(time: number, delta: number): void {
    const dt = Math.min(0.1, delta / 1000);
    if (this.pendingFurniture) this.rebuildFurniture();
    if (this.pendingRoamerRebuild) this.rebuildRoamers();
    if (this.pendingPropRefresh) this.refreshProps();
    this.shelfAcc += dt;
    if (this.shelfAcc > 1) { this.shelfAcc = 0; this.refreshShelf(); }
    this.updateBelt(dt);
    this.drawEnergyBar();
    this.reportSlack();
    // mixer whisk: spins while the bakery produces, faster right after a new batch
    const producing = this.ctrl.cps() > 0;
    const rpm = time < this.whiskBoostUntil ? 300 : producing ? 80 : 0;
    // Front view of the wires turning around a fixed vertical shaft.
    this.whiskPhase += rpm * dt * Math.PI / 180;
    this.whisk.scaleX = this.propScale / SHOP_GRID * (0.5 + 0.5 * Math.abs(Math.cos(this.whiskPhase)));
    // oven: the window glows and flickers like a real fire; smoke rises from the top
    if (producing) {
      const target = 0.15 + Math.random() * 0.12;
      this.glow.setAlpha(Phaser.Math.Linear(this.glow.alpha, target, 0.25));
      this.glow2.setAlpha(Phaser.Math.Linear(this.glow2.alpha, 0.15 + Math.random() * 0.12, 0.25));
      this.smokeAcc += dt;
      if (this.smokeAcc > 0.9) { this.smokeAcc = 0; this.smoke(1); }
    } else { this.glow.setAlpha(Phaser.Math.Linear(this.glow.alpha, 0, 0.1)); this.glow2.setAlpha(Phaser.Math.Linear(this.glow2.alpha, 0, 0.1)); }
    this.updateRoamers(dt, time);
    this.updateCrumbs(dt);
    this.updateCustomer(dt, time);
    this.updateChat(dt);
    this.updatePosts();
    this.updateAbilities();
    this.updateSocial(time);
    this.updateRainbow(time, dt);
    this.updateWarp(dt, time);
    if (time < this.heroHappyUntil) {
      const key = this.heroFace === 'laugh' ? 'hero_laugh' : 'hero_happy';
      if (this.hero.texture.key !== key) this.hero.setTexture(key);
    } else if (time > this.blinkAt) {
      if (!this.heroBlinking) { this.hero.setTexture('hero_blink'); this.heroBlinking = true; this.blinkAt = time + 120; }
      else { this.hero.setTexture('hero_open'); this.heroBlinking = false; this.blinkAt = time + 1800 + Math.random() * 3000; }
    } else if (this.hero.texture.key === 'hero_happy' || this.hero.texture.key === 'hero_laugh') this.hero.setTexture('hero_open');
    this.boostOverlay.setAlpha(this.ctrl.boostActive() ? 0.12 + Math.sin(time / 250) * 0.05 : 0);
  }
}
