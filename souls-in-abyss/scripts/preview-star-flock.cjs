// Run from souls-in-abyss to rebuild the standalone viewer and reduced-motion sprites.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { buildSync } = require('esbuild');

const output = path.resolve('art-reference/redesign/soul-flock-2026-12-12');
const bundle = buildSync({
  entryPoints: ['src/ui/star-flock.ts'], format: 'iife', globalName: 'Flock',
  bundle: true, write: false,
}).outputFiles[0].text;

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addScriptTag({content: bundle});
    const frames = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 510;
      const ctx = canvas.getContext('2d');
      const result = [];
      for (const art of [...Flock.forms, 'beiming']) {
        const age = art === 'beiming' ? 3.25 : 0;
        Flock.paintFlock(ctx, art, age);
        const small = Flock.flockFrame(art, age);
        result.push({art, full: canvas.toDataURL(), small: small.toDataURL()});
      }
      return result;
    });
    const save = (file, url) => fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    for (const {art, full, small} of frames) {
      const dest = path.resolve('public/sprites/field/mon', art);
      fs.mkdirSync(dest, {recursive: true});
      save(path.join(dest, 'blue.png'), small);
      save(path.join(output, art.replace(/^star-/, '') + '-souls.png'), full);
    }
    fs.writeFileSync(path.join(output, 'flock.js'), bundle);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
