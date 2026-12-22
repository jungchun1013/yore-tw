import type { DiaryBg, DiaryEntry } from '../core/types';
import { CAT_BY_ID } from '../content/cats';
import { SPECIES_BY_ID } from '../content/customers';
import { catCanvas, animalCanvas, emoteCanvas, propCanvas, starCanvas, furnitureCanvas, furniturePreview, macaronCanvas } from '../game/sprites/pixel';
import { drawBakery, type Surface } from '../game/scenes/bakery';
import { HOUSE_DOOR, basketFront } from '../game/sprites/objects';
import { shop } from '../game/shopPalette';
import { FURNITURE_BY_ID } from '../content/furniture';

const px = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

/** Reuse the same awning, panes, sunlight and planks at the diary's one-pixel scale. */
function paintShop(ctx: CanvasRenderingContext2D, W: number, H: number, x: number, y: number): void {
  const surface: Surface = {
    fillStyle(color, alpha = 1) {
      ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
      ctx.globalAlpha = alpha;
      return this;
    },
    fillRect(left, top, w, h) {
      ctx.fillRect(left, top, w, h);
      return this;
    },
  };
  ctx.save();
  ctx.translate(x, y);
  drawBakery(surface, W - x, H - y, 20, 1);
  ctx.restore();
}

function paintBackground(ctx: CanvasRenderingContext2D, W: number, H: number, bg: DiaryBg): void {
  switch (bg) {
    case 'window':
      paintShop(ctx, W, H, 0, 0);
      break;
    case 'counter':
      paintShop(ctx, W, H, 0, -18);
      px(ctx, 0, 29, W, 10, shop.cream);
      px(ctx, 0, 39, W, 5, shop.wheat);
      // Leave the central 24 pixels clear for the portrait.
      ['pink', 'mint', 'lemon', 'sky'].forEach((flavour, i) => ctx.drawImage(macaronCanvas(flavour), [1, 11, 45, 55][i], 30, 8, 8));
      break;
    case 'front':
      px(ctx, 0, 0, W, 12, shop.sky);
      paintShop(ctx, W, H, -16, 12);
      px(ctx, 46, 15, 14, 17, shop.wheat);
      px(ctx, 48, 17, 10, 8, shop.sky);
      px(ctx, 47, 26, 2, 2, shop.maple);
      px(ctx, 0, 32, W, H - 32, '#D9CFC7'); for (let x = 0; x < W; x += 10) px(ctx, x, 36, 6, 1, '#C7BBB1');
      break;
    case 'park':
      px(ctx, 0, 0, W, H, '#CFE7F7'); px(ctx, 6, 5, 14, 5, '#FFFFFF'); px(ctx, 40, 8, 12, 4, '#FFFFFF');       // sky + clouds
      px(ctx, 0, 22, W, H - 22, '#C9E3A5'); px(ctx, 0, 22, W, 2, '#AFD38A');                                  // grass
      px(ctx, 50, 14, 4, 12, '#8E5B4A'); px(ctx, 44, 6, 16, 11, '#7FBF6A'); px(ctx, 47, 3, 10, 5, '#8FCB78'); // tree
      for (let i = 0; i < 6; i++) px(ctx, (i * 11 + 3) % W, 30 + (i % 3) * 4, 2, 2, i % 2 ? '#F28CA3' : '#FBECA6'); // flowers
      break;
    case 'roof':
      px(ctx, 0, 0, W, H, '#F7B98A'); px(ctx, 0, 0, W, 8, '#E88AA0'); px(ctx, 0, 8, W, 8, '#F4A990');         // sunset
      px(ctx, 48, 10, 10, 10, '#FFE08A');                                                                       // sun
      px(ctx, 0, 24, W, H - 24, '#B9A9A0'); px(ctx, 0, 24, W, 2, '#9C8A82');                                   // roof
      for (let x = 2; x < W; x += 8) px(ctx, x, 18, 1, 6, '#6E5247'); px(ctx, 0, 18, W, 1, '#6E5247');        // railing
      break;
    case 'alley':
      px(ctx, 0, 0, W, H, '#C9B8AC');
      for (let y = 0; y < 26; y += 5) for (let x = ((y / 5) % 2) * 5; x < W; x += 10) px(ctx, x, y, 9, 4, '#D9C7B8'); // bricks
      px(ctx, 0, 26, W, H - 26, '#A89A91');                                                                     // ground
      px(ctx, 4, 14, 14, 12, '#DEBB93'); px(ctx, 4, 14, 14, 1, '#5A4038'); px(ctx, 4, 18, 14, 1, '#C9A27E');   // boxes
      px(ctx, 48, 18, 10, 8, '#DEBB93'); px(ctx, 48, 18, 10, 1, '#5A4038');
      break;
    case 'night':
      px(ctx, 0, 0, W, H, '#3E3A5E'); px(ctx, 0, 30, W, H - 30, '#2E2B47');
      ctx.fillStyle = '#FFF3B0'; for (let i = 0; i < 14; i++) ctx.fillRect((i * 37 + 5) % W, (i * 23) % 26, 1, 1);
      px(ctx, 50, 4, 7, 7, '#FFF3B0'); px(ctx, 52, 4, 5, 5, '#3E3A5E');                                         // crescent moon
      break;
    default:
      // The kitchen, oven and every furniture photo start just below the sill.
      paintShop(ctx, W, H, 0, -18);
  }
}

const cache: Record<string, string> = {};

function subject(id: string, happy = true, asleep = false): HTMLCanvasElement {
  const def = CAT_BY_ID[id];
  if (def) return catCanvas(def.coat, def.accessory, asleep ? 'sleep' : happy ? 'happy' : 'open');
  const sp = SPECIES_BY_ID[id];
  if (sp) return animalCanvas(sp, sp.coats[0], happy ? 'happy' : 'open');
  return catCanvas('cream', 'none', happy ? 'happy' : 'open');
}

/** A tiny "photo" (64×44, shown ×3) composed from the sprites involved in a diary entry. */
export function renderPhoto(e: DiaryEntry): string {
  const key = `${e.kind}:${e.bg ?? ''}:${e.cats.join(',')}`;
  if (cache[key]) return cache[key];
  const W = 64, H = 44;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  paintBackground(ctx, W, H, e.bg ?? (e.kind === 'star' ? 'night' : 'kitchen'));
  if (e.kind === 'nap' && (e.bg ?? 'oven') === 'oven') ctx.drawImage(propCanvas('oven', 1), 44, 2, 18, 18);
  const cats = e.cats.length ? e.cats : ['shopcat'];
  const happy = e.kind !== 'nap';
  const furn = e.bg && FURNITURE_BY_ID[e.bg] ? FURNITURE_BY_ID[e.bg] : null;
  if (furn && cats.length) {
    // the exact piece the cat used, with the cat posed on / in / beside it
    const fimg = furniturePreview(furn.sprite);
    const fx = Math.round(W / 2 - fimg.width / 2), fy = H - 4 - fimg.height;
    const cat = subject(cats[0], e.kind !== 'nap', e.kind === 'nap');
    const drawCat = (x: number, y: number, lying: boolean) => { if (lying) { ctx.save(); ctx.translate(x + 12, y + 12); ctx.rotate(Math.PI / 2); ctx.drawImage(cat, -12, -12); ctx.restore(); } else ctx.drawImage(cat, x, y); };
    if (furn.inside) {
      const door = HOUSE_DOOR;
      px(ctx, fx+door.x, fy+door.y, door.w, door.h, shop.cocoa);
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx+door.x, fy+door.y, door.w, door.h);
      ctx.clip();
      drawCat(fx+door.x+door.w/2-12, fy+door.y+door.h-24, false);
      ctx.restore();
      ctx.drawImage(furnitureCanvas(furn.sprite), fx, fy);
    } else if (furn.id === 'basket') {
      ctx.drawImage(fimg, fx, fy);
      drawCat(fx, fy - 6, false);
      ctx.drawImage(basketFront(fimg),fx,fy);
    } else if (furn.id === 'tent' || furn.id === 'tent2') {
      ctx.drawImage(fimg, fx, fy);
      drawCat(fx+3, fy+6, false);
    }
    else if (furn.id === 'cattree') { ctx.drawImage(fimg, fx, fy); drawCat(fx + fimg.width / 2 - 12, fy - 14, false); }
    else if (furn.id === 'scratcher') { ctx.drawImage(fimg, fx, fy); drawCat(fx + fimg.width - 2, fy + fimg.height - 22, false); ctx.drawImage(emoteCanvas('scratch'), fx + 6, fy + 8); }
    else if (furn.id === 'fishbowl') { ctx.drawImage(fimg, fx+9, fy-4); const def = CAT_BY_ID[cats[0]]; ctx.drawImage(def ? catCanvas(def.coat, def.accessory, 'back') : cat, fx-12, H-26); }
    else if (furn.id === 'hangball') { ctx.drawImage(fimg, fx, fy); drawCat(fx + 4, fy + fimg.height - 20, false); }
    else { ctx.drawImage(fimg, fx, fy); drawCat(fx + fimg.width / 2 - 12, fy - 10 + (furn.id === 'fish' ? 4 : 0), e.kind === 'nap' && furn.id !== 'fish'); }
    if (e.kind === 'nap') ctx.drawImage(emoteCanvas('zzz'), fx + fimg.width / 2 + 6, Math.max(2, fy - 18));
    return (cache[key] = c.toDataURL());
  }
  if (e.bg === 'window' && cats.length) { const def = CAT_BY_ID[cats[0]]; ctx.drawImage(def ? catCanvas(def.coat, def.accessory, 'back') : subject(cats[0], false), 20, 18); return (cache[key] = c.toDataURL()); }
  cats.slice(0, 2).forEach((id, i) => {
    const img = subject(id, happy, e.kind === 'nap');
    const x = cats.length === 1 ? 20 : i === 0 ? 8 : 32;
    const y = e.kind === 'rest' ? 10 : 16;
    if (e.kind === 'nap' && i === 0) { ctx.save(); ctx.translate(x + 12, y + 12); ctx.rotate(Math.PI / 2); ctx.drawImage(img, -12, -12); ctx.restore(); }
    else ctx.drawImage(img, x, y);
  });
  const emote = e.kind === 'cuddle' ? 'heart' : e.kind === 'fight' ? 'puff' : e.kind === 'nap' ? 'zzz' : e.kind === 'bless' ? 'sparkle' : e.kind === 'timeskip' ? 'sparkle' : null;
  if (emote) ctx.drawImage(emoteCanvas(emote), cats.length === 1 ? 30 : 28, 8);
  if (e.kind === 'star') ctx.drawImage(starCanvas(), 48, 6, 10, 10);
  if (e.kind === 'rainbow') { ['#ff5f6d', '#ffb347', '#fff36b', '#7ee787', '#6fb3ff', '#c38cff'].forEach((c, i) => px(ctx, 0, 14 + i * 4, 30, 4, c)); }
  if (e.kind === 'bless') { ctx.fillStyle = 'rgba(255,245,200,0.55)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(26, 0, 12, H); }
  if (e.kind === 'timeskip') { ctx.fillStyle = 'rgba(196,222,245,0.45)'; ctx.fillRect(0, 0, W, H); }
  return (cache[key] = c.toDataURL());
}
