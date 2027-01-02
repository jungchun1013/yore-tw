// Builds dist-site/ from site/: a Traditional Chinese tree at /zh/ and an English tree at /en/,
// except the English home page, which is the site root (/) so the bare domain answers 200 instead of redirecting,
// generated from the same bilingual sources (elements carrying lang="zh" / lang="en").
// Adds canonical + hreflang links, rewrites links to extensionless same-language URLs,
// writes sitemap.xml and _redirects (/en/ goes to /, the old unprefixed URLs to /zh/), then copies
// the game builds in. SITE_ONLY=1 skips the games.
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = __dirname;
const OUT = path.join(ROOT, 'dist-site');
const HOST = 'https://yore-tw.com';
const GAMES = ['meowcaron', 'souls-in-abyss', 'planet-wanderer', 'prism-defense', 'fucheng-night-patrol'];
const LANGS = {
  zh: { html: 'zh-TW', hreflang: 'zh-Hant', prefix: '/zh', locale: 'zh_TW', name: '中文', menuLabel: '語言' },
  en: { html: 'en', hreflang: 'en', prefix: '/en', locale: 'en_US', name: 'English', menuLabel: 'Language' },
};
const GLOBE = '<svg class="ic" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="m22,9v-2h-1v-2h-1v-1h-1v-1h-2v-1h-2v-1h-6v1h-2v1h-2v1h-1v1h-1v2h-1v2h-1v7h1v1h1v2h1v1h1v1h2v1h2v1h6v-1h2v-1h2v-1h1v-1h1v-2h1v-2h1v-6h-1Zm-1,1v4h-3v-4h3Zm-5-6h1v1h2v2h1v1h-3v-3h-1v-1Zm-2,14v2h-1v1h-2v-1h-1v-2h-1v-2h6v2h-1Zm2-8v4h-8v-4h8Zm-7-4h1v-2h1v-1h2v1h1v2h1v2h-6v-2Zm-5,1h1v-2h2v-1h1v1h-1v3h-3v-1Zm-1,7v-4h3v4h-3Zm2,5v-2h-1v-1h3v3h1v1h-1v-1h-2Zm14-2v2h-2v1h-1v-1h1v-3h3v1h-1Z"/></svg>';
const CHEV = '<svg class="ic chev" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M7 8H5v2h2v2h2v2h2v2h2v-2h2v-2h2v-2h2V8h-2v2h-2v2h-2v2h-2v-2H9v-2H7V8z"/></svg>';
const VOID = new Set(['meta', 'link', 'img', 'br', 'hr', 'input', 'source']);
const SKIP = new Set(['build.cjs', 'serve.cjs', 'sitemap.xml']);

function walk(dir, rel = '') {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name), r = path.posix.join(rel, name);
    if (fs.statSync(p).isDirectory()) out.push(...walk(p, r));
    else out.push(r);
  }
  return out;
}

const files = walk(SRC).filter((f) => !SKIP.has(f));
const pages = new Set(files.filter((f) => f.endsWith('.html')));

// Use the portfolio's zh-TW locale without moving the established game URLs.
function pageLocale(rel, lang) {
  if (lang === 'zh' && rel.startsWith('miniatures/')) {
    return { ...LANGS.zh, prefix: '/zh-TW', hreflang: 'zh-TW' };
  }
  return LANGS[lang];
}

// '/games/x.html' -> '/games/x', '/index.html' -> '/', with the language prefix; the English home is the bare root
function pageUrl(rootPath, lang) {
  const p = rootPath.replace(/index\.html$/, '').replace(/\.html$/, '');
  if (lang === 'en' && p === '/') return '/';
  return pageLocale(rootPath.slice(1), lang).prefix + (p || '/');
}

// remove every element carrying lang="<drop>", nested same-name tags included
function removeLang(html, drop) {
  const open = new RegExp(`<([a-zA-Z][a-zA-Z0-9]*)\\b[^>]*\\slang="${drop}"[^>]*>`, 'g');
  let m;
  while ((m = open.exec(html))) {
    const tag = m[1], start = m.index;
    let end = start + m[0].length;
    if (!VOID.has(tag.toLowerCase())) {
      const tags = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
      tags.lastIndex = end;
      let depth = 1, t;
      while (depth > 0 && (t = tags.exec(html))) {
        if (t[0].endsWith('/>')) continue;
        depth += t[1] ? -1 : 1;
        end = t.index + t[0].length;
      }
      if (depth > 0) throw new Error(`unclosed <${tag} lang="${drop}"> at ${start}`);
    }
    html = html.slice(0, start) + html.slice(end);
    open.lastIndex = start;
  }
  return html;
}

function rewriteLinks(html, rel, lang) {
  const dir = '/' + path.posix.dirname(rel).replace(/^\.$/, '');
  return html.replace(/\b(href|src)="([^"]*)"/g, (all, attr, url) => {
    if (attr === 'href' && url === '/yorebridge/') return 'href="/yorebridge/?lang=' + (lang === 'zh' ? 'zh-Hant' : 'en') + '"';
    if (/^(https?:|\/\/|#|mailto:|data:|\/)/.test(url)) return all;
    const hashAt = url.indexOf('#');
    const hash = hashAt >= 0 ? url.slice(hashAt) : '';
    const bare = hashAt >= 0 ? url.slice(0, hashAt) : url;
    let abs = path.posix.normalize(path.posix.join(dir, bare || './'));
    if (abs.endsWith('/') && pages.has(path.posix.join(abs, 'index.html').slice(1))) abs += 'index.html';
    const isPage = pages.has(abs.slice(1));
    return `${attr}="${isPage ? pageUrl(abs, lang) : abs}${hash}"`;
  });
}

function gitDate(p) {
  try {
    const d = cp.execFileSync('git', ['log', '-1', '--format=%cs', '--', p], { cwd: ROOT, encoding: 'utf8' }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  } catch (e) {}
  return new Date().toISOString().slice(0, 10);
}

function render(src, rel, lang) {
  const L = LANGS[lang], other = lang === 'zh' ? 'en' : 'zh', O = LANGS[other];
  const here = HOST + pageUrl('/' + rel, lang), there = pageUrl('/' + rel, other);
  let html = removeLang(src, other);
  html = html.replace(/\slang="(zh|en)"/g, '');
  html = rewriteLinks(html, rel, lang);
  html = html.replace(/<html[^>]*>/, `<html lang="${L.html}" data-lang="${lang}">`);
  const head = [
    `<link rel="canonical" href="${here}" />`,
    `<link rel="alternate" hreflang="${pageLocale(rel, 'zh').hreflang}" href="${HOST + pageUrl('/' + rel, 'zh')}" />`,
    `<link rel="alternate" hreflang="${LANGS.en.hreflang}" href="${HOST + pageUrl('/' + rel, 'en')}" />`,
    `<link rel="alternate" hreflang="x-default" href="${HOST + pageUrl('/' + rel, 'en')}" />`,
    `<meta property="og:url" content="${here}" />`,
    `<meta property="og:locale" content="${L.locale}" />`,
  ].map((l) => '  ' + l).join('\n');
  html = html.replace(/(<\/title>)/, `$1\n${head}`);
  // language menu: a globe button (HackerNoon pixel icon library, MIT) opening both languages; the current one is marked
  const item = (l) => `<li><a href="${pageUrl('/' + rel, l)}" hreflang="${pageLocale(rel, l).hreflang}" data-lang="${l}"${l === lang ? ' aria-current="page"' : ' rel="alternate"'}>${LANGS[l].name}</a></li>`;
  html = html.replace(
    /<button id="lang"[^>]*>[^<]*<\/button>/,
    `<div class="lang" id="lang"><button class="lang-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="${L.menuLabel}">${GLOBE}${CHEV}</button><ul class="lang-menu">${item('zh')}${item('en')}</ul></div>`,
  );
  return html;
}

fs.rmSync(OUT, { recursive: true, force: true });
for (const rel of files) {
  const from = path.join(SRC, rel);
  if (!pages.has(rel)) {
    const to = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    continue;
  }
  const src = fs.readFileSync(from, 'utf8');
  for (const lang of Object.keys(LANGS)) {
    const to = lang === 'en' && rel === 'index.html' ? path.join(OUT, rel) : path.join(OUT, pageLocale(rel, lang).prefix.slice(1), rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, render(src, rel, lang));
  }
}

// sitemap: one entry per page per language, each listing both alternates. The game roots are left out:
// they are app shells with almost no HTML text, and their /games/<name> pages are the ones meant for search.
// Yorebridge has its own bilingual landing page outside the generated language trees.
const urls = [`  <url><loc>${HOST}/yorebridge/</loc><lastmod>${gitDate('yorebridge/index.html')}</lastmod></url>`];
for (const rel of [...pages].sort()) {
  const lastmod = gitDate(path.join('site', rel));
  const alts = ['zh', 'en']
    .map((l) => `    <xhtml:link rel="alternate" hreflang="${pageLocale(rel, l).hreflang}" href="${HOST + pageUrl('/' + rel, l)}" />`)
    .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${HOST + pageUrl('/' + rel, 'en')}" />`)
    .join('\n');
  for (const l of ['zh', 'en']) {
    urls.push(`  <url>\n    <loc>${HOST + pageUrl('/' + rel, l)}</loc>\n    <lastmod>${lastmod}</lastmod>\n${alts}\n  </url>`);
  }
}
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
);

// Cloudflare assets _redirects: the root is the English home itself, so its old address /en/ moves there; the old unprefixed page URLs keep their Chinese content
const redirects = ['/en/ / 301', '/en / 301', '/index.html / 301'];
for (const rel of [...pages].sort()) {
  if (rel === 'index.html') continue;
  const to = pageUrl('/' + rel, 'zh');
  const bare = to.slice(pageLocale(rel, 'zh').prefix.length);
  if (rel === 'miniatures/index.html') {
    for (const alias of ['/zh', '/zh-tw']) {
      for (const suffix of ['', '/', '/index.html']) redirects.push(`${alias}/miniatures${suffix} ${to} 301`);
    }
    redirects.push(`/zh-TW/miniatures ${to} 301`);
  }
  redirects.push(`${bare} ${to} 301`, `/${rel} ${to} 301`);
  // a folder page is also reachable without the trailing slash (/devlog), which used to 404
  if (to.endsWith('/')) redirects.push(`${bare.slice(0, -1)} ${to} 301`);
}
// Keep links to the original Tidepool edition, including its language-specific pages.
redirects.push('/tidepool /tide-blinks/ 301', '/tidepool/ /tide-blinks/ 301', '/tidepool/* /tide-blinks/:splat 301');
for (const prefix of ['', '/zh', '/en']) {
  const dest = pageUrl('/games/tide-blinks.html', prefix === '/en' ? 'en' : 'zh');
  for (const suffix of ['', '.html', '/']) redirects.push(`${prefix}/games/tidepool${suffix} ${dest} 301`);
}
// Keep shared links to the old landing page, game, clock, map and media working.
redirects.push('/borrowed-town /yorebridge/ 301', '/borrowed-town/ /yorebridge/ 301');
// Avoid wildcard redirects swallowing the renamed game and clock. Also handle
// clients that cached the initial path-preserving redirect under /yorebridge/.
for (const slug of ['borrowed-town', 'yorebridge']) {
  for (const [oldPage, page] of [['Borrowed-Town', 'play'], ['Borrowed-Time', 'twin-clock']]) {
    for (const suffix of ['', '.html', '/']) redirects.push(`/${slug}/${oldPage}${suffix} /yorebridge/${page} 301`);
  }
}
redirects.push('/borrowed-town/index.html /yorebridge/ 301');
for (const name of ['dawn.mp4', 'cover.jpg', 'planning/Roadmap', 'planning/Roadmap.html', 'planning/Roadmap/']) {
  redirects.push(`/borrowed-town/${name} /yorebridge/${name} 301`);
}
for (const [prefix, lang] of [['en', 'en'], ['zh', 'zh-Hant']]) {
  for (const slug of ['yorebridge', 'borrowed-town']) {
    for (const suffix of ['', '/']) redirects.push(`/${prefix}/${slug}${suffix} /yorebridge/?lang=${lang} 302`);
  }
}
for (const name of ['index.html', 'cover.jpg', 'dawn.mp4', 'play.html', 'twin-clock.html', 'planning/Roadmap.html']) {
  const to = path.join(OUT, 'yorebridge', name);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'yorebridge', name), to);
}
fs.writeFileSync(path.join(OUT, '_redirects'), redirects.join('\n') + '\n');

if (!process.env.SITE_ONLY) {
  // The standalone Tide Blinks build exceeds the static host's per-file limit.
  // Serve the WebP sheets separately, preserving audio and the offline version.
  const stage = path.join(OUT, 'tide-blinks');
  const show = fs.readFileSync(path.join(ROOT, 'palm-sea/home/Tidepool-Backwash.html'), 'utf8');
  fs.mkdirSync(stage, { recursive: true });
  const entry = show.replace(/"([a-zA-Z0-9_-]+\.webp)":"data:image\/webp;base64,([A-Za-z0-9+/=]+)"/g, (_, name, data) => {
    fs.writeFileSync(path.join(stage, name), Buffer.from(data, 'base64'));
    return '"' + name + '":"./' + name + '"';
  }).replace('</head>', '<link rel="canonical" href="' + HOST + '/tide-blinks/">' +
    '<meta property="og:title" content="Tide Blinks">' +
    '<meta property="og:url" content="' + HOST + '/tide-blinks/">' +
    '<meta name="twitter:card" content="summary_large_image">' +
    '<meta property="og:image" content="' + HOST + '/assets/tidepool-cover.jpg"></head>');
  if (Buffer.byteLength(entry) > 25 * 1024 * 1024) throw Error('Tide Blinks exceeds the static asset limit');
  fs.writeFileSync(path.join(stage, 'index.html'), entry);

  for (const g of GAMES) {
    const dist = path.join(ROOT, g, 'dist');
    if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error(`${g}/dist is missing; run npm run build first`);
    fs.cpSync(dist, path.join(OUT, g), { recursive: true });
    // Keep playable URLs distinct from the bilingual descriptions under /games/.
    const file = path.join(OUT, g, 'index.html');
    const canonical = `<link rel="canonical" href="${HOST}/${g}/" />`;
    let html = fs.readFileSync(file, 'utf8').replace('</head>', canonical + '</head>');
    if (html.split('rel="canonical"').length !== 2) throw Error(g + ': expected one canonical URL');
    // Keep standalone and portal builds free of the site SDK.
    if (g === 'meowcaron' || g === 'souls-in-abyss') {
      const mode = process.env.YORE_AD_MODE || 'live';
      if (!['live', 'test', 'off'].includes(mode)) throw Error('Invalid YORE_AD_MODE');
      if (/googletagmanager|adsbygoogle/.test(html)) throw Error('Duplicate Google tags in ' + g);
      const privacy = g === 'souls-in-abyss' ? '/privacy?game=souls-in-abyss#ads' : '/privacy#ads';
      const bridge = mode === 'off' ? '' : '<script src="/ads.js" data-game="' + g + '" data-mode="' + mode +
        '" data-privacy-zh="/zh' + privacy + '" data-privacy-en="/en' + privacy + '"></script>';
      html = html.replace('</head>', bridge + '<script defer src="/consent.js" data-game="' + g + '"></script></head>');
    }
    fs.writeFileSync(file, html);
  }
}
console.log(`dist-site: ${pages.size} pages x 2 languages, ${files.length - pages.size} static files${process.env.SITE_ONLY ? ' (games skipped)' : ''}`);
