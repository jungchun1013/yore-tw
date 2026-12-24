import { test, expect } from '@playwright/test';
import { MON } from '../src/data/areas';
import { COMBAT_STEP, Game } from '../src/game/engine';
import { newSave } from '../src/game/state';

test('attack cues follow combat time and a new companion starts a fresh turn', () => {
  const g = new Game(newSave('A', 'human', 18));
  g.mon.hp = g.mon.maxHp = 100000;
  g.mon.atk = 1;
  g.d.interval = 100;
  g.hp = 100000;
  expect(g.petAttackIn).toBe(Infinity);
  expect(g.monsterAttackIn).toBeCloseTo(.2 * g.mon.interval);
  g.s.pets = [1, 2].map(uid => ({
    uid, key: 'owl', lvl: 1, xp: 0, bond: 0, bondT: 0, dye: 'blue', skillIds: ['thorn', 'chomp'],
  }));
  g.s.activePet = 1;
  const turn = g.petAttackIn;
  let monsterHits = 0, petHits = 0;
  g.on(e => {
    if (e.t === 'hit' && e.from === 'mon') monsterHits++;
    if (e.t === 'hit' && e.from === 'pet') petHits++;
  });
  for (let i = 0; i < Math.round(turn / COMBAT_STEP); i++) {
    const before = g.monsterAttackIn, hits = monsterHits;
    g.tick(COMBAT_STEP);
    expect(g.monsterAttackIn).toBeCloseTo(before - COMBAT_STEP + (monsterHits - hits) * g.mon.interval);
  }
  expect(monsterHits).toBeGreaterThan(0);
  expect(petHits).toBe(1);
  g.tick(.25);
  expect(g.petAttackIn).toBeCloseTo(turn - .25);
  g.s.activePet = 2;
  expect(g.petAttackIn).toBeCloseTo(turn);
});

for (const reduced of [false, true]) {
  test('battle strip responds to creature events' + (reduced ? ' with reduced motion' : ''), async ({ page }) => {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.goto('/');
    await page.click('#t-play');
    await page.click('.intro');
    const poses = await page.evaluate(async defs => {
      // Drive the real frame loop in 50 ms increments, without rolling attacks.
      let frame: FrameRequestCallback;
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = cb => { frame = cb; return 0; };
      const sprites: HTMLImageElement[] = [];
      const ImageClass = window.Image;
      window.Image = class extends ImageClass {
        constructor() { super(); sprites.push(this); }
      };
      document.querySelector<HTMLButtonElement>('#c-go')!.click();
      const g = (window as any).__game;
      g.tick = () => {};
      g.mon.cp = 1;
      const c = document.querySelector<HTMLCanvasElement>('canvas.scene')!.getContext('2d')!;
      let now = performance.now();
      const advance = (n: number) => { for (let i = 0; i < n; i++) frame(now += 50); };
      const spawn = () => g.emit({ t: 'spawn' });
      const encounter = async (art: string, area: string) => {
        g.mon.def = defs.find(d => d.art === art); g.mon.dye = 'blue'; g.s.area = area;
        g.mon.interval = 2 * g.mon.def.spd; g.monT = 0;
        advance(1);
        await Promise.all(sprites.map(img => img.decode()));
        spawn();
      };
      // Sample sprite regions clear of floating damage and healing text.
      const pixels = (x: number, y: number, w: number, h: number) => c.getImageData(x, y, w, h).data;
      const changed = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
        let n = 0;
        // Repeated readbacks may move the backdrop from GPU to CPU compositing.
        for (let i = 0; i < a.length; i += 4) {
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
        }
        return n;
      };
      await encounter('gap', 'abyss');
      const rift = () => pixels(470, 52, 40, 128);
      advance(5); const closed = rift();
      advance(20); const open = rift();
      advance(20); const look = rift();
      advance(40); const shut = rift();

      await encounter('bat', 'labyrinth');
      const wing = () => pixels(394, 66, 65, 116);
      advance(10); const folded = wing();
      g.emit({ t: 'hit', from: 'mon', dmg: 3 });
      advance(5); const dive = wing();
      advance(12); const tucked = wing();

      await encounter('jelly', 'fen');
      const bell = () => pixels(459, 127, 60, 33);
      advance(28); g.emit({ t: 'hit', from: 'hero', dmg: 2 });
      advance(6); const smoke = bell();
      spawn(); advance(8); const loose = bell();
      advance(26); const settled = bell();

      const windUp = () => { g.monT = g.mon.interval - .2; advance(1); };
      const hit = () => { g.monT = 0; g.emit({ t: 'hit', from: 'mon', dmg: 3 }); advance(1); };
      await encounter('bell', 'ruins');
      const hammer = () => pixels(386, 36, 192, 140);
      advance(8); const resting = hammer();
      windUp(); const lifted = hammer();
      hit(); const struck = hammer();

      await encounter('scales', 'abyss');
      const pans = () => pixels(400, 40, 180, 92);
      const base = () => pixels(474, 116, 26, 60);
      advance(8); const heavy = pans(), post = base();
      windUp(); const balanced = pans();
      hit(); const tipped = pans(), still = base();

      await encounter('shadow-wolf', 'fen');
      const head = () => pixels(425, 92, 35, 76);
      const chest = () => pixels(442, 92, 66, 76);
      const feet = () => pixels(442, 170, 96, 10);
      const trailing = () => pixels(475, 139, 41, 29);
      const leading = () => pixels(495, 135, 51, 33);
      const peek = () => pixels(475, 124, 66, 44);
      const bite = () => {
        const before = head();
        hit(); advance(3); const lunge = changed(before, head());
        advance(19); const standing = head(); // 1.15 s, still above ground
        advance(9);
        return { lunge, standing };
      };
      const sinkWolf = (tail: typeof leading) => {
        hit(); advance(15); const sunk = head(), tip = trailing(); // 0.80 s
        g.emit({ t: 'hit', from: 'hero', dmg: 2 });
        advance(7); const noHead = head(), noTip = trailing(), noTail = tail(); // 1.15 s
        advance(7); const out = tail(); // 1.50 s
        let submerged = changed(sunk, noHead) + changed(head(), noHead);
        advance(2); hit(); // 1.60 s, the next attack must not restart the dive
        advance(2); const mid = tail(); // 1.75 s
        submerged += changed(head(), noHead);
        advance(5); const held = tail(); // 2.00 s
        return {
          noHead, noTail, submerged: submerged + changed(head(), noHead),
          tip: changed(tip, noTip), out: Math.min(...[out, mid, held].map(frame => changed(frame, noTail))),
          wag: changed(out, mid) + changed(mid, held),
        };
      };

      advance(8); const first = bite();
      // Only wolf attacks count across encounters. Compare the chest three
      // beats apart and the paws six or twelve beats apart to cancel the idle hop.
      await encounter('jelly', 'fen'); hit();
      await encounter('shadow-wolf', 'fen');
      advance(8); const inhale = chest();
      advance(24); const planted = feet();
      advance(8); const grounded = feet();
      advance(8); const breath = changed(inhale, chest());
      const second = sinkWolf(peek);
      advance(6); const dipped = changed(second.noHead, head()) + changed(second.noTail, peek()); // 2.30 s
      const noTail = leading();
      advance(6); const ears = changed(second.noHead, head()), returnTail = changed(noTail, leading()); // 2.60 s
      advance(12); const paws = changed(planted, feet()); // 3.20 s

      const fourth = bite();
      const fifth = sinkWolf(leading);
      advance(10); const rising = changed(fifth.noHead, head()); // 2.50 s
      advance(6); const restored = changed(grounded, feet()); // 2.80 s

      // A spawn interrupts the next dive.
      advance(8); hit(); advance(31); hit(); advance(15);
      spawn(); advance(8); const respawn = changed(fifth.noHead, head());

      let uid = 0;
      const partner = async (key: string) => {
        g.petT = 0; g.petKey = g.s.activePet = ++uid;
        g.s.pets = [{ key, uid, lvl: 30, dye: 'blue', xp: 0, bond: 0, bondT: 0, skillIds: ['moonwell','blossom'] }];
        advance(1);
        await Promise.all(sprites.map(img => img.decode()));
      };
      // Two seconds = three beats. Compare identical hop phases so bouncing
      // alone can't pass the head, lid or wing checks.
      const pal = () => pixels(36, 105, 70, 76);
      await partner('owl');
      advance(15); const tilted = pal();
      advance(40); const straight = pal();
      g.petT = 2.05; advance(40); const squint = pal();

      await partner('mimipup');
      advance(9); const hiding = pal();
      advance(40); const peeking = pal();
      advance(30); g.emit({ t:'hit', from:'pet', dmg: 2 }); advance(10); const hiddenAgain = pal();

      await partner('griffy');
      advance(6); const lowered = pal();
      g.petT = 2.12; advance(40); const raised = pal();
      g.petT = 0; g.emit({ t:'hit', from:'pet', dmg: 2 }); advance(40); const landed = pal();

      await partner('bloom');
      const path = () => pixels(96, 98, 14, 24);
      advance(6); const buds = pal(), clear = path();
      g.emit({ t:'heal', amt:3, target:'pet' }); advance(9); const blooming = pal(), self = path();
      advance(20); g.emit({ t:'heal', amt:3 }); advance(9); const hero = path();
      advance(20); const faded = pal();
      window.requestAnimationFrame = raf;
      window.Image = ImageClass;
      return {
        aperture: changed(closed, open), gaze: changed(open, look), shut: changed(closed, shut),
        spread: changed(folded, dive), folded: changed(folded, tucked),
        silt: changed(loose, settled), smoke: changed(smoke, settled),
        lift: changed(resting, lifted), ring: changed(lifted, struck),
        level: changed(heavy, balanced), fall: changed(balanced, tipped), base: changed(post, still),
        breath, firstBite: first.lunge, fourthBite: fourth.lunge,
        firstHead: changed(second.noHead, first.standing), fourthHead: changed(fifth.noHead, fourth.standing),
        submerged: second.submerged + fifth.submerged, secondTip: second.tip, fifthTip: fifth.tip,
        peek: second.out, peekWag: second.wag, dipped, ears, returnTail, paws,
        ordinaryTail: fifth.out, ordinaryWag: fifth.wag, rising, restored, respawn,
        tilt: changed(tilted, straight), eyes: changed(straight, squint),
        lid: changed(hiding, peeking), repeat: changed(hiding, hiddenAgain),
        raise: changed(lowered, raised), land: changed(lowered, landed),
        bloom: changed(buds, blooming), self: changed(clear, self), hero: changed(clear, hero), fade: changed(buds, faded),
      };
    }, MON.filter(d => ['gap', 'bat', 'jelly', 'bell', 'scales', 'shadow-wolf'].includes(d.art)));
    expect(poses).toMatchObject({ shut: 0, folded: 0, base: 0, paws: 0, repeat: 0, land: 0, self: 0, fade: 0 });
    expect(poses).toMatchObject({ submerged: 0, dipped: 0, ears: 0, restored: 0 });
    if (reduced) expect(poses).toEqual(Object.fromEntries(Object.keys(poses).map(k => [k, 0])));
    else {
      expect(poses.aperture).toBeGreaterThan(900);
      expect(poses.gaze).toBeGreaterThan(8);
      expect(poses.spread).toBeGreaterThan(120);
      expect(poses.silt).toBeGreaterThan(150);
      expect(poses.smoke).toBeGreaterThan(150);
      expect(poses.breath).toBeGreaterThan(8);
      for (const key of ['firstBite', 'fourthBite', 'firstHead', 'fourthHead', 'secondTip', 'fifthTip',
        'peek', 'peekWag', 'returnTail', 'ordinaryTail', 'ordinaryWag', 'rising', 'respawn'] as const)
        expect(poses[key], key).toBeGreaterThan(60);
      for (const key of ['lift', 'ring', 'level', 'fall'] as const)
        expect(poses[key], key).toBeGreaterThan(350);
      for (const key of ['tilt', 'lid', 'raise', 'bloom'] as const)
        expect(poses[key], key).toBeGreaterThan(60);
      expect(poses.eyes).toBeGreaterThan(6);
      expect(poses.hero).toBeGreaterThan(6);
    }
  });
}
