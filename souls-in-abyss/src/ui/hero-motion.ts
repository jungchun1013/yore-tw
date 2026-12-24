import type { GameEvent } from '../game/engine';
import { layer, type Source } from './creature-motion/pixels';

// Native 56 × 116 human sprite. x/y move the shoulder girdle, the hem
// follows halfway, and only the lead boot steps. Angles are relative to rest.
//                  x   y  step  shoulder  upper  forearm  far arm
const poses = {
  ready:          [-1,  2,  1,    0,         12,   -32,   -14],
  wind:           [-4,  5,  4,   -2,         21,  -100,   -31],
  drive:          [ 3,  4,  8,    4,        -37,  -112,   -26],
  strike:         [13,  3, 13,   10,       -110,   -98,     8],
  follow:         [14,  5, 13,   10,       -100,   -90,    12],
  pull:           [ 7,  4,  9,    6,        -65,  -107,    -8],
  recover:        [ 2,  2,  3,    2,        -12,   -46,   -15],
  hurt:           [-8,  1,  1,   -1,         19,    10,   -23],
  rock:           [-4,  4,  1,   -1,          6,    -9,   -12],
  guard:          [-3,  5,  2,    5,        -74,  -149,   -39],
} as const;
type Pose = keyof typeof poses;

function split(src: Source) {
  const body = layer(56, 116), upper = layer(30, 66), fore = layer(25, 83), far = layer(56, 75);
  body.drawImage(src, 0, 0);
  // Trace both sleeves along their own outline, without cutting through
  // the blanket roll, pouch clasp or scarf. Bounds are exclusive.
  function cut(part: CanvasRenderingContext2D, start: number, rows: number[][]) {
    for (const [end, left, right] of rows) {
      const width = right - left, h = end - start;
      part.drawImage(src, left,start,width,h, left,start,width,h);
      body.clearRect(left,start,width,h);
      start = end;
    }
  }
  cut(upper,45,[[46,19,23],[48,17,25],[50,16,26],[53,14,27],[56,13,27],
    [58,12,25],[60,11,24],[62,11,24],[63,18,23]]);
  cut(fore,62,[[63,10,18],[64,9,22],[70,8,23],[72,9,23],[78,9,21],[79,9,20],[81,10,20],[82,12,19]]);
  cut(far,49,[[53,42,46],[57,43,48],[60,44,51],[64,45,51],[66,45,53],
    [69,45,56],[72,46,56],[73,46,53]]);

  // Continue the hidden leather and linen underneath the joints. Sample
  // the already lit sprite so the shadows follow the current region.
  body.globalCompositeOperation = 'destination-over';
  const patch = (sx: number,sy: number,x: number,y: number,w: number,h: number) =>
    body.drawImage(src, sx,sy,1,1, x,y,w,h);
  // Continue the two satchel flaps across the strip hidden by the fist.
  body.drawImage(src,2,64,6,16,8,64,7,16);
  body.drawImage(src,23,63,7,14,17,63,7,14);
  patch(18,80,10,78,12,4);
  patch(6,59,15,57,3,21);
  patch(1,69,15,60,1,17);
  patch(11,58,16,49,2,14);
  patch(25,51,19,47,2,17);
  patch(22,51,21,47,3,16);
  patch(26,51,24,47,3,16);
  patch(14,55,11,46,8,12);
  patch(9,57,9,57,11,3);
  patch(8,59,10,59,10,5);
  patch(11,56,8,61,13,2);
  patch(5,66,9,46,17,32);
  patch(40,50,42,49,2,12);
  patch(42,63,44,56,2,16);
  patch(41,63,46,66,2,9);
  far.globalCompositeOperation = 'destination-over';
  far.drawImage(src,42,51,3,2,39,49,6,12);
  far.drawImage(src,45,57,3,4,42,55,6,10);
  // A little overlap prevents a seam when the elbow folds.
  upper.drawImage(src, 14,60,7,2, 14,62,7,3);
  fore.drawImage(src, 12,63,6,2, 12,60,6,3);
  return {body:body.canvas, upper:upper.canvas, fore:fore.canvas, far:far.canvas};
}

// Cache the discrete cels per lit source. No real-time filtering or
// fractional offsets on the battle canvas, including when the pose repeats.
const sheets = new WeakMap<Source, Map<Pose,HTMLCanvasElement>>();
const radians = Math.PI / 180;
function render(src: Source, pose: Pose) {
  let sheet = sheets.get(src);
  if (!sheet) {
    sheet = new Map();
    sheets.set(src, sheet);
    const {body, upper, fore, far} = split(src);
    for (const key of Object.keys(poses) as Pose[]) {
      const [x,y,step,shoulder,arm,wrist,back] = poses[key];
      const c = layer(96, 120);
      c.translate(14, 2);
      // Bend at the knees, not by scaling the boots or stretching the head.
      const hip = Math.round(x * .54);
      c.drawImage(src, 0,96,28,20, 0,96,28,20);
      c.drawImage(src, 28,96,28,20, 28+step,96,28,20);
      for (let j=0; j<17-y; j++) {
        const u=j/(17-y), row=79+Math.round(u*17);
        const thigh=hip*(1-u), knee=Math.round(2*y*u*(1-u));
        const rear=Math.round(thigh)+knee, lead=Math.round(thigh+step*u)+knee;
        const start=Math.max(15, 24-Math.max(0,row-84)*2);
        if (start>15) c.drawImage(src, 23,89,1,1, rear+16,79+y+j,start-15,1);
        c.drawImage(src, start,row,29-start,1, rear+start,79+y+j,29-start,1);
        c.drawImage(src, 29,row,14,1, lead+29,79+y+j,14,1);
      }
      c.save();
      c.translate(43+x+Math.min(0, Math.round(back*.08)),52+y);
      c.rotate(back*radians);
      c.drawImage(far,-43,-52);
      c.restore();
      c.drawImage(body,0,0,56,52,x,y,56,52);
      for (let row=52;row<90;row++) {
        const shift = Math.round(x+(hip-x)*Math.min(1,(row-52)/27));
        if (row<80) c.drawImage(body,0,row,56,1,shift,row+y,56,1);
        else {
          // Keep both hip pouches attached to the coat.
          c.drawImage(body,0,row,24,1,shift,row+y,24,1);
          c.drawImage(body,43,row,13,1,shift+43,row+y,13,1);
        }
      }
      c.translate(20+x+shoulder,51+y);
      c.rotate(arm*radians);
      c.drawImage(upper,-20,-51);
      c.translate(-5,12);
      c.rotate((wrist-arm)*radians);
      c.drawImage(fore,-15,-63);
      sheet.set(key,c.canvas);
    }
  }
  return sheet.get(pose)!;
}

export class HeroMotion {
  private strike = Infinity;
  private hurt = Infinity;
  private blocked = false;
  private counter = false;
  private critical = false;

  event(e: GameEvent) {
    if (e.t === 'spawn' || e.t === 'death') this.strike = this.hurt = Infinity;
    if (e.t !== 'hit') return;
    if (e.from === 'mon' && e.target !== 'pet') {
      // Interrupt an old recovery instead of jumping back into it after recoil.
      if (this.strike > 0) this.strike = Infinity;
      this.hurt = 0;
      this.blocked = !!e.blocked;
    } else if (e.from === 'hero') {
      this.strike = 0;
      this.counter = e.skill === 'counter';
      if (!this.counter) this.hurt = Infinity;
      this.critical = !!e.crit;
    }
  }

  update(dt: number) {
    this.strike += dt;
    this.hurt += dt;
  }

  // A counter arrives on the same tick as its block. Let the guard read first.
  pose(next: number, interval: number): Pose | undefined {
    if (this.hurt < .09) return this.blocked ? 'guard' : 'hurt';
    const speed = Math.min(1, interval / .56);
    const age = (this.strike - (this.counter ? .08 : 0)) / speed;
    if (age <= .08) return 'strike';
    if (age < .14) return 'follow';
    if (age < .21) return 'pull';
    if (age < .29) return 'recover';
    if (this.hurt < .17) return this.blocked ? 'guard' : 'rock';
    if (this.hurt < .25) return 'ready';
    const remaining = next / speed;
    if (remaining <= .056) return 'drive';
    if (remaining <= .15) return 'wind';
    if (remaining <= .23) return 'ready';
  }

  get recoil() {
    return this.critical && this.strike < .16 ? (this.strike < .08 ? 4 : 2) : 0;
  }

  draw(c: CanvasRenderingContext2D, src: Source, pose: Pose) {
    c.drawImage(render(src,pose),-14,-2);
  }
}
