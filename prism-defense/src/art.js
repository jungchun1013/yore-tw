import {drawOverlays} from './overlays.js';
import { TOWERS, CELL, COLS, ROWS, position, goalCourt, towerForm } from './engine.mjs';
import { VIEW, project, cellCenter, groundRadius } from './projection.mjs';
import { GEM_MASKS, GEM_LIGHTS } from './boss-lighting.mjs';

const images = {};
const sources = { garden: 'garden', towers: 'towers-pixel-v2', towerEdits: 'towers-mixed-v4', cannon: 'towers-original-trim-l2-r1', enemies: 'enemies-original-local-v10', goal: 'goal-kiki-atlas-v1' };
for (const [key, file] of Object.entries(sources)) {
  const im = new Image();
  im.src = import.meta.env.BASE_URL + 'art/' + file + '.png';
  images[key] = im;
}
const ready = im => im.complete && im.naturalWidth > 0;
export const artReady = () => Object.values(images).every(ready);
const indexes = { pulse: 0, cannon: 1, frost: 2, beam: 3, chain: 4, bloom: 5, normal: 0, fast: 1, armor: 2, swarm: 3, boss: 4 };
const goalElevation = VIEW.depth / 4;

const nightColor = '#171c2a', warmLight = '#fff2cc', nightOpacity = .72, terrainNightOpacity = .6;
const shadeCache = new Map(), emissionCache = new Map(), haloCache = new Map();
function sprite(key, index) {
  if (key === 'towers' && index === 1) key = 'cannon';
  else if (key === 'towers' && index === 4) key = 'towerEdits';
  const im = images[key];
  return { key, im, cell: im.naturalWidth / 3 };
}
// Sprites are anchored by their own footprint: the horizontal centre of the opaque pixels sits on the
// cell centre and the bottom edge sits `drop` of the size below it, so bases straddle the tile instead of
// floating above it. Towers use a deeper drop; beam has feet under its ring, so a little less.
const TOWER_DROP = { beam: .11 };
const towerDrop = (kind) => TOWER_DROP[kind] ?? .17;
const footprints = new Map();
function footprint(source, index) {
  const id = source.key + ':' + index;
  if (footprints.has(id)) return footprints.get(id);
  const { im, cell } = source;
  let out = { cx: .5, bottom: .9 };
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = cell;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, index % 3 * cell, Math.floor(index / 3) * cell, cell, cell, 0, 0, cell, cell);
    const d = g.getImageData(0, 0, cell, cell).data;
    let left = cell, right = -1, bottom = -1;
    for (let yy = 0; yy < cell; yy++) for (let xx = 0; xx < cell; xx++) {
      if (d[(yy * cell + xx) * 4 + 3] > 40) { if (xx < left) left = xx; if (xx > right) right = xx; bottom = yy; }
    }
    if (right >= 0) out = { cx: (left + right + 1) / 2 / cell, bottom: (bottom + 1) / cell };
  } catch (e) { /* unavailable: keep the default anchor */ }
  footprints.set(id, out);
  return out;
}
function anchor(source, index, x, y, size, drop = .09) {
  const bb = footprint(source, index);
  return { dx: Math.round(x - bb.cx * size), dy: Math.round(y + size * drop - bb.bottom * size) };
}
function object(c, key, index, x, y, size, night = 0, drop = .09) {
  const source = sprite(key, index), { im, cell } = source;
  if (!ready(im)) return;
  const { dx, dy } = anchor(source, index, x, y, size, drop);
  c.drawImage(im, index % 3 * cell, Math.floor(index / 3) * cell, cell, cell,
    dx, dy, size, size);
  if (!night) return;
  const cacheKey = source.key + ':' + index;
  if (!shadeCache.has(cacheKey)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = cell;
    const b = cv.getContext('2d');
    b.drawImage(im, index % 3 * cell, Math.floor(index / 3) * cell, cell, cell, 0, 0, cell, cell);
    b.globalCompositeOperation = 'source-atop'; b.globalAlpha = nightOpacity; b.fillStyle = nightColor; b.fillRect(0, 0, cell, cell);
    shadeCache.set(cacheKey, cv);
  }
  c.save(); c.globalAlpha *= night; c.drawImage(shadeCache.get(cacheKey), dx, dy, size, size); c.restore();
}
function emission(key, index, kind) {
  const { im, cell } = sprite(key, index);
  if (!ready(im) || !GEM_MASKS[kind]) return;
  if (!emissionCache.has(kind)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = cell;
    const b = cv.getContext('2d');
    b.save(); b.beginPath();
    for (const points of GEM_MASKS[kind]) {
      points.forEach(([x, y], i) => i ? b.lineTo(x * cell / 512, y * cell / 512) : b.moveTo(x * cell / 512, y * cell / 512)); b.closePath();
    }
    b.clip(); b.drawImage(im, index % 3 * cell, Math.floor(index / 3) * cell, cell, cell, 0, 0, cell, cell); b.restore();
    emissionCache.set(kind, cv);
  }
  return emissionCache.get(kind);
}
function halo(c, x, y, radius, color, alpha) {
  // A small raster light texture keeps the stepped pixel edges of the artwork.
  if (!haloCache.has(color)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 24;
    const b = cv.getContext('2d'), gradient = b.createRadialGradient(12, 12, 0, 12, 12, 12);
    gradient.addColorStop(0, color + 'b0'); gradient.addColorStop(.3, color + '65'); gradient.addColorStop(1, color + '00');
    b.fillStyle = gradient; b.fillRect(0, 0, 24, 24); haloCache.set(color, cv);
  }
  c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha *= alpha;
  c.drawImage(haloCache.get(color), Math.round(x - radius), Math.round(y - radius), radius * 2, radius * 2); c.restore();
}
function gemEmission(c, key, index, kind, x, y, size, night, hostile = false, shimmer = 1) {
  if (!night || !GEM_LIGHTS[kind]) return;
  const mask = emission(key, index, kind); if (!mask) return;
  const source = sprite(key, index); if (!ready(source.im)) return;
  const { dx, dy } = anchor(source, index, x, y, size, key === 'towers' ? towerDrop(kind) : .09);
  const color = hostile ? '#a08abe' : kind === 'objective' ? '#d99190' : TOWERS[kind].color;
  for (const [gx, gy, r] of GEM_LIGHTS[kind]) {
    const px = dx + gx / 512 * size, py = dy + gy / 512 * size;
    halo(c, px, py, r / 512 * size * 2, color, night * (hostile ? .32 : .85) * shimmer);
    if (!hostile) halo(c, px, py, r / 512 * size, warmLight, night * .45 * shimmer);
  }
  // Restore only gem facets above the dimmed body, retaining their cloudy texture.
  c.save(); c.globalAlpha = night * (hostile ? .32 : .95);
  c.drawImage(mask, dx, dy, size, size);
  c.globalCompositeOperation = 'screen'; c.globalAlpha = night * (hostile ? .13 : .22) * shimmer;
  c.drawImage(tintedEmission(mask, kind, hostile ? '#9c7fbc' : warmLight), dx, dy, size, size); c.restore();
}
const tintCache = new Map();
function tintedEmission(mask, kind, color) {
  if (!tintCache.has(kind)) {
    const cv = document.createElement('canvas'); cv.width = mask.width; cv.height = mask.height;
    const b = cv.getContext('2d'); b.drawImage(mask, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = color; b.fillRect(0, 0, cv.width, cv.height); tintCache.set(kind, cv);
  }
  return tintCache.get(kind);
}
function fill(c, x, y, w, h, color) {
  c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h);
}
function polygon(c, points, color) {
  c.beginPath();
  points.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
  c.closePath();
  if (color) { c.fillStyle = color; c.fill(); }
}
function corners(x, y) {
  return [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([a, b]) => project(a * CELL, b * CELL));
}
function tile(c, x, y, color) { polygon(c, corners(x, y), color); }
function groundEllipse(c, x, y, radius) {
  const p = project(x, y), r = groundRadius(radius);
  c.beginPath(); c.ellipse(p.x, p.y, r.x, r.y, 0, 0, Math.PI * 2);
}
function hash(x, y) { return ((x * 374761393 ^ y * 668265263) >>> 0) % 997; }

const terrainCache = new Map();
function terrain(game) {
  const key = game.map.id + ':' + ready(images.garden);
  if (terrainCache.has(key)) return terrainCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = VIEW.width; cv.height = VIEW.height;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  const south = project(COLS * CELL, ROWS * CELL), east = project(COLS * CELL, 0), west = project(0, ROWS * CELL);
  const lowered = p => ({ x: p.x, y: p.y + VIEW.depth });

  // Front faces expose soil beneath a continuous, level playing surface.
  polygon(c, [project(0, 0), east, south, west].map(p => ({ x: p.x + 7, y: p.y + VIEW.depth + 4 })), '#69775b18');
  polygon(c, [west, south, lowered(south), lowered(west)], '#908268');
  polygon(c, [east, south, lowered(south), lowered(east)], '#77755d');
  for (const [length, point, shade] of [
    [COLS, i => project(i * CELL, ROWS * CELL), '#a09275'],
    [ROWS, i => project(COLS * CELL, i * CELL), '#858067'],
  ]) {
    for (let i = 0; i < length; i++) {
      const a = point(i), b = point(i + 1);
      polygon(c, [a, b, { x: b.x, y: b.y + 3 }, { x: a.x, y: a.y + 3 }], '#82906b');
      if (i % 3 !== 1) {
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
        fill(c, x - 2, y + 7, 4, 2, shade);
        fill(c, x + 5, y + 12, 2, 1, '#c1ad87');
      }
    }
  }

  const grass = ['#9daa83', '#a2ad85', '#a6af87', '#99a57e'];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) tile(c, x, y, grass[hash(x, y) % grass.length]);
  // Texture comes from the existing meadow, preserving its painted palette.
  if (ready(images.garden)) {
    c.save();
    c.transform(VIEW.halfWidth / CELL, VIEW.halfHeight / CELL, -VIEW.halfWidth / CELL, VIEW.halfHeight / CELL, VIEW.originX, VIEW.originY);
    c.globalAlpha = .55;
    c.drawImage(images.garden, 350, 160, 850, 700, 0, 0, COLS * CELL, ROWS * CELL);
    c.restore();
  }
  c.lineWidth = .6; c.strokeStyle = '#60735432';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    tile(c, x, y); c.stroke();
    if (!game.road.has(x + ',' + y) && hash(x + 19, y) % 5 === 0) {
      const p = cellCenter(x, y);
      fill(c, p.x - 2, p.y, 2, 1, '#d6d7ae');
      fill(c, p.x + 3, p.y + 3, 1, 2, '#849772');
    }
  }
  const dirt = ['#c9b698', '#cfbd9f', '#c6b294'];
  for (const [x, y] of game.path) tile(c, x, y, dirt[hash(x, y) % dirt.length]);
  // Adjacent road cells merge, leaving only grass-facing edges.
  c.lineWidth = 1; c.strokeStyle = '#ae9e80';
  for (const [x, y] of game.path) {
    const ps = corners(x, y), neighbors = [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]];
    neighbors.forEach(([nx, ny], i) => {
      if (game.road.has(nx + ',' + ny)) return;
      c.beginPath(); c.moveTo(ps[i].x, ps[i].y); c.lineTo(ps[(i + 1) % 4].x, ps[(i + 1) % 4].y); c.stroke();
    });
    const p = project((x + .3) * CELL, (y + .4) * CELL);
    fill(c, p.x, p.y, 2, 1, '#e4d3b4'); fill(c, p.x + 6, p.y + 3, 2, 1, '#b6a285');
  }
  // A small stone court leads to a single quarter-block-high endpoint plinth.
  const [gx, gy] = game.path.at(-1), stones = ['#b1b0ad', '#b9b6b0', '#a8a9a7'];
  for (const [x, y] of goalCourt(game.path)) {
    tile(c, x, y, stones[hash(x, y) % stones.length]);
    c.lineWidth = .6; c.strokeStyle = '#8f93916b'; c.stroke();
    const p = cellCenter(x, y); fill(c, p.x - 5, p.y - 2, 5, 1, '#cfcbc1'); fill(c, p.x + 4, p.y + 2, 3, 1, '#999f9c');
  }
  const base = corners(gx, gy), raised = base.map(p => ({x: p.x, y: p.y - goalElevation}));
  polygon(c, [base[3], base[2], raised[2], raised[3]], '#898e8e');
  polygon(c, [base[1], base[2], raised[2], raised[1]], '#777f81');
  polygon(c, raised, '#c5c2ba'); c.strokeStyle = '#989e9b'; c.lineWidth = .7; c.stroke();
  // Grade only the painted ground, once per map. Cool the sunlit greens,
  // compress the lightest tiles and keep the warm road readable.
  const pixels = c.getImageData(0,0,cv.width,cv.height);
  const d=pixels.data;
  for(let i=0;i<d.length;i+=4) {
    if(!d[i+3]) continue;
    const luma=.213*d[i]+.715*d[i+1]+.072*d[i+2];
    const base=luma*.75;
    d[i]=base+.74*(d[i]-luma)+2;
    d[i+1]=base+.74*(d[i+1]-luma)+6;
    d[i+2]=base+.74*(d[i+2]-luma)+12;
  }
  c.putImageData(pixels,0,0);
  terrainCache.set(key, cv);
  return cv;
}

const nightTerrainCache = new Map();
function nightTerrain(game) {
  const original = terrain(game);
  if (!nightTerrainCache.has(original)) {
    const cv = document.createElement('canvas'); cv.width = original.width; cv.height = original.height;
    const b = cv.getContext('2d'); b.drawImage(original, 0, 0); b.globalCompositeOperation = 'source-atop';
    b.globalAlpha = terrainNightOpacity; b.fillStyle = nightColor; b.fillRect(0, 0, cv.width, cv.height); nightTerrainCache.set(original, cv);
  }
  return nightTerrainCache.get(original);
}

function drawPad(c,x,y,night) {
  const diamond=(w,dy,color)=>polygon(c,[
    {x:x-w,y:y+dy},{x,y:y+dy-w/2},{x:x+w,y:y+dy},{x,y:y+dy+w/2}
  ],color);
  diamond(12,2,'#484151');
  diamond(12,1,'#9a7856');
  diamond(12,0,night?'#dbaf70':'#f1cc88');
  diamond(10,0,night?'#48465a':'#71615a');
  diamond(8,0,night?'#575468':'#8e7867');
  const gold=night?'#ffe9a8':'#fff0bd';
  fill(c,x-3.5,y-.5,7,1.5,gold);
  fill(c,x-1,y-2.5,2,5,gold);
}

export function drawScene(c, game, selected, hover, buildType, flashes, particles, time, lighting = {}) {
  const night = lighting.strength || 0;
  const shimmer = lighting.reducedEffects ? 1 : .96 + Math.sin(game.time * 1.6) * .04;
  c.imageSmoothingEnabled = false;
  fill(c, 0, 0, VIEW.width, VIEW.height, '#2b2e33');
  if (night) { c.save(); c.globalAlpha = night * nightOpacity; fill(c, 0, 0, VIEW.width, VIEW.height, nightColor); c.restore(); }
  c.drawImage(terrain(game), 0, 0);
  if (night) { c.save(); c.globalAlpha = night; c.drawImage(nightTerrain(game), 0, 0); c.restore(); }
  c.save();
  polygon(c, [project(0, 0), project(COLS * CELL, 0), project(COLS * CELL, ROWS * CELL), project(0, ROWS * CELL)]);
  c.clip();
  for(const [x,y] of game.map.pads) {
    if(!game.canBuild(x,y))continue;
    const p=cellCenter(x,y);
    drawPad(c,p.x,p.y,night>.5);
  }
  const rangeT = selected || hover && game.canBuild(hover.x, hover.y) && { type: buildType, x: hover.x, y: hover.y, level: 1 };
  if (rangeT) {
    const s = game.stats(rangeT);
    c.fillStyle = s.color; c.globalAlpha = .12;
    groundEllipse(c, (rangeT.x + .5) * CELL, (rangeT.y + .5) * CELL, s.range); c.fill();
    c.globalAlpha = .65; c.strokeStyle = s.color; c.lineWidth = .8; c.setLineDash([3, 4]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
  const mark = selected || hover;
  if (mark) {
    const valid = selected || game.canBuild(mark.x, mark.y);
    tile(c, mark.x, mark.y, valid ? '#e8e6b75c' : '#bd867151');
    c.strokeStyle = valid ? '#e7ddac' : '#b58472'; c.lineWidth = 1; c.stroke();
  }
  c.restore();

  const end = game.path.at(-1), endPos = cellCenter(...end);
  endPos.y -= goalElevation;
  shadow(c, endPos.x, endPos.y, 36);
  object(c, 'goal', 1, endPos.x, endPos.y, 36, night);
  gemEmission(c, 'goal', 1, 'objective', endPos.x, endPos.y, 36, night, false, shimmer);
  const actors = game.towers.map(t => ({ ...cellCenter(t.x, t.y), t }));
  for (const e of game.enemies) {
    const p = position(game.path, e.progress);
    actors.push({ ...project(p.x, p.y), e });
  }
  if (hover && !selected && game.canBuild(hover.x, hover.y)) actors.push({ ...cellCenter(hover.x, hover.y), ghost: true });
  actors.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const a of actors) {
    if (a.ghost) {
      c.save(); c.globalAlpha = .5; object(c, 'towers', indexes[buildType], a.x, a.y, 35, night, towerDrop(buildType)); c.restore();
    } else if (a.t) {
      const t = a.t;
      drawTower(c,t,a.x,a.y,night,shimmer);
      if (!lighting.reducedEffects) gemSpark(c, a.x, a.y, t, time);
      if (selected === t) polygon(c, [{ x: a.x - 3, y: a.y - 35 }, { x: a.x + 3, y: a.y - 35 }, { x: a.x, y: a.y - 31 }], '#72866a');

    } else {
      const e = a.e, size = e.kind === 'boss' ? 39 : e.kind === 'swarm' ? 19 : 26;
      a.size=size;
      shadow(c, a.x, a.y, size);
      if(game.shielded(e)){
        c.save();
        c.strokeStyle='#ffe2a1'; c.lineWidth=1; c.setLineDash([4,2]);
        c.beginPath();c.ellipse(a.x,a.y-14,21,22,0,0,Math.PI*2);c.stroke();c.restore();
      }
      c.save(); c.translate(a.x, a.y + Math.round(Math.sin(time * 8 + e.id)));
      const breath = Math.sin(game.time * 4 + e.id) * (e.kind === 'boss' ? .025 : .045);
      c.scale(1 + breath, 1 - breath); object(c, 'enemies', indexes[e.kind], 0, 0, size, night);
      gemEmission(c, 'enemies', indexes[e.kind], e.kind, 0, 0, size, night, true);
      if (!lighting.reducedEffects && game.time-e.hitAt < .105) {
        hitFlash(c,e,size,1-(game.time-e.hitAt)/.105);
      }
      c.restore();
    }
  }
  for (const f of flashes) {
    const fade = Math.max(0, 1 - f.age / f.life);
    if (night) {
      c.save(); c.globalCompositeOperation = 'screen';
      for (const [width, alpha, color] of [[7, .12, f.color], [3, .45, f.color], [.8, .9, warmLight]]) {
        c.globalAlpha = night * fade * alpha; c.strokeStyle = color; c.lineWidth = width; flashPath(c, f); c.stroke();
      }
      c.restore();
    }
    c.globalAlpha = fade; c.strokeStyle = f.color; c.lineWidth = f.kind === 'blast' ? 2 : 1; flashPath(c, f); c.stroke();
    if (night) { c.globalAlpha = night * fade * .9; c.strokeStyle = warmLight; c.lineWidth = .65; flashPath(c, f); c.stroke(); }
    const b = project(f.tx, f.ty);
    if (f.kind !== 'aura') {
      if (night) halo(c, b.x, b.y - 6, 9, f.color, night * fade * .6);
      c.globalAlpha = fade; fill(c, b.x - 1, b.y - 7, 3, 3, '#fff0ce');
    }
  }
  c.globalAlpha = 1;
  for (const p of particles) {
    const q = project(p.x, p.y);
    c.globalAlpha = Math.max(0, 1 - p.age / p.life);
    if (p.shard) shard(c, q.x, q.y+p.z, p.size, p.color);
    else fill(c, q.x, q.y + p.z, p.size, p.size, p.color);
  }
  c.globalAlpha = 1;
  drawOverlays(c,game,actors,lighting);
}

function flashPath(c, f) {
  if (f.kind === 'shot' || f.kind === 'blast') {
    const a = project(f.x, f.y), b = project(f.tx, f.ty);
    const gem = GEM_LIGHTS[f.sourceType]?.[0];
    const source = gem && sprite('towers',indexes[f.sourceType]);
    const origin = source && ready(source.im) && anchor(source,indexes[f.sourceType],a.x,a.y,35,towerDrop(f.sourceType));
    const sx = origin ? origin.dx + gem[0] / 512 * 35 : a.x;
    const sy = origin ? origin.dy + gem[1] / 512 * 35 : a.y - 6;
    c.beginPath(); c.moveTo(Math.round(sx), Math.round(sy)); c.lineTo(Math.round(b.x), Math.round(b.y - 6));
    if (f.kind !== 'blast') return;
    c.stroke();
  }
  groundEllipse(c, f.kind === 'blast' ? f.tx : f.x, f.kind === 'blast' ? f.ty : f.y, f.radius * f.age / f.life);
}

function shadow(c, x, y, size) {
  c.fillStyle = '#31253557'; c.beginPath(); c.ellipse(x + 1, y + 2, size * .34, size * .115, 0, 0, Math.PI * 2); c.fill();
}
function gemLight(c, x, y, color) {
  c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = color;
  for (const [r, alpha] of [[18, .06], [11, .08]]) {
    c.globalAlpha = alpha;
    for (let dy = -6; dy <= 6; dy += 2) {
      const half = Math.floor(Math.sqrt(Math.max(0, 1 - dy * dy / 49)) * r / 2) * 2;
      c.fillRect(Math.round(x - half), Math.round(y + dy), half * 2, 2);
    }
  }
  c.restore();
}
function gemSpark(c, x, y, t, time) {
  const firing = t.cooldown > Math.max(0, TOWERS[t.type].rate - .14);
  if (!firing && Math.sin(time * 2 + t.id * .7) <= .8) return;
  const dx = t.type === 'chain' ? 5 : 0, dy = t.type === 'frost' ? -24 : t.type === 'bloom' ? -22 : -30;
  c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = firing ? .95 : .65;
  fill(c, x + dx - 1, y + dy - 2, 2, 5, '#fff2cf'); fill(c, x + dx - 3, y + dy, 6, 1, '#fff2cf'); c.restore();
}

const hitMasks = new Map();
function hitFlash(c,e,size,strength) {
  const index=indexes[e.kind], source=sprite('enemies',index);
  if(!ready(source.im)) return;
  if(!hitMasks.has(index)) {
    const cv=document.createElement('canvas');
    cv.width=cv.height=source.cell;
    const b=cv.getContext('2d'), n=source.cell;
    b.drawImage(source.im,index%3*n,Math.floor(index/3)*n,n,n,0,0,n,n);
    b.globalCompositeOperation='source-in';
    b.fillStyle='#fff9ea'; b.fillRect(0,0,n,n);
    hitMasks.set(index,cv);
  }
  const {dx,dy}=anchor(source,index,0,0,size);
  c.globalAlpha=.75*strength;
  c.drawImage(hitMasks.get(index),dx,dy,size,size);
}

function shard(c,x,y,r,color) {
  x=Math.round(x); y=Math.round(y);
  polygon(c,[{x,y:y-r},{x:x+r*.75,y},{x,y:y+r},{x:x-r*.75,y}],color);
  polygon(c,[{x,y:y-r},{x,y:y+r*.4},{x:x-r*.75,y}],'#fff1ca');
}

const facets={pulse:'#5ccfcb',cannon:'#fd907a',frost:'#92d9ff',beam:'#ffbe56',chain:'#b8a2f8',bloom:'#bce792'};
function drawTower(c,t,x,y,night,shimmer) {
  const {type}=t, form=towerForm(t.level), index=indexes[type], drop=towerDrop(type);
  const color=facets[type];
  shadow(c,x,y,35);
  if(!night) gemLight(c,x,y,color);
  // The stone foot stays centred on the build tile at every tier.
  if(form>=2) {
    const width=form===3?15:13;
    for(const [dy,paint] of [[3,'#453b48'],[1,'#c79d65'],[0,'#5b5053']]) {
      polygon(c,[{x:x-width,y:y+dy},{x,y:y+dy-6},{x:x+width,y:y+dy},{x,y:y+dy+6}],paint);
    }
  }
  object(c,'towers',index,x,y,35,night,drop);
  const source=sprite('towers',index);
  if(!ready(source.im)) return;
  const {dx,dy}=anchor(source,index,x,y,35,drop);
  const [gx,gy]=GEM_LIGHTS[type][0];
  const cx=dx+gx*35/512, cy=dy+gy*35/512;
  // Magnify the existing jewel cutout around its own anchor, including emission.
  c.save();
  if(form>1) {
    const k=1+(form-1)*.15;
    c.translate(cx,cy); c.scale(k,k); c.translate(-cx,-cy);
    const mask=emission('towers',index,type);
    if(mask) c.drawImage(mask,dx,dy,35,35);
  }
  gemEmission(c,'towers',index,type,x,y,35,.26+.74*night,false,shimmer);
  c.restore();
  if(form>=2) {
    for(const side of [-1,1]) {
      const px=x+side*11, py=y-6;
      fill(c,px-2,py+2,5,3,'#534356');
      fill(c,px-2,py+2,5,1,'#ddad6a');
      halo(c,px,py,8,color,.55);
      shard(c,px,py,form===3?4:3,color);
      if(form===3) shard(c,px,py-8,2.5,color);
    }
  }
}
