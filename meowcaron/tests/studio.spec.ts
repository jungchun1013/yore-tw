import { expect, test, type Page } from '@playwright/test';

const studioKey = 'meowcaron.studio.v1';
type Cat = { gen: string; mode: string; spot: string | null };
type Cafe = Phaser.Scene & { roamers: Cat[]; petCat(cat: Cat): void };

test.beforeEach(async ({ page }, info) => {
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    if (location.pathname !== '/') return;
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, gens: { manager: 1, kitten: 1 }, sound: true, music: false, lastTick: Date.now(),
      tutorial: ['pat', 'earn', 'hire', 'pet', 'wake', 'customer'],
    }));
  });
});

async function selectManager(page: Page) {
  await page.locator('[data-cat="manager"]').click();
  await page.locator('[data-cue="pet"]').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

// Exercise the same scene actions as a player. Check the decoded clip and pitch at playback.
async function playInShop(page: Page, cues: ('pet' | 'counter')[]) {
  await page.goto('/');
  await page.waitForFunction(() => (window.__mc?.debug?.scene() as Cafe)?.roamers.some(c => c.gen === 'manager'));
  return page.evaluate(async sequence => {
    const scene = window.__mc!.debug!.scene() as Cafe;
    scene.scene.pause();
    const manager = scene.roamers.find(c => c.gen === 'manager')!;
    const played: number[][] = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      played.push([Math.round(this.buffer!.duration * 1000), Math.round(12 * Math.log2(this.playbackRate.value))]);
      start.apply(this, args);
    };
    try {
      for (const cue of sequence) {
        manager.mode = cue === 'pet' ? 'idle' : 'rest';
        manager.spot = cue === 'pet' ? null : 'counter1';
        scene.petCat(manager);
        await new Promise(resolve => setTimeout(resolve, 430));
      }
      return played;
    } finally {
      AudioBufferSourceNode.prototype.start = start;
    }
  }, cues);
}

test('preview is separate from assignment, and pitch, volume and mute survive navigation', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.debug);
  await page.locator('#btn-settings').click();
  await expect(page.locator('#btn-studio')).toHaveAttribute('href', /studio\.html/);
  await page.goto('/studio.html');
  await selectManager(page);
  const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').overrides ?? {}, studioKey);
  const before = await saved();
  await page.locator('[data-play="curious"]').click();
  expect(await saved()).toEqual(before);
  await page.locator('[data-assign="curious"]').click();
  await page.locator('#pitch').fill('-3');
  await page.locator('#volume').fill('50');
  await page.locator('[data-cue="counter"]').click();
  await page.locator('[data-assign="mute"]').click();
  await page.reload();
  await selectManager(page);
  await expect(page.locator('#pitch')).toHaveValue('-3');
  await expect(page.locator('#volume')).toHaveValue('50');
  expect((await saved())['manager.pet']).toMatchObject({ sound: 'curious', pitch: -3, volume: 50 });
  expect(await playInShop(page, ['pet', 'counter'])).toEqual([[400, -3]]);

  await page.goto('/studio.html?lang=en');
  await selectManager(page);
  await page.locator('#reset-cue').click();
  expect(await playInShop(page, ['pet', 'counter'])).toEqual([[600, -6]]);
});

test('unmuting restores the chosen aow and mix after a reload', async ({ page }) => {
  await page.goto('/studio.html');
  await selectManager(page);
  await page.locator('[data-assign="aow"]').click();
  await page.locator('#pitch').fill('2');
  await page.locator('#volume').fill('55');
  await page.locator('#silence').click();
  await page.reload();
  await selectManager(page);
  await expect(page.locator('#silence')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#silence').click();
  await expect(page.locator('[data-assign="aow"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#pitch')).toHaveValue('2');
  await expect(page.locator('#volume')).toHaveValue('55');
});

test('assigning kitten rotation to a manager preserves the manager register', async ({ page }) => {
  await page.goto('/studio.html');
  await selectManager(page);
  await page.locator('[data-assign="rotate"]').click();
  expect(await playInShop(page, ['pet', 'pet', 'pet', 'pet', 'pet'])).toEqual([
    [290, -6], [560, -6], [500, -6], [360, -6], [290, -6],
  ]);
});

test('each cat has a snack default and resetting an override restores that cat’s sound', async ({ page }) => {
  await page.goto('/studio.html');
  await page.locator('[data-cue="snack"]').click();
  const defaults = {
    yum: ['kitten', 'courier', 'influencer', 'deity', 'cosmic', 'rainbow'],
    nibble: ['apprentice', 'baker', 'patissier', 'timecat', 'manager'],
  };
  for (const [sound, cats] of Object.entries(defaults)) {
    for (const cat of cats) {
      await page.locator(`[data-cat="${cat}"]`).click();
      await expect(page.locator(`[data-assign="${sound}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
  }
  await page.locator('[data-cat="manager"]').click();
  await page.locator('[data-assign="yum"]').click();
  await page.reload();
  await selectManager(page);
  await page.locator('[data-cue="snack"]').click();
  await expect(page.locator('[data-assign="yum"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#reset-cue').click();
  await expect(page.locator('[data-assign="nibble"]')).toHaveAttribute('aria-pressed', 'true');
});

test('snack preview plays only three yums or a single custom call', async ({ page }) => {
  await page.goto('/studio.html');
  await selectManager(page);
  await page.locator('[data-cue="snack"]').click();
  await expect(page.locator('#hint')).not.toContainText(/脆響|crunch/i);
  const saved = () => page.evaluate(key => localStorage.getItem(key), studioKey);
  const before = await saved();

  // The studio schedules the whole snack at once. Measure the audio clock, not click latency.
  const probe = await page.evaluateHandle(() => {
    const yums: { time: number; pitch: number }[] = [];
    const oscillators: string[] = [], calls: number[] = [];
    const initial = new WeakMap<AudioParam, number>();
    const set = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, when) {
      if (!initial.has(this)) initial.set(this, value);
      return set.call(this, value, when);
    };
    const tone = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when = 0) {
      oscillators.push(this.type);
      if (this.type === 'custom') yums.push({ time: when, pitch: initial.get(this.frequency) ?? this.frequency.value });
      tone.call(this, when);
    };
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      calls.push(Math.round(this.buffer!.duration * 1000));
      play.apply(this, args);
    };
    return { yums, oscillators, calls };
  });

  await page.locator('[data-play="yum"]').click();
  await expect.poll(() => probe.evaluate(p => p.yums.length)).toBe(3);
  const { yums, oscillators, calls } = await probe.jsonValue();
  expect(yums[0].pitch).toBeGreaterThan(0);
  expect(new Set(yums.map(y => y.pitch)).size).toBe(1);
  expect(yums.map(y => Math.round((y.time - yums[0].time) * 1000))).toEqual([0, 215, 465]);
  expect(oscillators).toEqual(['custom', 'sine', 'custom', 'sine', 'custom', 'sine']);
  expect(calls).toEqual([]);

  await page.locator('[data-play="yowl"]').click();
  await expect.poll(() => probe.evaluate(p => p.calls)).toEqual([1350]);
  expect((await probe.jsonValue()).oscillators).toEqual(oscillators);
  expect(await page.evaluate(() => performance.getEntriesByType('resource').some(e => e.name.includes('macaron-bites')))).toBe(false);
  await expect(page.locator('[data-play="yum"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-play="yowl"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#listen').click();
  await expect(page.locator('[data-play][aria-pressed="true"], #listen[aria-pressed="true"]')).toHaveCount(0);
  expect(await saved()).toBe(before);
});

test('assigned nibble replaces yum with three bites lowered by 6 dB in preview and game', async ({ page }) => {
  function traceSnack() {
    const clips = new Set<AudioBuffer>();
    const times: number[] = [], slices: number[][] = [], tones: string[] = [];
    const gains: number[] = [];
    const connect = AudioBufferSourceNode.prototype.connect;
    AudioBufferSourceNode.prototype.connect = function (this: AudioBufferSourceNode, ...args: unknown[]) {
      if (args[0] instanceof GainNode) gains.push(args[0].gain.value);
      return Reflect.apply(connect, this, args);
    } as typeof connect;
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const [when = 0, offset = 0, duration = 0] = args;
      clips.add(this.buffer!);
      times.push(when);
      slices.push([offset, duration]);
      play.apply(this, args);
    };
    const tone = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      tones.push(this.type);
      tone.call(this, when);
    };
    return () => ({
      clips: clips.size, slices, tones, gains, starts: times.map(t => Math.round((t - times[0]) * 1000)),
    });
  }
  const expected = {
    clips: 1, slices: [[0, 0.5], [0.5, 0.5], [1, 0.5]], tones: [],
    gains: Array(3).fill(expect.closeTo(0.58 * 0.8 * 10 ** (-6 / 20), 5)),
  };
  await page.goto('/studio.html');
  await page.locator('[data-cat="kitten"]').click();
  const row = page.locator('[data-sound="nibble"]');
  await expect(row).toBeHidden();
  await page.locator('[data-cue="snack"]').click();
  await expect(row).toBeVisible();
  const preview = await page.evaluateHandle(traceSnack);
  await row.locator('[data-play="nibble"]').click();
  await expect.poll(() => preview.evaluate(read => read())).toEqual({ ...expected, starts: [0, 215, 465] });
  await row.locator('[data-assign="nibble"]').click();
  const overrides = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).overrides, studioKey);
  expect(overrides).toEqual({ 'kitten.snack': expect.objectContaining({ sound: 'nibble' }) });

  await page.goto('/');
  await page.waitForFunction(() => (window.__mc?.debug?.scene() as Cafe)?.roamers.some(c => c.gen === 'kitten'));
  const bite = await page.evaluateHandle(() => {
    const scene = window.__mc!.debug!.scene() as Cafe & {
      roamerScale(): number;
      beltMacarons: { sprite: Phaser.GameObjects.Image; color: string; seg: number; t: number }[];
      eatOnce(cat: Cat, bite: number): void;
    };
    scene.scene.pause();
    const cat = scene.roamers.find(c => c.gen === 'kitten')! as Cat & { sprite: Phaser.GameObjects.Image };
    cat.mode = 'eat';
    const sprite = scene.add.image(0, cat.sprite.y - 6 * scene.roamerScale(), 'mac_shelf_pink');
    scene.beltMacarons.unshift({ sprite, color: 'pink', seg: 2, t: 0.25 });
    return (i: number) => scene.eatOnce(cat, i);
  });
  const game = await page.evaluateHandle(traceSnack);
  for (let i = 0; i < 3; ++i) {
    await bite.evaluate((eat, index) => eat(index), i);
    await expect.poll(() => game.evaluate(read => read().slices)).toEqual(expected.slices.slice(0, i + 1));
  }
  expect(await game.evaluate(read => read())).toMatchObject(expected);
});

test('three nibbles flow together and fade to silence across the pitch slider', async ({ page }) => {
  for (const pitch of [8, 0, -8]) {
    await page.goto('/studio.html');
    await page.locator('[data-cue="snack"]').click();
    await page.locator('#pitch').fill(String(pitch));
    // Render the studio's full playback graph, including its envelopes and scheduled stops.
    const capture = await page.evaluateHandle(() => {
      const ctx = new OfflineAudioContext(1, 28800, 24000);
      ctx.resume = async () => {}; // Only startRendering should start this clock.
      Object.assign(window, { AudioContext: function () { return ctx; } });
      const rates: number[] = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        rates.push(this.playbackRate.value);
        start.apply(this, args);
      };
      return { ctx, rates };
    });
    await page.locator('[data-play="nibble"]').click();
    await expect.poll(() => capture.evaluate(c => c.rates)).toEqual(Array(3).fill(expect.closeTo(2 ** (pitch / 12), 4)));
    const rms = await capture.evaluate(async ({ ctx }) => {
      const samples = (await ctx.startRendering()).getChannelData(0);
      const step = ctx.sampleRate / 100; // 10 ms
      return Array.from({ length: samples.length / step }, (_, i) => {
        const block = samples.subarray(i * step, (i + 1) * step);
        return Math.sqrt(block.reduce((sum, x) => sum + x * x, 0) / step);
      });
    });
    const peak = Math.max(...rms);
    const audible = rms.map((x, i) => x > peak * 0.02 ? i : -1).filter(i => i >= 0);
    const gaps = audible.slice(1).map((frame, i) => frame - audible[i] - 1);
    expect(audible[0], `onset at pitch ${pitch}`).toBeLessThan(10);
    expect(audible[audible.length - 1], `third bite at pitch ${pitch}`).toBeGreaterThan(60);
    expect(Math.max(...gaps), `quiet frames at pitch ${pitch}`).toBeLessThan(7);
    const end = rms.map(x => x > peak * 0.001).lastIndexOf(true);
    expect(end, `trailing silence at pitch ${pitch}`).toBeLessThan(rms.length - 15);
    expect(Math.max(...rms.slice(end - 1, end + 1)), `fade at pitch ${pitch}`).toBeLessThan(peak * 0.15);
  }
});

test('unreadable or retired sound settings fall back to the normal call', async ({ page }) => {
  await page.goto('/studio.html');
  const retired = { sound: 'purr', pitch: 3, volume: 80 };
  for (const raw of ['{', JSON.stringify({ version: 1, overrides: { 'manager.pet': retired } })]) {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [studioKey, raw]);
    expect(await playInShop(page, ['pet'])).toEqual([[600, -6]]);
  }
});
