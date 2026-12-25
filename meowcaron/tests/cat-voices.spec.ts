import { expect, test } from '@playwright/test';

type Cat = { gen: string; mode: string; spot: string | null; sprite: Phaser.GameObjects.Image; timer: number; napAcc: number };
type Cafe = Phaser.Scene & {
  roamers: Cat[];
  rebuildRoamers(): void;
  reportSlack(): void;
  petCat(cat: Cat): void;
  caughtReaction(cat: Cat, reaction: 'sad' | 'innocent' | 'laugh'): void;
  eatOnce(cat: Cat, bite?: number): void;
  scatterCrumbs(sp: Phaser.GameObjects.Image, flavour: string, bite: number): void;
  updateBelt(dt: number): void;
  roamerScale(): number;
  beltMacarons: { sprite: Phaser.GameObjects.Image; color: string; seg: number; t: number }[];
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('meowcaron.save.v1', JSON.stringify({
    version: 1, gens: { kitten: 1, baker: 1, courier: 1, manager: 1 }, lastTick: Date.now(),
    tutorial: ['pat', 'earn', 'hire', 'pet', 'customer', 'wake'], sound: true, music: false,
  })));
  await page.goto('/');
  await page.waitForFunction(() => (window.__mc?.debug?.scene() as Cafe)?.roamers.length === 4);
});

const napTest = 'sleepers share one quiet purr with music off, until muted or the last cat wakes';

test.afterEach(async ({ page }, info) => {
  const requests = await page.evaluate(() =>
    performance.getEntriesByType('resource').map(entry => entry.name).filter(url => /purr/i.test(url)));
  expect(requests).toHaveLength(info.title === napTest ? 1 : 0);
});

test(napTest, async ({ page }) => {
  const trace = await page.evaluateHandle(() => {
    const scene = window.__mc!.debug!.scene() as Cafe;
    scene.scene.pause();
    let starts = 0, ends = 0, gain: AudioParam | undefined;
    const levels = new WeakMap<AudioBufferSourceNode, AudioParam>();
    const connect = AudioBufferSourceNode.prototype.connect;
    AudioBufferSourceNode.prototype.connect = function (this: AudioBufferSourceNode, ...args: any[]) {
      if (args[0] instanceof GainNode) levels.set(this, args[0].gain);
      return Reflect.apply(connect, this, args);
    } as typeof connect;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        starts++;
        gain = levels.get(this);
        this.addEventListener('ended', () => ends++);
      }
      start.apply(this, args);
    };
    return (sleepers?: number) => {
      if (sleepers !== undefined) {
        scene.roamers.forEach((cat, i) => { cat.mode = i < sleepers ? 'nap' : 'idle'; });
        scene.reportSlack();
      }
      return { starts, ends, level: gain?.value ?? 0 };
    };
  });
  const sample = () => trace.evaluate(read => read());
  const setNappers = (count: number) => trace.evaluate((read, n) => read(n), count);
  await setNappers(0);
  await page.keyboard.press('Enter');
  expect((await sample()).starts).toBe(0);
  await setNappers(1);
  await expect.poll(async () => (await sample()).level).toBeCloseTo(0.8 * 10 ** (-9 / 20), 2);
  await setNappers(2);
  expect(await setNappers(1)).toMatchObject({ starts: 1, ends: 0 });
  await page.evaluate(() => window.__mc!.ctrl.toggleSound());
  await expect.poll(sample).toMatchObject({ starts: 1, ends: 1 });
  await page.evaluate(() => window.__mc!.ctrl.toggleSound());
  await expect.poll(sample).toMatchObject({ starts: 2, ends: 1 });
  await setNappers(0);
  await expect.poll(sample).toMatchObject({ starts: 2, ends: 2 });
});

test('cat reactions play distinct clips, throttle repeated taps and honour both mute switches', async ({ page }) => {
  const downloads: string[] = [];
  page.on('request', request => { if (request.url().endsWith('.wav')) downloads.push(request.url()); });
  const { durations, semitones, levels, nia } = await page.evaluate(async () => {
    const { ctrl, debug } = window.__mc!;
    const scene = debug!.scene() as Cafe;
    scene.scene.pause();
    // The source duration identifies the recording and the playback rate identifies the cat.
    const durations: number[] = [], semitones: number[] = [];
    const played: AudioBuffer[] = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      durations.push(Math.round(this.buffer!.duration * 1000));
      semitones.push(Math.round(12 * Math.log2(this.playbackRate.value)));
      played.push(this.buffer!);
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
    // These four calls now carry their own inflection. Inspect the actual decoded PCM.
    const peak = (samples: Float32Array) => samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
    const levels = played.slice(-4).map(buffer => {
      const x = buffer.getChannelData(0);
      return {
        peak: peak(x), attack: peak(x.subarray(0, Math.round(buffer.sampleRate * 0.004))),
        tail: peak(x.subarray(-Math.round(buffer.sampleRate * 0.010))),
      };
    });
    const question = played.find(buffer => Math.round(buffer.duration * 1000) === 400)!;
    const pcm = question.getChannelData(0);
    // Count rising zero crossings in 40 ms windows at onset, dip and late vowel.
    const nia = [10, 80, 300].map(ms => {
      const a = Math.round(question.sampleRate * ms / 1000);
      const b = a + Math.round(question.sampleRate * 0.04);
      let cycles = 0;
      for (let i = a; i < b; i++) if (pcm[i - 1] <= 0 && pcm[i] > 0) cycles++;
      return cycles / 0.04;
    });
    return { durations, semitones, levels, nia };
  });
  expect(durations).toEqual([290, 2720, 1350, 600, 550, 1350, 400, 600]);
  expect(semitones).toEqual([6, -1, 1, -6, 6, 6, 6, 6]);
  for (const { peak, attack, tail } of levels) {
    expect(peak).toBeGreaterThan(0.1);
    expect(peak).toBeLessThan(0.5);
    expect(Math.max(attack, tail)).toBeLessThan(0.01);
  }
  expect(nia[1]).toBeLessThan(nia[0] * 0.95);
  expect(nia[2]).toBeGreaterThan(nia[1] * 1.4);
  expect(downloads).toHaveLength(6);
  expect(new Set(downloads).size).toBe(downloads.length);
});

test('petting rotates four kitten calls and both wiggling cats call out three times in one aow', async ({ page }) => {
  const clips = await page.evaluate(async () => {
    const { ctrl, debug } = window.__mc!;
    const scene = debug!.scene() as Cafe;
    scene.scene.pause();
    ctrl.state.gens = { kitten: 1, baker: 1, patissier: 1 };
    scene.rebuildRoamers();
    const played: AudioBuffer[] = [];
    const pitches: number[] = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      played.push(this.buffer!);
      pitches.push(Math.round(12 * Math.log2(this.playbackRate.value)));
      start.apply(this, args);
    };
    for (const [gen, n] of [['kitten', 5], ['baker', 1], ['patissier', 1]] as const) {
      const cat = scene.roamers.find(r => r.gen === gen)!;
      for (let i = 0; i < n; ++i) {
        cat.mode = 'idle';
        scene.petCat(cat);
        await new Promise(resolve => setTimeout(resolve, 410));
      }
    }
    const unique = [...new Set(played)];
    const call = unique[4], samples = call.getChannelData(0);
    const peak = (from: number, to: number) => samples
      .subarray(Math.round(from * call.sampleRate), Math.round(to * call.sampleRate))
      .reduce((max, x) => Math.max(max, Math.abs(x)), 0);
    return {
      order: played.map(buffer => unique.indexOf(buffer)),
      durations: unique.map(buffer => Math.round(1000 * buffer.duration)),
      calls: [peak(0, 0.74), peak(0.83, 1.7), peak(1.8, 2.72)],
      pauses: [peak(0.75, 0.82), peak(1.71, 1.79)],
      pitches,
    };
  });
  // The kitten cycles 06–09. Baker and pâtissier use 14 at their own pitches.
  expect(clips.order).toEqual([0, 1, 2, 3, 0, 4, 4]);
  expect(clips.durations).toEqual([290, 560, 500, 360, 2720]);
  expect(Math.min(...clips.calls)).toBeGreaterThan(0.1);
  expect(Math.max(...clips.calls)).toBeLessThan(0.5);
  expect(Math.max(...clips.pauses)).toBeLessThan(0.01);
  expect(clips.pitches).toEqual([6, 6, 6, 6, 6, -1, 3]);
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

test('an empty belt stays silent and each bite repeats the same yum', async ({ page }) => {
  const { counts, pitches } = await page.evaluate(() => {
    const scene = window.__mc!.debug!.scene() as Cafe;
    const cat = scene.roamers[0];
    cat.mode = 'eat';
    scene.beltMacarons = [];
    const pitches: number[] = [];
    const initial = new WeakMap<AudioParam, number>();
    const set = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, time) {
      if (!initial.has(this)) initial.set(this, value);
      return set.call(this, value, time);
    };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (time) {
      if (this.type === 'custom') pitches.push(initial.get(this.frequency)!);
      start.call(this, time);
    };
    scene.eatOnce(cat);
    const counts = [pitches.length];
    for (let i = 0; i < 2; i++) {
      const sprite = scene.add.image(0, cat.sprite.y - 6 * scene.roamerScale(), 'mac_shelf_pink');
      scene.beltMacarons.push({ sprite, color: 'pink', seg: 2, t: 0.25 });
      for (let bite = 0; bite < 3; bite++) {
        scene.eatOnce(cat, bite);
        counts.push(pitches.length);
      }
    }
    return { counts, pitches };
  });
  expect(counts).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(pitches[0]).toBeGreaterThan(0);
  expect(new Set(pitches).size).toBe(1);
});

test('crumbs stay silent through a full snack, interruption and mute', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { ctrl, debug } = window.__mc!;
    const scene = debug!.scene() as Cafe;
    ctrl.pause(); // Keep achievement tones out of the recording while Phaser animates.
    ctrl.state.gens = { kitten: 1 };
    scene.rebuildRoamers();
    const cat = scene.roamers[0], events: string[] = [];
    const tone = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (time) {
      events.push(this.type === 'custom' ? 'yum' : this.type);
      tone.call(this, time);
    };
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      events.push('clip ' + Math.round(this.buffer!.duration * 1000));
      play.apply(this, args);
    };
    const scatter = scene.scatterCrumbs;
    scene.scatterCrumbs = (sp, flavour, bite) => {
      if (sp === cat.sprite) events.push('crumbs ' + bite);
      scatter.call(scene, sp, flavour, bite);
    };
    const wait = (ms: number) => new Promise<void>(resolve => scene.time.delayedCall(ms, () => resolve()));
    const results: string[][] = [];
    for (const mode of ['full', 'mute', 'custom', 'interrupt', 'master']) {
      const sound = mode === 'mute' ? 'mute' : mode === 'custom' ? 'yowl' : 'yum';
      localStorage.setItem('meowcaron.studio.v1', JSON.stringify({
        version: 1, overrides: { [cat.gen + '.snack']: { sound, pitch: 0, volume: 80 } },
      }));
      const sweet = { sprite: scene.add.image(0, 0, 'mac_shelf_pink'), color: 'pink', seg: 2, t: 0.25 };
      scene.beltMacarons.unshift(sweet);
      scene.updateBelt(0);
      const s = scene.roamerScale();
      cat.sprite.setPosition(sweet.sprite.x - 8*s, sweet.sprite.y + 6*s);
      cat.mode = 'eat'; cat.timer = 5; cat.napAcc = 1;
      await wait(180);
      if (mode === 'interrupt') scene.petCat(cat);
      if (mode === 'master') ctrl.toggleSound();
      await wait(560);
      results.push(events.splice(0));
    }
    const downloads = performance.getEntriesByType('resource').filter(r => r.name.includes('macaron-bites'));
    return { results, downloads: downloads.length };
  });
  // Each yum uses one voiced oscillator and its soft sine hum. No extra knocks or shell samples.
  const [full, muted, custom, interrupted, master] = result.results;
  const crumbs = ['crumbs 0', 'crumbs 1', 'crumbs 2'];
  expect(full).toEqual(crumbs.flatMap(crumb => ['yum', 'sine', crumb]));
  expect(muted).toEqual(crumbs);
  expect(custom.filter(e => e.startsWith('clip'))).toEqual(['clip 1350']);
  expect(custom.filter(e => !e.startsWith('clip'))).toEqual(crumbs);
  // Petting can trigger a separate caught reaction.
  expect(interrupted.filter(e => !e.startsWith('clip'))).toEqual(['yum', 'sine', 'crumbs 0']);
  expect(master).toEqual(['yum', 'sine', ...crumbs]);
  expect(result.downloads).toBe(0);
});
