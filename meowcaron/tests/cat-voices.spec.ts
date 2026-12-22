import { expect, test } from '@playwright/test';

type Cat = { gen: string; mode: string; spot: string | null; sprite: Phaser.GameObjects.Image };
type Cafe = Phaser.Scene & {
  roamers: Cat[];
  rebuildRoamers(): void;
  petCat(cat: Cat): void;
  caughtReaction(cat: Cat, reaction: 'sad' | 'innocent' | 'laugh'): void;
  eatOnce(cat: Cat, bite?: number): void;
  roamerScale(): number;
  beltMacarons: { sprite: Phaser.GameObjects.Image; color: string; seg: number; t: number }[];
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('meowcaron.save.v1', JSON.stringify({
    version: 1, gens: { kitten: 1, baker: 1, courier: 1, manager: 1 }, lastTick: Date.now(),
    tutorial: ['pat', 'earn', 'hire', 'pet', 'customer', 'wake'], sound: true,
  })));
  await page.goto('/');
  await page.waitForFunction(() => (window.__mc?.debug?.scene() as Cafe)?.roamers.length === 4);
});

test('cat reactions play the five WAV clips, throttle repeated taps and honour both mute switches', async ({ page }) => {
  const downloads: string[] = [];
  page.on('request', request => { if (request.url().endsWith('.wav')) downloads.push(request.url()); });
  const { durations, semitones, contours } = await page.evaluate(async () => {
    const { ctrl, debug } = window.__mc!;
    const scene = debug!.scene() as Cafe;
    scene.scene.pause();
    // Source durations identify each recording. The playback rate identifies the cat.
    const durations: number[] = [], semitones: number[] = [];
    const ramps = new WeakMap<AudioParam, number[]>(), contours: number[][] = [];
    const ramp = AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      ramps.set(this, [...(ramps.get(this) ?? []), value]);
      return ramp.call(this, value, time);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      durations.push(Math.round(this.buffer!.duration * 1000));
      semitones.push(Math.round(12 * Math.log2(this.playbackRate.value)));
      contours.push(ramps.get(this.detune) ?? []);
      start.apply(this, args);
    };
    const wait = () => new Promise(resolve => setTimeout(resolve, 410));
    const kitten = scene.roamers.find(r => r.gen === 'kitten')!;
    ctrl.toggleSound();
    scene.caughtReaction(kitten, 'laugh');
    ctrl.toggleSound();
    const ad = ctrl.startRush();
    scene.caughtReaction(kitten, 'innocent');
    await ad;
    for (const gen of ['kitten', 'baker', 'courier', 'manager']) {
      const cat = scene.roamers.find(r => r.gen === gen)!;
      cat.mode = 'idle';
      scene.petCat(cat);
      scene.caughtReaction(kitten, 'innocent'); // Too soon to play another clip.
      await wait();
    }
    kitten.mode = 'rest';
    kitten.spot = 'counter1';
    scene.petCat(kitten);
    await wait();
    for (const reaction of ['sad', 'innocent', 'laugh'] as const) {
      scene.caughtReaction(kitten, reaction);
      await wait();
    }
    return { durations, semitones, contours };
  });
  expect(durations).toEqual([550, 1910, 1350, 600, 550, 1350, 400, 600]);
  expect(semitones).toEqual([6, -1, 1, -6, 6, 6, 6, 6]);
  // Only the curious "nia?" dips and rises above the cat's own register.
  expect(contours).toEqual([[], [], [], [], [], [], [-90, 320], []]);
  expect(downloads).toHaveLength(5);
});

test('the same counter meow has a distinct register for each cat, from manager to kitten', async ({ page }) => {
  const rates = await page.evaluate(async () => {
    const { ctrl, debug, content } = window.__mc!;
    const scene = debug!.scene() as Cafe;
    scene.scene.pause();
    const rates: Record<string, number> = {};
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      rates[scene.roamers[0].gen] = this.playbackRate.value;
      start.apply(this, args);
    };
    // Swap one cat at a time so the ten-cat limit on phones doesn't skip any roles.
    for (const { id } of content.CATS) {
      ctrl.state.gens = { [id]: 1 };
      scene.rebuildRoamers();
      const cat = scene.roamers[0];
      cat.mode = 'rest';
      cat.spot = 'counter1';
      scene.petCat(cat);
      await new Promise(resolve => setTimeout(resolve, 410));
    }
    return { roles: content.CATS.length, values: rates };
  });
  const pitches = Object.values(rates.values);
  expect(new Set(pitches).size).toBe(rates.roles);
  expect(rates.values.manager).toBe(Math.min(...pitches));
  expect(rates.values.kitten).toBe(Math.max(...pitches));
  expect(rates.values.kitten / rates.values.manager).toBeCloseTo(2, 4);
});

test('an empty belt stays silent and two macarons make two yums across six bites', async ({ page }) => {
  const counts = await page.evaluate(() => {
    const scene = window.__mc!.debug!.scene() as Cafe;
    const cat = scene.roamers[0];
    cat.mode = 'eat';
    scene.beltMacarons = [];
    let yums = 0;
    const wave = OscillatorNode.prototype.setPeriodicWave;
    OscillatorNode.prototype.setPeriodicWave = function (form) {
      yums++;
      wave.call(this, form);
    };
    scene.eatOnce(cat);
    const sounds = [yums];
    for (let i = 0; i < 2; i++) {
      const sprite = scene.add.image(0, cat.sprite.y - 6 * scene.roamerScale(), 'mac_shelf_pink');
      scene.beltMacarons.push({ sprite, color: 'pink', seg: 2, t: 0.25 });
      for (let bite = 0; bite < 3; bite++) {
        scene.eatOnce(cat, bite);
        sounds.push(yums);
      }
    }
    return sounds;
  });
  expect(counts).toEqual([0, 1, 1, 1, 2, 2, 2]);
});
