import type { GameEvent } from '../../game/engine';
import { drawOwl } from './owl';
import { drawGriffin } from './griffin';
import { drawMimic } from './mimic';
import { drawBloom, drawDew } from './bloom';
import { layer, type Source } from './pixels';

// Timed independently of monster spawns. A heal can reach the hero, the
// companion, or both on the same tick, sometimes together with a strike.
export class PalMotion {
  private uid: number | null = null;
  private age = 0;
  private strike = Infinity;
  private heroHeal = Infinity;
  private selfHeal = Infinity;
  private buffer?: CanvasRenderingContext2D;

  private select(uid: number | null) {
    if (uid === this.uid) return;
    this.uid = uid;
    this.age = 0;
    this.strike = this.heroHeal = this.selfHeal = Infinity;
  }

  event(uid: number | null, e: GameEvent) {
    this.select(uid);
    if (e.t === 'hit' && e.from === 'pet') this.strike = 0;
    if (e.t === 'heal') {
      if (e.target === 'pet') this.selfHeal = 0;
      else this.heroHeal = 0;
    }
  }

  update(uid: number | null, dt: number) {
    this.select(uid);
    this.age += dt; this.strike += dt; this.heroHeal += dt; this.selfHeal += dt;
  }

  get lunge() { return Math.max(0, 1 - this.strike * 5); }

  // Assemble at native resolution before scaling. The padding lets the raised
  // wings clear the original sprite box without moving the feet.
  draw(c: CanvasRenderingContext2D, src: Source, art: string, next: number, w: number, h: number) {
    const p = this.buffer ??= layer(138 + 48, 124 + 40);
    p.clearRect(0, 0, p.canvas.width, p.canvas.height);
    p.save(); p.translate(24, 36);
    const heal = Math.min(this.heroHeal, this.selfHeal);
    const action = Math.min(this.strike, heal);
    switch (art) {
      case 'owl': drawOwl(p, src, this.age, action, next); break;
      case 'griffin': drawGriffin(p, src, this.age, action, next); break;
      case 'mimic-puppy': drawMimic(p, src, this.age, action, next); break;
      case 'flower-spirit': drawBloom(p, src, heal); break;
      default: p.drawImage(src, 0, 0);
    }
    p.restore();
    c.scale(w / src.width, h / src.height);
    c.drawImage(p.canvas, -24, -36);
  }

  light(c: CanvasRenderingContext2D, x: number, y: number, hx: number, hy: number) {
    drawDew(c, x + 3, y, hx, hy, this.heroHeal);
    drawDew(c, x - 1, y, x, y + 10, this.selfHeal, -9);
  }
}
