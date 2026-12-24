// npm run build:offline [-- output-directory]. The web build and its dist/
// are independent of this file, even when both builds run at the same time.
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('vite');

const root = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, 'dist-offline'));
const read = file => fs.readFileSync(path.join(root, file));

// Keep PNGs out of the HTML that the map and journal regenerate during play.
// One short, document-scoped URL per image also works for CSS masks and SVG.
function installArt(images) {
  window.__ART_DATA = {};
  for (const [key, base64] of Object.entries(images)) {
    const bytes = atob(base64);
    const buffer = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
    window.__ART_DATA[key] = URL.createObjectURL(new Blob([buffer], { type: 'image/png' }));
  }
}

function collectArt() {
  const images = {};
  function add(file) {
    images['./sprites/' + file] = read('public/sprites/' + file).toString('base64');
  }
  function visit(folder) {
    for (const entry of fs.readdirSync(path.join(root, 'public/sprites', folder), { withFileTypes: true })) {
      const file = folder + '/' + entry.name;
      if (entry.isDirectory()) visit(file);
      else if (entry.name.endsWith('.png')) add(file);
    }
  }
  visit('field');
  visit('battle');
  add('pal-shadow.png');
  add('abyss-world-map.png');
  return images;
}

async function main() {
  const { output } = await build({
    root, logLevel: 'warn',
    build: {
      write: false, copyPublicDir: false, cssCodeSplit: false, modulePreload: false,
      assetsInlineLimit: Infinity,
      rollupOptions: {
        input: path.join(root, 'src/main.ts'),
        output: { format: 'iife', inlineDynamicImports: true },
      },
    },
  });
  const js = output.find(asset => asset.type === 'chunk');
  const css = output.find(asset => asset.fileName.endsWith('.css'));
  if (!js || !css || output.length !== 2) throw new Error('Expected one script and one stylesheet with embedded fonts.');

  const images = collectArt();
  const boot = `(${installArt})(${JSON.stringify(images)});`;
  const license = read('public/fonts/Cubic_11-OFL.txt').toString();
  const icon = 'data:image/svg+xml;base64,' + read('public/favicon.svg').toString('base64');
  const template = read('index.html').toString();
  const entry = '<script type="module" src="./src/main.ts"></script>';
  if (!template.includes(entry)) throw new Error('Missing game entry in index.html');
  const html = template
    .replace('./favicon.svg', icon)
    .replace('</head>', () => `<!--\n${license}\n-->\n<style>${css.source}</style>\n</head>`)
    .replace(entry, () => `<script>${boot}</script>\n<script>${js.code.replace(/<\/script/gi, '<\\/script')}</script>`);
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, 'Souls-in-Abyss.html');
  fs.writeFileSync(file, html);
  console.log(`${file} (${Object.keys(images).length} PNGs, ${Buffer.byteLength(html)} bytes)`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
