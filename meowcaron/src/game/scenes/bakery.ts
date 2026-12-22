import { room } from '../shopPalette';

export interface Surface {
  fillStyle(color: number, alpha?: number): Surface;
  fillRect(x: number, y: number, w: number, h: number): Surface;
}

/** The café's original strawberry awning and two panes of morning light.
 * The floor stays low contrast so a cat's silhouette reads anywhere in the room. */
export function drawBakery(g: Surface, w: number, h: number, wall: number, unit: number): void {
  const row = 15 * unit, plank = 7 * row;
  g.fillStyle(0xf4d9c1).fillRect(0, wall, w, h - wall);
  for (let y = wall, n = 0; y < h; y += row, n++) {
    if (n % 2) g.fillStyle(0xf6ddc6).fillRect(0, y, w, row);
    g.fillStyle(0xefd2b9).fillRect(0, y, w, unit);
    for (let x = (n * 2 + 1) * row % plank; x < w; x += plank) g.fillRect(x, y, unit, row);
  }

  const u = Math.max(1, Math.min(unit, Math.floor(wall / 16)));
  const scallops = w < 500 ? 5 : 7;
  const span = 8 * scallops;
  const x = Math.round(w / 2) - span * u / 2;
  const sill = Math.max(11, Math.floor(wall / u) - 4);
  const block = (color: number, left: number, top: number, width: number, height: number) =>
    g.fillStyle(color).fillRect(x + left * u, top * u, width * u, height * u);
  g.fillStyle(room.ivory).fillRect(0, 0, w, wall);
  g.fillStyle(0xdcae90).fillRect(0, wall - 2 * u, w, 2 * u);
  g.fillStyle(0xe9c7ab).fillRect(0, wall, w, 2 * u);

  block(room.maple, 1, 2, span - 2, sill - 2);
  block(room.sky, 3, 2, span - 6, sill - 2);
  block(room.cream, 7, 8, 10, 1);
  block(room.cream, 10, 7, 5, 1);
  block(room.sage, span - 19, sill - 2, 16, 2);
  block(room.sage, span - 17, sill - 3, 6, 1);
  block(room.sage, span - 11, sill - 4, 8, 2);
  block(room.sage, span - 9, sill - 5, 5, 1);
  block(0xf9deb8, span / 2 - 1, 2, 2, sill - 2);
  block(room.maple, 0, sill, span, 2);
  block(room.wheat, 0, sill, span, 1);

  for (let i = 0; i < scallops; i++) {
    const fill = i % 2 ? room.custard : room.coral;
    block(fill, 8 * i, 0, 8, 4);
    block(fill, 8 * i + 1, 4, 6, 1);
    block(i % 2 ? 0xe6bd8e : room.berry, 8 * i + 2, 5, 4, 1);
  }

  // A short projection, cut off by the worktop. Keep the strip between panes clear.
  const steps = Math.round(h * 0.13 / unit);
  const pane = (span / 2 - 4) * u;
  g.fillStyle(0xfff6cd, 0.53);
  for (let i = 0; i < steps; i++) {
    const left = x + 3 * u - Math.floor(i / 2) * unit;
    const y = wall + (i + 4) * unit;
    g.fillRect(left, y, pane, unit).fillRect(left + pane + 2 * u, y, pane, unit);
  }
}
