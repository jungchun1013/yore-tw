import { drawSoul } from './soul';
import type { Game, GameEvent } from '../game/engine';
import { areaOf } from '../data/areas';
import { pixels } from './icons';
import { fogText } from '../game/veil';
import { drawFog } from './veil';
import { petOf, stageOf } from '../data/pets';
import { image, inAreaLight, sprite } from './sprites';
import { heroArtUrl, heroFrame } from './hero-art';
import { HeroMotion } from './hero-motion';
import { canHop, CREATURE_DYES, creatureUrl, GLOW_ART, glows } from '../data/creatures';
import { flockFrame } from './star-flock';
import { num } from '../core/fmt';
import { drawLandscape, drawPaintedBattle } from './landscape';
import { areaShade, rgba } from './world-map';
import { BattleMotion, idleHop } from './motion';
import { drawGap } from './creature-motion/gap';
import { drawJelly } from './creature-motion/jelly';
import { drawBat } from './creature-motion/bat';
import { drawBell } from './creature-motion/bell';
import { drawScales } from './creature-motion/scales';
import { drawWolf } from './creature-motion/wolf';
import { PalMotion } from './creature-motion/pal';
import type { Source } from './creature-motion/pixels';

/**
 * Battle strip with shared pixel avatars and companion artwork.
 * Logical size 320x120, drawn at 2x for crisp edges.
 */
const W = 320, H = 120, S = 2;
interface Floater { x: number; y: number; text: string; color: string; age: number }

/** How far the battle background is pushed back: share of its colour removed, and the strength of the ink veil over it. */
const BG_DESAT = 0.3, BG_DIM = 0.15;

type Pose = (ctx: CanvasRenderingContext2D, art: Source, motion: BattleMotion, untilAttack: number, hop: number) => void;
const poses: Partial<Record<string, Pose>> = {
  gap: (c, art, m) => drawGap(c, art, m.spawnAge, m.attackAge),
  bat: (c, art, m) => drawBat(c, art, m.spawnAge, m.attackAge),
  jelly: (c, art, m) => drawJelly(c, art, m.spawnAge, m.hurtAge),
  bell: (c, art, m, next) => drawBell(c, art, m.spawnAge, m.attackAge, next),
  scales: (c, art, m, next) => drawScales(c, art, m.spawnAge, m.attackAge, next),
  'shadow-wolf': drawWolf,
};

export class Scene {
  cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private floats: Floater[] = [];
  private heroLunge = 0;
  private hero = new HeroMotion();
  private pal = new PalMotion();
  private t = 0;
  private motion = new BattleMotion();
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private g: Game) {
    this.cv = document.createElement('canvas');
    this.cv.width = W * S; this.cv.height = H * S;
    this.cv.className = 'scene';
    this.cv.setAttribute('role', 'img');
    this.cv.setAttribute('aria-label', 'Pixel battle landscape');
    this.ctx = this.cv.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    if (poses[g.mon.def.art]) this.motion.spawn();
    g.on(e => this.onEvent(e));
  }

  private onEvent(e: GameEvent): void {
    this.hero.event(e);
    this.pal.event(this.g.s.activePet, e);
    if (e.t === 'hit') {
      const damage = fogText(this.g.fog, num(e.dmg));
      if (e.from === 'mon') {
        this.motion.attack(this.g.mon.def.art);
        this.float(e.target === 'pet' ? 46 : 78, 52, e.blocked && !e.dmg ? 'BLOCK' : damage, e.blocked ? '#9fb3c8' : '#ff6b6b');
      } else {
        if (e.from === 'hero') this.heroLunge = 1;
        this.motion.hurtAge = 0;
        const col = e.skill === 'firebolt' ? '#ff9f43' : e.skill === 'icebolt' ? '#8fd3ff' : e.skill === 'lightning' ? '#fff27a' : e.crit ? '#ffd166' : e.from === 'pet' ? '#b8f2a0' : '#ffffff';
        this.float(238 + (e.from === 'pet' ? -10 : 0), 46, damage + (e.crit ? '!' : ''), col);
      }
    } else if (e.t === 'heal') this.float(e.target === 'pet' ? 38 : 70, 40, '+' + num(e.amt), '#7ee081');
    else if (e.t === 'kill') this.motion.kill();
    else if (e.t === 'spawn') this.motion.spawn();
    else if (e.t === 'death') this.motion.death();
    else if (e.t === 'level') this.float(70, 30, 'LEVEL UP', '#ffd166');
  }

  private float(x: number, y: number, text: string, color: string): void {
    this.floats.push({ x: x + (Math.random() * 10 - 5), y, text, color, age: 0 });
    if (this.floats.length > 24) this.floats.shift();
  }

  draw(dt: number): void {
    const c = this.ctx, g = this.g, s = g.s;
    dt = Math.max(0, Math.min(dt, .1));
    this.t += dt;
    this.motion.update(dt, g.downFor);
    this.hero.update(dt);
    this.pal.update(g.petDownFor > 0 ? null : s.activePet, dt);
    const motion = this.motion, reduced = this.reducedMotion;
    this.cv.dataset.phase = motion.phase;
    this.cv.dataset.travel = motion.travel.toFixed(2);
    this.cv.dataset.area = s.area;
    this.heroLunge = Math.max(0, this.heroLunge - dt * 5);

    c.setTransform(S, 0, 0, S, 0, 0);
    const area = areaOf(s.area);
    const bg = sprite('bg.' + area.key);
    this.cv.dataset.background = bg ? 'painted' : 'loading';
    if (bg) drawPaintedBattle(c, bg, reduced ? 0 : motion.travel);
    else drawLandscape(c, area.key, reduced ? 0 : motion.travel, this.t);
    // the same layer of shade the map lays over this area: the deeper, the heavier
    const shade = areaShade(area.key);
    if (shade[3] > 0) { c.fillStyle = rgba(shade); c.fillRect(0, 0, W, H); }
    // the background sits back so the hero and the monsters read first: part of its colour is taken out, then a veil of ink.
    // An area that is already deep in shade gets less of the veil, so it does not go black.
    c.globalCompositeOperation = 'saturation'; c.globalAlpha = BG_DESAT; c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = BG_DIM * (1 - shade[3]); c.fillStyle = '#343842'; c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;

    const walking = motion.phase === 'advance' && motion.killAge > .12;
    const stride = walking && !reduced ? Math.sin(motion.killAge * 36) : 0;
    const beatHeight = reduced ? 0 : idleHop(this.t) / S;
    // hero
    const down = g.downFor > 0;
    const hop = down || motion.phase === 'rebirth' ? 0 : beatHeight;
    const human = s.race === 'human';
    const acting = human && !reduced && !down && motion.phase !== 'rebirth';
    const action = acting ? this.hero.pose(g.heroAttackIn, g.d.interval) : undefined;
    const lungeX = human ? 0 : this.heroLunge * 14;
    const hx = 70 + (reduced || action ? 0 : lungeX + stride * 2), hy = 88;
    c.fillStyle = '#30383c'; c.globalAlpha = .25; c.fillRect(hx - 12, hy - 1, 26, 3);
    c.globalAlpha = 1;
    const hs = image(heroArtUrl(s.race));
    c.globalAlpha = down ? Math.max(0, 1 - motion.deathAge / .65) : Math.min(1, motion.reviveAge / .65);
    if (hs) {
      const art = inAreaLight(heroFrame(s.race, hs), shade);
      c.save();
      c.scale(1 / S, 1 / S);
      c.translate(Math.round(hx) * S - Math.round(art.width / 2), (hy + 2) * S - art.height);
      if (action) this.hero.draw(c, art, action);
      else c.drawImage(art, 0, -hop * S);
      c.restore();
    }
    c.globalAlpha = 1;

    // pet
    const ps = s.pets.find(p => p.uid === s.activePet);
    if (ps) {
      const st = stageOf(ps.lvl);
      const px = 40 + (reduced ? 0 : this.pal.lunge * 20 + stride), py = 88;
      c.globalAlpha = g.petDownFor > 0 ? .3 : 1; // a resting pal fades
      const pd = petOf(ps.key), img = pd && image(creatureUrl(pd.art, ps.dye || CREATURE_DYES[pd.art][0]));
      const petHop = g.petDownFor > 0 || !pd || !canHop(pd.art) ? 0 : hop;
      if (img) {
        // creature art faces left; a pal stands on the hero's side, so it is mirrored to face right
        const h = Math.round((24 + st * 4) * 0.8), w = Math.round(img.naturalWidth / img.naturalHeight * h);
        const src = inAreaLight(img, shade), top = py + 2 - h - petHop;
        const animate = !reduced && !down && g.petDownFor <= 0;
        c.save(); c.translate(Math.round(px) + Math.round(w / 2), top); c.scale(-1, 1);
        if (animate) this.pal.draw(c, src, pd.art, g.petAttackIn, w, h);
        else c.drawImage(src, 0, 0, w, h);
        c.restore();
        if (animate && pd.art === 'flower-spirit') this.pal.light(c, px, top + 3, hx - 3, hy - 17 - hop);
      }
      else for (const p of pixels('pet-' + ps.key)) {
        c.fillStyle = p.color;
        const scale = st === 2 ? 2 : 1;
        c.fillRect(Math.round(px - 8 * scale + p.x * scale), py - 16 * scale + p.y * scale - petHop, Math.ceil(scale), Math.ceil(scale));
      }
      c.globalAlpha = 1;
    }

    // monster
    const m = g.mon;
    if (m) {
      const monHop = m.hp > 0 && canHop(m.def.art) ? beatHeight : 0;
      const alpha = m.hp > 0 ? Math.min(1, motion.spawnAge / .2) : Math.max(0, 1 - motion.killAge / .25);
      c.globalAlpha = alpha;
      // Only the jelly still borrows the standard lunge. Keep the wolf's shadow on the floor.
      const pose = reduced ? undefined : poses[m.def.art];
      const anchored = reduced || (pose && m.def.art !== 'jelly');
      const lunge = Math.max(0, 1 - motion.attackAge * 5);
      const flash = motion.hurtAge < .1;
      const sz = 22 * m.def.size, mx = 245 + (anchored ? 0 : Math.max(0, 1 - motion.spawnAge / .3) * 20 - lunge * 14);
      const my = m.def.art === 'bat' ? 66 : m.def.art === 'bell' ? 82 : 88;
      const flock = GLOW_ART.has(m.def.art);
      const img = flock && !reduced ? flockFrame(m.def.art, motion.spawnAge)
        : image(creatureUrl(m.def.art === 'beiming' ? 'star-whale' : m.def.art, m.dye));
      if (img) {
        // art is stored at the canvas's 2x scale, so it draws pixel for pixel; it already faces left, toward the hero
        const w = img.width / S, h = img.height / S;
        const grounded = !anchored || (m.def.art === 'shadow-wolf' && motion.wolfDiveAge > 3.15);
        const recoil = acting && grounded ? this.hero.recoil : 0;
        const dx = Math.round(mx - w / 2) + recoil, dy = Math.round(my + 2 - h) - (pose ? 0 : monHop);
        if (!flock && glows(m.def.art, m.dye)) {
          // a creature made of starlight: a soft pale halo behind it, breathing slowly
          const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(this.t * 1.6);
          c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = alpha * (0.18 + 0.14 * pulse);
          c.shadowColor = '#e3ddc9'; c.shadowBlur = 10 + 6 * pulse; c.drawImage(img, dx, dy, w, h); c.drawImage(img, dx, dy, w, h); c.restore();
        }
        if (flash) c.globalAlpha = alpha * 0.55;
        const art = img instanceof HTMLCanvasElement || glows(m.def.art, m.dye) ? img : inAreaLight(img, shade);
        if (pose) {
          // One unit per source pixel, including on narrow screens. Fog still covers every layer.
          c.save(); c.translate(dx, dy); c.scale(1 / S, 1 / S);
          pose(c, art, motion, g.monsterAttackIn, monHop * S);
          c.restore();
        } else c.drawImage(art, dx, dy, w, h);
        if (flock) {
          // Keep the faint trailing strands legible over bright scenery.
          c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .36;
          c.drawImage(img, dx, dy, w, h); c.restore();
        }
      }
      else {
        c.fillStyle = flash ? '#ffffff' : m.def.color;
        c.fillRect(mx - sz / 2, my - sz - monHop, sz, sz);
        c.fillStyle = '#111'; c.fillRect(mx - sz / 4 - 2, my - sz * 0.7 - monHop, 3, 3);
      }
      c.globalAlpha = 1;
    }

    drawFog(c, g.fog, reduced ? null : this.t);

    // Death: body dissolves, soul rises, then returns before the engine revives.
    if (down || motion.reviveAge < .8) {
      const darkness = down ? Math.min(.78, motion.deathAge * .65) : .78 * Math.max(0, 1 - motion.reviveAge / .8);
      c.globalAlpha = darkness; c.fillStyle = '#202332'; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
      if (down) {
        const returning = g.downFor < 1;
        const rise = reduced ? 0 : returning ? g.downFor * 27 : Math.min(27, motion.deathAge * 12);
        const sy = Math.round(56 - rise), sx = Math.round(hx);
        c.globalAlpha = Math.min(1, motion.deathAge * 2);
        drawSoul(c, sx, sy, motion.deathAge, reduced, returning);
        c.globalAlpha = 1;
      } else {
        // A contracting ring anchors the returned soul to the feet.
        c.globalAlpha = Math.max(0, 1 - motion.reviveAge / .8);
        const width = Math.round(34 * (1 - motion.reviveAge / .8));
        c.fillStyle = '#bcc5bd'; c.fillRect(hx - width / 2, 89, width, 1);
        c.globalAlpha = 1;
      }
    }

    // floaters
    c.textAlign = 'center'; c.font = '11px Cubic11, monospace';
    for (const f of this.floats) {
      f.age += dt;
      c.globalAlpha = Math.max(0, 1 - f.age / 1.1);
      c.fillStyle = '#000'; c.fillText(f.text, f.x + 1, f.y - f.age * 22 + 1);
      c.fillStyle = f.color; c.fillText(f.text, f.x, f.y - f.age * 22);
    }
    c.globalAlpha = 1;
    this.floats = this.floats.filter(f => f.age < 1.1);
  }
}
