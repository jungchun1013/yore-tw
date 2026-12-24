const IDLE_BPM = 90;

/** One symmetric half-wave per beat, in physical pixels on the 2× strip. */
export function idleHop(seconds: number): number {
  const beats = seconds * IDLE_BPM / 60;
  return Math.round(2 * Math.abs(Math.sin(Math.PI * beats)));
}

/** Presentation clock follows engine events; it never pauses or advances combat. */
export class BattleMotion {
  travel = 0;
  killAge = Infinity;
  spawnAge = 1;
  attackAge = Infinity;
  // A dive spans two hits. Count strikes across encounters, but never
  // carry an unfinished dive over to a new creature.
  private wolfStrikes = 0;
  wolfDiveAge = Infinity;
  wolfPeek = false;
  hurtAge = Infinity;
  deathAge = 0;
  reviveAge = 1;
  private wasDown = false;
  phase: 'fight' | 'advance' | 'death' | 'soul' | 'rebirth' = 'fight';
  kill(): void { this.killAge = 0; }
  attack(art: string): void {
    this.attackAge = 0;
    if (art === 'shadow-wolf') {
      this.wolfStrikes++;
      if (this.wolfStrikes % 3 === 2) {
        this.wolfDiveAge = 0;
        this.wolfPeek = this.wolfStrikes % 6 === 2;
      }
    }
  }
  spawn(): void {
    this.spawnAge = 0;
    this.wolfDiveAge = Infinity;
    this.wolfPeek = false;
    this.attackAge = this.hurtAge = Infinity;
  }
  death(): void { this.deathAge = 0; this.killAge = Infinity; this.wasDown = true; }
  update(dt: number, downFor: number): void {
    dt = Math.max(0, Math.min(dt, .1));
    this.spawnAge += dt; this.reviveAge += dt;
    this.attackAge += dt; this.hurtAge += dt;
    this.wolfDiveAge += dt;
    if (downFor > 0) {
      if (!this.wasDown) this.death();
      this.deathAge += dt;
      this.phase = this.deathAge < .7 ? 'death' : 'soul';
    } else if (this.wasDown) {
      this.wasDown = false; this.reviveAge = 0; this.deathAge = 0;
      this.phase = 'rebirth';
    } else if (this.reviveAge < .8) this.phase = 'rebirth';
    else {
      const previous = this.killAge;
      this.killAge += dt;
      const moving = Math.max(0, Math.min(.6, this.killAge) - Math.max(.12, Math.min(.6, previous)));
      this.travel += moving * 75;
      this.phase = this.killAge < .6 ? 'advance' : 'fight';
    }
  }
}
