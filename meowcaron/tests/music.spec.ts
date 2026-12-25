import { expect, test, type Page } from '@playwright/test';

async function openShop(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('meowcaron.save.v1')) return;
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, sound: true, gens: { influencer: 1, rainbow: 1, deity: 1, timecat: 1, cosmic: 1 }, lastTick: Date.now(),
      tutorial: ['pat', 'earn', 'hire', 'customer', 'wake', 'pet', 'influencer'],
    }));
  });
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.hero);
  // Observe actual decoded sources and their gains, including fades and resumes.
  return page.evaluateHandle(() => {
    // Trace the requested MP3 through decoding. Preloading a track doesn't count as playing it.
    const names = new WeakMap<ArrayBuffer | AudioBuffer, string>();
    const read = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this);
      const name = this.url.match(/\/(\w+)(?:-[\w-]+)?\.mp3$/)?.[1];
      if (name) names.set(bytes, name);
      return bytes;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = async function (bytes, ...callbacks) {
      const buffer = await decode.call(this, bytes, ...callbacks);
      const name = names.get(bytes);
      if (name) names.set(buffer, name);
      return buffer;
    };
    const loops: number[] = [], cues: { name: string; duration: number; gain: AudioParam }[] = [];
    const gains = new WeakMap<AudioBufferSourceNode, AudioParam>();
    let bed: AudioParam | undefined;
    const connect = AudioBufferSourceNode.prototype.connect;
    AudioBufferSourceNode.prototype.connect = function (this: AudioBufferSourceNode, ...args: any[]) {
      if (args[0] instanceof GainNode) gains.set(this, args[0].gain);
      return Reflect.apply(connect, this, args);
    } as typeof connect;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const name = this.buffer && names.get(this.buffer), gain = gains.get(this);
      if (name && gain && this.buffer) {
        if (this.loop) { bed = gain; loops.push(args[1] ?? 0); }
        else cues.push({ name, duration: this.buffer.duration, gain });
      }
      start.apply(this, args);
    };
    return () => ({
      loops, cafe: bed?.value ?? 0,
      cues: cues.map(({ name, duration, gain }) => ({ name, duration, level: gain.value })),
    });
  });
}

async function activate(page: Page, gen: string) {
  await page.evaluate(id => {
    const {ctrl, debug} = window.__mc!;
    const scene = debug!.scene() as {roamers: {gen:string}[]; triggerAbility(cat: {gen:string}): boolean};
    const cat = scene.roamers.find(c => c.gen === id)!;
    ctrl.state.abilityReadyAt[id] = 0;
    if (!scene.triggerAbility(cat) || scene.triggerAbility(cat)) throw Error('Expected one activation of ' + id);
  }, gen);
}

test('loop starts on interaction, ducks for an actual charged post and comes back once', async ({ page }) => {
  const trace = await openShop(page);
  const sample = () => trace.evaluate(probe => probe());
  expect((await sample()).loops).toEqual([]);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sample()).cafe).toBeGreaterThan(0.30);
  await page.evaluate(() => window.__mc!.ctrl.customerPost('cat', 'Hello'));
  expect((await sample()).cues).toEqual([]);
  await activate(page, 'influencer');
  await expect.poll(async () => (await sample()).cues.map(c => c.name)).toEqual(['Flash']);
  await expect.poll(async () => (await sample()).cafe).toBeLessThan(0.001);
  const during = await sample();
  expect(during.cues[0].level).toBeGreaterThan(0);
  expect(during.cues[0].duration).toBeCloseTo(4.52, 2);
  await expect.poll(async () => (await sample()).cafe, {timeout:9000}).toBeGreaterThan(0.30);
  expect((await sample()).loops).toEqual([0]);
});

test('charged blessing, stardust and time warp take turns over one guitar loop', async ({ page }) => {
  const trace = await openShop(page);
  const sample = () => trace.evaluate(probe => probe());
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sample()).cafe).toBeGreaterThan(0.30);
  for (const [cat, track] of [['deity', 'Halo'], ['cosmic', 'Stardust'], ['timecat', 'Clockwork']]) {
    await activate(page, cat);
    await expect.poll(async () => (await sample()).cues.filter(c => c.level > 0.001).map(c => c.name)).toEqual([track]);
    await expect.poll(async () => (await sample()).cafe).toBeLessThan(0.001);
  }
  // The delayed star reward must not restart Stardust over the newer cue.
  await page.waitForFunction(() => window.__mc!.ctrl.state.starFragments === 1);
  await expect.poll(async () => (await sample()).cafe, {timeout: 12000}).toBeGreaterThan(0.30);
  const after = await sample();
  expect(after.cues.map(c => c.name)).toEqual(['Halo', 'Stardust', 'Clockwork']);
  expect(after.loops).toEqual([0]);
});

test('only the pat that starts the blessing lowers the meow by 9 dB', async ({ page }) => {
  const trace = await openShop(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => trace.evaluate(read => read().cafe)).toBeGreaterThan(0.3);
  const calls = await page.evaluateHandle(() => {
    const { ctrl, debug } = window.__mc!;
    type Cat = { gen: string; mode: string; spot: string | null };
    const scene = debug!.scene() as Phaser.Scene & { roamers: Cat[]; petCat(cat: Cat): void };
    scene.scene.pause();
    const cat = scene.roamers.find(c => c.gen === 'deity')!;
    ctrl.state.abilityReadyAt.deity = 0;
    const amplitudes: number[] = [];
    const levels = new WeakMap<AudioParam, number>();
    const ramp = AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime = function(value, time) {
      if (value > 0) levels.set(this, value);
      return ramp.call(this, value, time);
    };
    const connect = AudioBufferSourceNode.prototype.connect;
    AudioBufferSourceNode.prototype.connect = function(this: AudioBufferSourceNode, ...args: any[]) {
      // Voice samples have an attack ramp. The backing loop and the music cue do not.
      if (!this.loop && args[0] instanceof GainNode) {
        const attack = levels.get(args[0].gain);
        if (attack !== undefined) amplitudes.push(attack);
      }
      return Reflect.apply(connect, this, args);
    } as typeof connect;
    return (pet = false) => {
      if (pet) { cat.mode = 'idle'; cat.spot = null; scene.petCat(cat); }
      return amplitudes;
    };
  });
  await calls.evaluate(read => read(true));
  await expect.poll(() => calls.evaluate(read => read().length)).toBe(1);
  await page.waitForTimeout(410); // Wait out the shared 385 ms pet throttle.
  await calls.evaluate(read => read(true));
  await expect.poll(() => calls.evaluate(read => read().length)).toBe(2);
  const [charged, normal] = await calls.evaluate(read => read());
  expect(20 * Math.log10(charged / normal)).toBeCloseTo(-9, 2);
  expect(await trace.evaluate(read => read().cues.map(c => c.name))).toEqual(['Halo']);
});

test('music toggle persists independently, rainbow supersedes a post', async ({ page }) => {
  const trace = await openShop(page);
  const sample = () => trace.evaluate(probe => probe());
  await page.locator('#btn-settings').click();
  await expect.poll(async () => (await sample()).cafe).toBeGreaterThan(0.30);
  await page.evaluate(() => window.__mc!.ctrl.postPhoto('oven','Test'));
  await expect.poll(async () => (await sample()).cues[0]?.level).toBeGreaterThan(0);
  await page.evaluate(() => window.__mc!.ctrl.rainbow());
  await expect.poll(async () => (await sample()).cues[0].level).toBeLessThan(0.001);
  expect((await sample()).cafe).toBeLessThan(0.01);
  const music = page.locator('#btn-music-switch'), master = page.locator('#btn-sound-switch');
  await music.click();
  await expect(music).toHaveAttribute('aria-pressed','false');
  await expect(master).toHaveAttribute('aria-pressed','true');
  await page.reload();
  await page.waitForFunction(() => !!window.__mc?.hero);
  await page.locator('#btn-settings').click();
  await expect(music).toHaveAttribute('aria-pressed','false');
  await activate(page, 'deity');
  await master.click();
  await expect(music).toBeDisabled();
  await master.click();
  await expect(music).toHaveAttribute('aria-pressed','false');
  expect(await page.evaluate(() => performance.getEntriesByType('resource').some(e => e.name.endsWith('.mp3')))).toBe(false);
  await music.click();
  await expect(music).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(() => window.__mc!.ctrl.state.music)).toBe(true);
});

test('a reward break pauses and resumes the guitar at the same position', async ({ page }) => {
  const trace = await openShop(page);
  const sample = () => trace.evaluate(probe => probe());
  await page.locator('#btn-settings').click();
  await expect.poll(async () => (await sample()).cafe).toBeGreaterThan(0.30);
  await page.evaluate(() => { void window.__mc!.ctrl.startRush(); });
  await expect.poll(async () => (await sample()).cafe).toBeLessThan(0.001);
  await expect.poll(async () => (await sample()).cafe).toBeGreaterThan(0.30);
  const {loops} = await sample();
  expect(loops).toHaveLength(2);
  expect(loops[1]).toBeGreaterThan(0);
});
