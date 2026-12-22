import { test, expect } from '@playwright/test';
import { PALETTE } from '../../src/content/palette';
import { room } from '../../src/game/shopPalette';

test('shop details use the finer grid while cats keep the original 24px frame', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.hero);
  const review = await page.evaluate(() => {
    const { sprites: s, content } = window.__mc!;
    const toys = ['yarn', 'mouse', 'fish', 'wand'].map(name => s.toyCanvas(name));
    const tools = ['mixer', 'piping', 'oven', 'box'].flatMap(name =>
      [0, 1, 2, 3].map(tier => s.propPreview(name, tier, 2)));
    const cats = content.CATS.map(c => s.catCanvas(c.coat, c.accessory));
    const tails = cats.map(cat => {
      const pixels = cat.getContext('2d')!.getImageData(18, 0, 6, 24).data;
      return pixels.filter((_, i) => i % 4 === 3).join();
    });
    return {
      cats: cats.every(c => c.width === 24 && c.height === 24),
      tails: new Set(tails).size,
      toys: toys.every(c => c.width === 24 && c.height === 24),
      tools: tools.every(c => c.width === 44 && c.height === 48),
      uniqueTools: new Set(tools.map(c => c.toDataURL())).size,
      uniqueToys: new Set(toys.map(c => c.toDataURL())).size,
      belt: s.beltCanvas().width, sack: s.sackCanvas().width,
    };
  });
  expect(review).toMatchObject({ cats: true, toys: true, tools: true, uniqueTools: 16, uniqueToys: 4, belt: 16, sack: 42 });
  expect(review.tails).toBeGreaterThanOrEqual(6);
});

test('each packaging upgrade adds one design to the right of the loose macarons', async ({ page }, info) => {
  const phones = [{ width: 320, height: 568 }, { width: 390, height: 844 }];
  if (info.project.name === 'mobile') await page.setViewportSize(phones[0]);
  await page.addInitScript(() => {
    localStorage.setItem('meowcaron.save.v1', JSON.stringify({
      version: 1, macarons: 1e14, totalEarned: 1e14, allTimeEarned: 1e14,
      gens: { kitten: 3 }, upgrades: [], lastTick: Date.now(),
      tutorial: ['pat', 'hire', 'wake', 'pet', 'customer'],
    }));
  });
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.hero);
  const checkShelf = async (tier: number) => {
    await expect.poll(() => page.evaluate(() => {
      const shelf = window.__mc!.debug!.scene() as {
        scale: Phaser.Scale.ScaleManager;
        shelfLayer: Phaser.GameObjects.Container;
        display: { x: number; y: number; w: number; h: number };
      };
      if (shelf.scale.width !== document.querySelector('#game')!.clientWidth) return 'resizing';
      const { x, y, w, h } = shelf.display;
      const stock = shelf.shelfLayer.list as Phaser.GameObjects.Image[];
      let end = x;
      const boxes: number[] = [];
      let widestSweet = 0, tallestSweet = 0;
      for (const item of stock) {
        const { left, right, top, bottom } = item.getBounds();
        if (left <= end || right > x + w || top < y || bottom > y + h) return 'overlap or overflow';
        end = right;
        const name = item.texture.key;
        // Measure visible art at its shelf scale, excluding transparent canvas padding.
        const canvas = item.texture.getSourceImage() as HTMLCanvasElement;
        const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let minX = canvas.width, maxX = -1, minY = canvas.height, maxY = -1;
        for (let i = 0; i < pixels.length / 4; i++) {
          if (!pixels[i * 4 + 3]) continue;
          const col = i % canvas.width, row = Math.floor(i / canvas.width);
          minX = Math.min(minX, col); maxX = Math.max(maxX, col);
          minY = Math.min(minY, row); maxY = Math.max(maxY, row);
        }
        const width = (maxX - minX + 1) * item.scaleX;
        const height = (maxY - minY + 1) * item.scaleY;
        if (width <= 0 || height <= 0) return 'empty sprite ' + name;
        if (name.startsWith('mac_') && !boxes.length) {
          if (Math.abs(width * 7 - height * 8) > 0.001) return { distorted: name, width, height };
          widestSweet = Math.max(widestSweet, width);
          tallestSweet = Math.max(tallestSweet, height);
        } else if (name.startsWith('gift_t')) {
          if (widestSweet > width * 0.8 || tallestSweet > height) {
            return { undersized: name, width, height, widestSweet, tallestSweet };
          }
          boxes.push(Number(name[6]));
        } else return 'unexpected stock order';
      }
      return { loose: widestSweet > 0, boxes };
    }), { timeout: 18000 }).toEqual({ loose: true, boxes: [0, 1, 2, 3].slice(0, tier + 1) });
  };
  for (let tier = 0; tier <= 3; tier++) {
    if (tier) expect(await page.evaluate(t => window.__mc!.ctrl.buyUpgrade('equip_box_t' + t), tier)).toBe(true);
    await checkShelf(tier);
    if (info.project.name === 'mobile') {
      // Only resize after the delivery so layout changes cannot interrupt the cat.
      await page.setViewportSize(phones[(tier + 1) % 2]);
      await checkShelf(tier);
    }
  }
});

/** Visual review of the complete object set at an integer scale. */
test('redrawn furniture and conveyor review', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.waitForFunction(() => !!window.__mc?.hero);
  const art = await page.evaluate(({ shop, doughPink }) => {
    const s = window.__mc!.sprites;
    const house = s.furnitureCanvas('cathouse', 4), mixer = s.propCanvas('mixer', 0, 4);
    const paw = s.patCanvas('click1'); const pixels = paw.getContext('2d')!.getImageData(0, 0, paw.width, paw.height).data;
    const remaining = new Set<number>();
    for (let i = 0; i < paw.width * paw.height; i++) if (pixels[i * 4 + 3] > 0) remaining.add(i);
    let pads = 0;
    while (remaining.size) {
      const first = remaining.values().next().value!; const queue = [first]; remaining.delete(first); pads++;
      while (queue.length) {
        const p = queue.pop()!;
        for (const n of [p - paw.width, p + paw.width, ...(p % paw.width ? [p - 1] : []), ...(p % paw.width < paw.width - 1 ? [p + 1] : [])]) if (remaining.delete(n)) queue.push(n);
      }
    }
    const basket = s.furnitureCanvas('basket');
    const scene = window.__mc!.debug!.scene() as {
      textures: { get(key: string): { getSourceImage(): HTMLCanvasElement } };
      belts: Phaser.GameObjects.TileSprite[];
      beltTurns: Phaser.GameObjects.Image[];
      beltH: number;
    };
    const full = scene.textures.get('furn_basket').getSourceImage();
    const front = scene.textures.get('furn_basket_front').getSourceImage();
    const rimTop = 10 * 4, split = 13 * 4;
    const face = front.getContext('2d')!;
    const upper = face.getImageData(0, 0, front.width, rimTop).data;
    // A horizontal line through the opening only touches the near lip at the ends.
    const arc = face.getImageData(0, 11*4, front.width, 1).data;
    const curved = arc[4*4+3] === 255 && arc[(front.width-5)*4+3] === 255 && arc[front.width/2*4+3] === 0;
    const lower = front.getContext('2d')!.getImageData(0, split, front.width, front.height - split).data;
    const expected = full.getContext('2d')!.getImageData(0, split, full.width, full.height - split).data;
    const cutouts: string[] = [];
    for (const name of ['cushion_round', 'bed']) {
      const disc = s.furnitureCanvas(name, 2);
      const data = disc.getContext('2d')!.getImageData(0, 0, disc.width, disc.height).data;
      for (let y = 0; y < disc.height; y++) {
        const row = Array.from({ length: disc.width }, (_, x) => data[(y*disc.width+x)*4+3] ? 'x' : '.').join('');
        if (!/^\.*x+\.*$/.test(row)) cutouts.push(name + ':' + y);
      }
    }
    // A palette may grow as materials gain detail. Reject blended pixels and stray inks.
    const palette = new Set(Object.values(shop));
    const issues: string[] = [];
    const inspect = (name: string, canvas: HTMLCanvasElement) => {
      const { width, height } = canvas;
      const data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
      const colors = new Set<number>();
      const widths = Array<number>(height).fill(0);
      for (let i = 0; i < data.length; i += 4) {
        if (!data[i+3]) continue;
        const color = data[i]*65536 + data[i+1]*256 + data[i+2];
        if (data[i+3] !== 255 || color === 0x5a4038 ||
            (!palette.has(color) && !(name === 'dough' && color === doughPink))) {
          issues.push(`${name} at ${i/4%width},${Math.floor(i/4/width)} #${color.toString(16)} alpha ${data[i+3]}`);
          break;
        }
        widths[Math.floor(i/4/width)]++;
        colors.add(color);
      }
      if (!colors.size) issues.push(name + ' is empty');
      return { colors, widths, width };
    };
    for (const item of window.__mc!.content.FURNITURE_ITEMS) {
      const { colors, widths, width } = inspect(item.sprite, s.furniturePreview(item.sprite, 2));
      // The top platform has a lit face and a continuous side wall at both ends.
      if (item.sprite === 'cattree') {
        if (![shop.porcelain, shop.oat, shop.oatSide, shop.oatShade].every(c => colors.has(c)))
          issues.push('missing light or shade on the cat tree');
        if (widths.slice(0, 16).filter(w => w === width).length < 3) issues.push('thin top platform');
      }
      if (item.sprite === 'cathouse' && !widths.includes(width)) issues.push('uneven roof eaves');
    }
    for (const name of ['yarn', 'mouse', 'fish', 'wand']) inspect(name, s.toyCanvas(name));
    for (const name of ['mixer', 'piping', 'oven', 'box']) {
      for (let t = 0; t < 4; t++) inspect(name + t, s.propPreview(name, t, 2));
    }
    // Alternate fabrics can change the paint, but not the cut of the canvas.
    const silhouette = (c: HTMLCanvasElement) =>
      c.getContext('2d')!.getImageData(0,0,c.width,c.height).data.filter((_,i) => i%4===3);
    const pinkTent = silhouette(s.furnitureCanvas('tent',2));
    const sageTent = silhouette(s.furnitureCanvas('tent2',2));
    if (!pinkTent.every((v,i) => v===sageTent[i])) issues.push('tent silhouette mismatch');
    // The rainfly falls into distinct folds across the entrance. A straight
    // strip here can have the same silhouette as the draped fabric.
    for (const name of ['tent', 'tent2']) {
      const tent = s.furnitureCanvas(name, 2);
      const cloth = tent.getContext('2d')!.getImageData(14, 24, 24, 9).data;
      const shadow = name === 'tent' ? shop.fabricShade : shop.leafShade;
      const hem = name === 'tent' ? shop.fabricEdge : shop.leafEdge;
      const drops = Array.from({length:24}, (_, x) => {
        for (let y = 8; y >= 0; y--) {
          const p = (y*24+x)*4;
          const ink = cloth[p]*65536+cloth[p+1]*256+cloth[p+2];
          if (ink === shadow || ink === hem) return y;
        }
        return -1;
      });
      const valleys = drops.filter((d,i) => d < drops[i-1] && d < drops[i+1]);
      if (new Set(drops).size < 3 || !valleys.length) issues.push('flat rainfly on '+name);
    }
    const post = s.furnitureCanvas('scratcher',2);
    const silhouetteAt = (y: number) => post.getContext('2d')!.getImageData(0,y,post.width,1).data
      .filter((a,i) => i%4===3 && a>0).length;
    if (silhouetteAt(36) <= silhouetteAt(20)) issues.push('scratcher needs a wider foot');
    // Every row must be centred under the whisk or over the standalone base.
    const bowlInks = new Set([shop.mistShade,shop.mist,shop.mistLight]);
    for (const tier of [0,1,2,3]) {
      const mixer = s.propPreview('mixer',tier,2);
      const centre = (s.PROP_ANCHOR.mixer[tier]?.x ?? 11) * 2;
      const pixels = mixer.getContext('2d')!.getImageData(0,0,mixer.width,mixer.height).data;
      for (let y=30; y<42; y++) {
        const metal = Array.from({ length: mixer.width },(_,x) => {
          const p = 4*(y*mixer.width+x);
          return bowlInks.has(pixels[p]*65536+pixels[p+1]*256+pixels[p+2]);
        });
        if (!metal[centre] || metal.some((v,x) => v && !metal[2*centre-1-x])) {
          issues.push('asymmetric bowl '+tier+' at row '+y);
        }
      }
    }
    inspect('sack', s.sackCanvas());
    inspect('seat', s.seatCanvas());
    inspect('rope', s.ropeCanvas());
    inspect('dough', s.doughCanvas('pink'));
    const packages = [0, 1, 2, 3].map(t => {
      const box = s.packCanvas(t, 'pink');
      inspect('pack' + t, box);
      return box.toDataURL();
    });
    if (new Set(packages).size !== packages.length) issues.push('duplicate package');
    // From row five, paper can show through the pastry's transparent corners.
    for (const flavour of ['pink', 'mint', 'lemon', 'sky', 'lavender', 'peach', 'rose', 'pistachio']) {
      const loose = s.shelfMacaronCanvas(flavour);
      const sleeve = s.packCanvas(0, flavour);
      const left = (sleeve.width - loose.width) / 2;
      const boxed = sleeve.getContext('2d')!.getImageData(0, 0, sleeve.width, loose.height).data;
      // Reading outside the loose sprite gives transparent pixels on either side.
      const reference = loose.getContext('2d')!.getImageData(-left, 0, sleeve.width, loose.height).data;
      if (boxed.some((value, i) => {
        const pixel = Math.floor(i / 4);
        const paper = pixel >= 4 * sleeve.width && reference[pixel * 4 + 3] === 0;
        return !paper && value !== reference[i];
      })) issues.push('sleeve differs from loose macaron: ' + flavour);
    }
    const belt = inspect('belt', s.beltCanvas());
    const bend = inspect('turn', s.beltTurnCanvas());
    for (const surface of [belt, bend]) {
      if (![shop.tea, shop.teaEdge, shop.teaStitch].every(c => surface.colors.has(c))) issues.push('belt material');
    }
    // Each bend must cover its own belt segment, below the goods passing over it.
    const turns = scene.beltTurns.map((turn, i) => {
      const run = scene.belts[i+1];
      return turn.visible && turn.displayWidth === scene.beltH && turn.displayHeight === scene.beltH &&
        turn.depth > run.depth && turn.depth < run.depth + 1;
    });
    const mac = s.macaronCanvas('pink');
    const { widths, colors } = inspect('macaron', mac);
    const body = widths.filter(Boolean);
    const shell = Math.max(...body);
    // The case shows four rows of upper shell, one of cream and two of
    // lower shell. Check the actual filling, which sits below the midline.
    const centre = mac.getContext('2d')!.getImageData(8, 0, 1, mac.height).data;
    const creamRows = widths.flatMap((width, y) => {
      const i = y * 4;
      const color = centre[i] * 65536 + centre[i+1] * 256 + centre[i+2];
      return color === shop.cream ? [{ y, width }] : [];
    });
    if (shell !== 16 || body.length !== 14 || !colors.has(shop.cream) ||
        creamRows.length !== 2 || creamRows.some((row, i) => row.y !== 9 + i || row.width !== 14)) {
      issues.push('macaron should retain the 8:7 display-case silhouette and recessed cream');
    }
    return { house: [house.width, house.height], mixer: [mixer.width, mixer.height], pads,
      basket: [basket.width, basket.height],
      basketFront: curved && upper.every(v => v === 0) && lower.every((v, i) => v === expected[i]),
      cutouts, issues, turns, macaron: [mac.width, mac.height],
    };
  }, { shop: room, doughPink: parseInt(PALETTE.pink.fill.slice(1), 16) });
  expect(art).toEqual({ house: [136, 120], mixer: [88, 96], pads: 5, basket: [24, 20], basketFront: true,
    cutouts: [], issues: [], turns: [true, true], macaron: [16, 16] });
  await page.evaluate(() => {
    const s = window.__mc!.sprites;
    const root = document.createElement('div'); root.id = 'objects-review';
    root.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#FFF7F0;padding:24px;color:#5A4038;font:16px sans-serif';
    for (const [title, names] of [
      ['家具', ['cushion_round', 'scratcher', 'cattree', 'basket', 'cathouse', 'tent', 'tent2', 'hangball', 'fishbowl', 'bed', 'fish']],
    ] as const) {
      const heading = document.createElement('h2'); heading.textContent = title; root.append(heading);
      const grid = document.createElement('div'); grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:24px;align-items:end';
      for (const name of names) {
        const cell = document.createElement('div'); cell.style.cssText = 'text-align:center;width:144px';
        const c = s.furniturePreview(name, 4);
        c.style.cssText = `image-rendering:pixelated;width:${c.width}px;height:${c.height}px`;
        cell.append(c, document.createElement('br'), name); grid.append(cell);
      }
      root.append(grid);
    }
    const heading = document.createElement('h2'); heading.textContent = '輸送帶'; root.append(heading);
    const belt = s.beltCanvas(); const c = document.createElement('canvas'); c.width = 20 * belt.width; c.height = belt.height;
    const ctx = c.getContext('2d')!; for (let a = 0; a < c.width; a += belt.width) ctx.drawImage(belt, a, 0);
    c.style.cssText = 'image-rendering:pixelated;width:640px;height:32px'; root.append(c);
    document.body.append(root);
  });
  await expect(page.locator('#objects-review canvas')).toHaveCount(12);
  await page.screenshot({ path: test.info().outputPath('objects-redrawn.png'), fullPage: true });
  expect(errors).toEqual([]);
});
