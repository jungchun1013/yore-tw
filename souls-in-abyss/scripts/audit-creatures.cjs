// Run from souls-in-abyss. Only writes a review strip, never the game sprites.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { buildSync } = require('esbuild');

const bundle = buildSync({
  stdin: { resolveDir: process.cwd(), contents: `
    export { CREATURE_DYES, creatureUrl, GLOW_ART } from './src/data/creatures';
    export { PETS } from './src/data/pets';
    export { RACES } from './src/data/races';
    export { MON, AREAS } from './src/data/areas';
    export { Game } from './src/game/engine';
    export { newSave } from './src/game/state';
    export { Scene } from './src/ui/scene';
    export { image } from './src/ui/sprites';
    export { heroArtUrl } from './src/ui/hero-art';
  ` },
  bundle: true, write: false, format: 'iife', globalName: 'Review',
}).outputFiles[0].text;

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'no-preference' });
    await page.addScriptTag({ content: bundle });
    const groups = await page.evaluate(() => {
      const { CREATURE_DYES, creatureUrl, RACES, heroArtUrl } = Review;
      return [
        ...RACES.map(r => [r.key, [heroArtUrl(r.key)]]),
        ...Object.entries(CREATURE_DYES).map(([art, dyes]) => [art, dyes.map(d => creatureUrl(art, d))]),
      ];
    });
    const files = groups.flatMap(([, urls]) => urls);
    const areas = await page.evaluate(() => Review.AREAS.map(a => a.key));
    const backgrounds = areas.map(area => './sprites/battle/bg-' + area + '.png');
    const images = Object.fromEntries([...files, ...backgrounds].map(url =>
      [url, 'data:image/png;base64,' + fs.readFileSync(path.join('public', url)).toString('base64')]));
    const palette = fs.readFileSync('art-reference/redesign/field-palette-2026-12-12/field.hex', 'utf8')
      .trim().split(/\s+/).map(s => parseInt(s, 16));
    const sheets = await page.evaluate(async ({ groups, images, palette, areas, backgrounds }) => {
      const { Game, newSave, Scene, MON, PETS, GLOW_ART, image } = Review;
      window.__ART_DATA = images;
      const ink = new Set(palette);
      const scratch = document.createElement('canvas');
      const ctx = scratch.getContext('2d', { willReadFrequently: true });
      for (const [art, urls] of groups) {
        let ref;
        for (const url of urls) {
          const bytes = Uint8Array.from(atob(images[url].split(',')[1]), ch => ch.charCodeAt(0));
          const img = await createImageBitmap(new Blob([bytes], {type: 'image/png'}));
          const { width, height } = img;
          scratch.width = width; scratch.height = height;
          ctx.drawImage(img, 0, 0);
          img.close();
          const { data } = ctx.getImageData(0, 0, width, height);
          if (ref && (ref.width !== width || ref.height !== height)) throw Error('Size mismatch ' + url);
          for (let i = 0; i < data.length; i += 4) {
            const a = data[i + 3];
            if (ref && !!a !== !!ref.data[i + 3]) throw Error('Silhouette mismatch ' + url + ' pixel ' + i / 4);
            if (!a || GLOW_ART.has(art)) continue;
            // The jelly's translucent pixels lose precision in premultiplied canvas readbacks.
            if (a < 255 && art === 'jelly') continue;
            const rgb = data[i] * 65536 + data[i + 1] * 256 + data[i + 2];
            if (a !== 255 || !ink.has(rgb)) throw Error('Unexpected RGBA ' + url + ' pixel ' + i / 4);
          }
          ref ??= { width, height, data };
        }
      }

      // Three poses per pal. Vary size in daylight, then vary the lighting
      // at the smallest size with the same camera and the same dyes.
      const samples = {
        owl:       ['sage',        [40, 16, 40], 2],
        bloom:     ['lavender',    [40,  6, 10], -1],
        mimipup:   ['terracotta',  [40, 10, 27], -1],
        griffy:    ['blue',        [40, 40, 40], 1],
      };
      const preload = [...backgrounds, Review.heroArtUrl('human'),
        ...PETS.map(p => Review.creatureUrl(p.art, samples[p.key][0]))];
      await Promise.all(preload.map(async url => {
        image(url);
        const img = new Image(); img.src = images[url];
        await img.decode();
      }));
      const cell = 68, group = 3 * (cell + 1) + 5;
      function strip(rows) {
        const out = document.createElement('canvas');
        out.width = group * PETS.length - 6; out.height = rows.length * 96 - 4;
        const c = out.getContext('2d');
        c.fillStyle = '#242733'; c.fillRect(0, 0, out.width, out.height);
        rows.forEach(([area, lvl], row) => PETS.forEach(({key}, col) => {
          const [dye, ticks, ready] = samples[key];
          const g = new Game(newSave('A', 'human', 16));
          g.s.area = area;
          g.mon.def = MON.find(m => m.art === 'owl'); g.mon.dye = 'sage'; g.mon.cp = 1;
          g.s.pets = [{ uid: 1, key, lvl, xp: 0, bond: 0, bondT: 0, dye }];
          g.s.activePet = g.petKey = 1;
          ticks.forEach((n, pose) => {
            const scene = new Scene(g);
            g.petT = 0;
            if (pose === ready) g.petT = g.petAttackIn - .14;
            if (key === 'bloom' && pose) g.emit({ t: 'heal', amt: 1, target: 'pet' });
            for (let i = 0; i < n; i++) {
              if (key === 'griffy' && pose === 2 && i === n - 6) g.emit({ t: 'hit', from: 'pet', dmg: 1 });
              scene.draw(.05);
            }
            c.drawImage(scene.cv, 42, 94, cell, 92, col * group + pose * (cell + 1), row * 96, cell, 92);
          });
        }));
        return out.toDataURL();
      }
      return { stages: strip([1, 10, 30].map(lvl => ['meadow', lvl])), areas: strip(areas.map(area => [area, 1])) };
    }, { groups, images, palette, areas, backgrounds });
    const dest = 'art-reference/redesign/p1';
    fs.mkdirSync(dest, { recursive: true });
    for (const [name, sheet] of Object.entries(sheets)) {
      fs.writeFileSync(path.join(dest, 'pal-' + name + '.png'), Buffer.from(sheet.split(',')[1], 'base64'));
    }
    console.log(files.length, 'sprites,', groups.filter(([, urls]) => urls.length > 1).length, 'dye groups,', dest);
  } finally {
    await browser.close();
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
