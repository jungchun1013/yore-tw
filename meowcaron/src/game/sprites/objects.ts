import { shop } from '../shopPalette';

type Ramp = readonly [light: string, face: string, shade: string, contact: string];
const timber: Ramp = [shop.biscuit, shop.wheat, shop.biscuitEdge, shop.woodShade];
const petal: Ramp = [shop.fabricLight, shop.fabric, shop.fabricShade, shop.fabricEdge];
const linen: Ramp = [shop.porcelain, shop.oat, shop.oatSide, shop.oatShade];
const steel: Ramp = [shop.steelLight, shop.steel, shop.steelShade, shop.steelEdge];
const glaze: Ramp = [shop.enamelLight, shop.enamel, shop.enamelShade, shop.enamelEdge];
const leaf: Ramp = [shop.leafLight, shop.leaf, shop.leafShade, shop.leafEdge];

const { ivory, cream, custard, coral, berry, rose, sage, teal, sky, lake, wheat, maple, cocoa, honey } = shop;

// A shop unit is two native pixels. Cat sprites keep their original, larger pixels.
function brush(w: number, h: number, grid = 1) {
  const c = document.createElement('canvas'); c.width = w * grid; c.height = h * grid;
  const x = c.getContext('2d')!;
  x.scale(grid, grid);
  const rect = (a: number, b: number, d: number, e: number, color: string) => { x.fillStyle = color; x.fillRect(a, b, d, e); };
  // Rasterize polygons at pixel centres, so all diagonal edges stay crisp.
  const poly = (points: number[][], color: string) => {
    const step = 1 / grid;
    for (let y = Math.min(...points.map(p => p[1])); y < Math.max(...points.map(p => p[1])); y += step) {
      const mid = y + step / 2;
      const hits: number[] = [];
      points.forEach((p, i) => { const q = points[(i + 1) % points.length]; if ((p[1] <= mid && q[1] > mid) || (q[1] <= mid && p[1] > mid)) hits.push(p[0] + (mid - p[1]) * (q[0] - p[0]) / (q[1] - p[1])); });
      hits.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        const left = Math.ceil(hits[i] * grid - .5);
        rect(left * step, y, (Math.ceil(hits[i+1] * grid - .5) - left) * step, step, color);
      }
    }
  };
  // Scanline ellipses keep edges on the pixel grid, without antialiasing.
  const oval = (a: number, b: number, d: number, e: number, color: string) => {
    for (let y = 0; y < e; y += 1/grid) {
      const half = Math.sqrt(1 - Math.pow((y + .5/grid - e / 2) / (e / 2), 2)) * d / 2;
      const left = Math.round((d / 2 - half) * grid) / grid;
      rect(a + left, b + y, d - 2 * left, 1/grid, color);
    }
  };
  const line = (a: number, b: number, endX: number, endY: number, color: string, size = 1 / grid) => {
    const dx = endX - a, dy = endY - b, n = Math.max(1, Math.max(Math.abs(dx), Math.abs(dy)) * grid);
    for (let i = 0; i <= n; i++) rect(a + Math.round(dx * grid * i / n) / grid, b + Math.round(dy * grid * i / n) / grid, size, size, color);
  };
  const slab = (a: number, b: number, w: number, h: number, r: number, color: string) => {
    rect(a, b + r, w, h - 2*r, color);
    rect(a + r, b, w - 2*r, h, color);
    for (const i of [a, a+w-2*r]) for (const j of [b, b+h-2*r]) oval(i, j, 2*r, 2*r, color);
  };
  // A round platform has vertical ends. Extrude the front arc by a constant
  // thickness, then lay the lit top over it. Every band lands on whole pixels.
  const disc = (a: number, b: number, w: number, h: number, depth: number, ramp: Ramp) => {
    const [light, top, side, lip] = ramp;
    const step = 1/grid;
    for (let i = 0; i < w; i += step) {
      const t = (i + step/2) / w;
      const arc = Math.round(h * (.5 + Math.sqrt(t*(1-t))) * grid) / grid;
      const back = h-arc;
      rect(a+i,b+back,step,arc-back,top);
      rect(a+i,b+arc,step,depth,t < .17 ? lip : t > .78 ? top : side);
      rect(a+i, b+arc+depth-step, step, step, lip);
    }
    // The light from the right window catches the back edge.
    const quarter = Math.floor(w*grid/4)*step;
    rect(a+2*quarter,b+step,quarter,step,light);
    rect(a+3*quarter,b+2*step,Math.floor(quarter*grid/2)*step,step,light);
  };
  const finish = () => { x.resetTransform(); return c; };
  return { x, rect, oval, poly, line, slab, disc, finish };
}

const sizes: Record<string, [number, number]> = {
  cushion_round: [24, 14], bed: [28, 16], basket: [24, 20], scratcher: [22, 22],
  cattree: [22, 30], cathouse: [34, 30], tent: [32, 32], tent2: [32, 32],
  hangball: [18, 29], hangball_ball: [7, 15], fishbowl: [22, 22], fish: [30, 20],
};

// Live cats sit between the two layers. The catalogue and journal use the same openings.
export const HOUSE_DOOR = { x: 7, y: 17, w: 14, h: 13 } as const;
const opening = { cx: 12, cy: 10, rx: 10.5, ry: 2.5 };

/** The lip curves in front of the sleeping cat, both in Phaser and the diary. */
export function basketFront(full: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = full.width; out.height = full.height;
  const ctx = out.getContext('2d')!, grid = out.width / sizes.basket[0];
  ctx.drawImage(full,0,0);
  for (let x=0; x<out.width; x++) {
    const t = ((x+.5)/grid-opening.cx)/opening.rx;
    const edge = opening.cy + opening.ry * Math.sqrt(Math.max(0,1-t*t));
    ctx.clearRect(x,0,1,Math.round(edge*grid));
  }
  return out;
}

// The big kicker and the little felt toy share a silhouette.
function fishPlush(grid: number) {
  const { poly, rect, oval, line, finish } = brush(30, 20, grid);
  poly([[19,11],[30,5],[28,11],[30,17]], teal);
  poly([[9,6],[17,2],[17,7]], teal);
  oval(0,5,24,14,lake);
  oval(0,5,24,12.5,sky);
  rect(6,6,5,.5,shop.steelLight);
  for (const a of [6,9,12,15]) rect(a,16.5,1.5,.5,shop.mistShade);
  line(24,11,28,8,lake,1);
  oval(3, 10, 2, 2, cocoa);
  rect(3, 13, 3, 1, coral);
  for (const a of [12, 16]) poly([[a,6],[a+2.5,6],[a+1.5,10],[a,10]], lake);
  poly([[11,12],[17,12],[16,15],[13,14.5]], teal);
  return finish();
}

export function objectFurniture(name: string): HTMLCanvasElement | undefined {
  if (!sizes[name]) return;
  if (name === 'fish') return fishPlush(2);
  const { x, rect, oval, poly, line, slab, disc, finish } = brush(...sizes[name], 2);
  if (name === 'cushion_round') {
    // A stuffed cushion has a soft crown, a pinched centre and a piped edge.
    disc(0, 1, 24, 10, 3, petal);
    oval(1, 0, 22, 10, shop.fabric);
    oval(6, .5, 14, 3.5, shop.fabricLight);
    oval(5, 1.5, 13, 4, shop.fabric);
    rect(8, 5, 8, .5, shop.fabricShade);
    oval(10.5, 4, 3, 2, shop.fabricShade);
    rect(11, 4.5, 2, 1, shop.fabricLight);
    for (const a of [5, 8, 11, 14, 17]) rect(a, a === 5 || a === 17 ? 11 : 12, 1.5, .5, shop.fabricLight);
    rect(19, 9, 2.5, 2.5, ivory); rect(19.5, 9.5, 1.5, 1, honey);
  } else if (name === 'bed') {
    disc(0, 0, 28, 12, 4, leaf);
    oval(4, 2.5, 20, 7.5, shop.leafShade);
    oval(5, 4, 18, 6, shop.oatSide);
    oval(7, 5, 15, 5, ivory);
    rect(11, 6.5, 4, .5, shop.oatSide);
  } else if (name === 'basket') {
    // Draw the handle before the rim. Its centre remains open to the floor.
    oval(4,0,16,17,shop.biscuitEdge);
    oval(4.5,0,15.5,16,wheat);
    for (let y=2; y<11; y+=.5) {
      const half = Math.round(12 * Math.sqrt(1 - ((y+.25-8)/6)**2))/2;
      x.clearRect(12-half,y,2*half,.5);
    }
    poly([[0,10],[24,10],[22,18],[19,20],[5,20],[2,18]],shop.biscuitEdge);
    poly([[3,11],[24,11],[22,18],[19,19.5],[6,19.5]],wheat);
    for (let i=0; i<4; i++) {
      rect(3+i*5,15,2.5,1.5,custard);
      rect(5+i*4,17,2,1.5,shop.biscuit);
    }
    oval(0,7.5,24,7,maple);
    oval(0,6.5,24,7,shop.biscuit);
    const { cx,cy,rx,ry } = opening;
    oval(cx-rx,cy-ry,rx*2,ry*2,shop.coffee);
    oval(4,9,16,3,cocoa);
    oval(7,10.5,10,1.5,shop.fabricShade);
  } else if (name === 'scratcher') {
    disc(0,14,22,5.5,2.5,timber);
    oval(3,15,14,3.5,shop.biscuitEdge);
    oval(5,14,12,4,shop.woodShade);
    rect(5,3,12,13,shop.woodShade);
    rect(7,3,10,13,maple);
    oval(7,14,10,3.5,maple);
    rect(14.5,3,2,13,shop.biscuitEdge);
    rect(8,14,1,2.5,shop.woodShade); rect(11,4,1,4,shop.woodShade);
    disc(5,0,12,5,1.5,timber);
    oval(8,1.5,6,2,shop.biscuitEdge); oval(9,2,4,1,custard);
    for (const i of [0,2.5,5]) {
      line(7+i,13,9.5+i,9,shop.woodShade,1.5);
      line(7+i,13,9.5+i,9,shop.biscuit,.5);
    }
  } else if (name === 'cattree') {
    disc(0, 22, 22, 5.5, 2.5, timber);
    oval(5, 23, 11, 3, shop.biscuitEdge);
    rect(8, 5, 7, 20, shop.woodShade);
    rect(9, 6, 6, 18, wheat);
    rect(13, 6, 1.5, 18, shop.biscuit);
    for (let y = 8; y < 23; y += 2.5) {
      line(8.5, y+1, 14, y, shop.biscuitEdge, 1);
      line(9, y+.5, 14, y-.5, custard, .5);
    }
    rect(8, 23, 7, 1, maple);
    poly([[4,16.5],[9,16.5],[9,20]],shop.woodShade);
    disc(0,11.5,11,3.5,2,leaf);
    rect(3,12.5,5,.5,shop.leafLight);
    rect(7, 7, 9, 1.5, shop.woodShade);
    disc(0, 0, 22, 5.5, 2.5, linen);
    rect(7, 6, 8, .5, shop.biscuit);
    rect(6, 2, 11, 1.5, shop.porcelain);
  } else if (name === 'cathouse') {
    const door = HOUSE_DOOR, r = door.w / 2, centre = door.x + r;
    // Wood posts and quartered amber glass, under a continuous eave.
    rect(2,12,30,18,shop.oat);
    rect(25,13,7,17,shop.oatSide);
    rect(2,14,30,2,shop.oatSide);
    rect(2,28,30,2,shop.biscuitEdge);
    for (const a of [2,23,30]) {
      rect(a,13,2,17,maple);
      rect(a+.5,15,1.5,14,wheat);
      rect(a+.5,27.5,.5,.5,custard);
    }
    rect(25,18,5,7,maple);
    for (const a of [25.5,28]) {
      rect(a,18.5,1.5,2.5,custard); rect(a,22,1.5,2,honey);
    }
    rect(24.5,24,6,1,shop.woodShade);
    // Stagger the shingle joints on a shallow, flared roof. The small gable
    // projects over the door, keeping the ridge aligned with the arch.
    const tile = [shop.clay, shop.tile, shop.clay, shop.tileSun, shop.clay];
    for (let i=0; i<4; i++) {
      const inset = 6-1.5*i, y = 1+3*i;
      poly([[inset,y],[34-inset,y],[35.5-inset,y+3],[inset-1.5,y+3]],shop.clay);
      const dx = i%2 ? 2 : 4.5;
      for (let j=0, a=inset+dx; a<34-inset; a+=5, j++) {
        const cut = Math.min(4.5,34-inset-a);
        rect(a,y,cut,2.5,tile[(2*i+j)%tile.length]);
        rect(a,y,.5,2.5,shop.clayShade);
        if (cut>=3 && (i+j)%2 === 0) rect(a+1,y,cut-1,.5,shop.tileSun);
      }
      rect(inset-1,y+2.5,36-2*inset,.5,shop.clayEdge);
    }
    rect(5.5,.5,23,1.5,shop.clayShade);
    rect(5.5,.5,23,.5,shop.clayLight);
    rect(0,13,34,1.5,shop.clayShade);
    rect(1,14.5,32,.5,shop.woodShade);
    poly([[3,14.5],[centre,4],[25,14.5]],shop.porcelain);
    line(3,13.5,centre,3,shop.woodShade,1.5);
    line(centre,3,24.5,13.5,shop.woodShade,1.5);
    line(3,13,centre,2.5,shop.clay,1);
    line(centre,2.5,24.5,13,shop.clayLight,1);
    rect(5,14,18,1,wheat);
    for (const x of [4,21.5]) {
      rect(x,16,1,12,shop.oatSide); rect(x+.5,17,.5,4,shop.porcelain);
    }
    oval(11.5,8,5,5,maple); oval(12,8.5,4,4,custard);
    rect(13.5,8.5,1,4,maple); rect(12,10,4,1,maple);
    // Cut the arch out of its wooden jamb so the cat can sleep behind it.
    oval(door.x-1,door.y-1,door.w+2,door.w+2,maple);
    rect(door.x-1,door.y+r,door.w+2,door.h-r,maple);
    for (let y = 0; y < r; y += .5) {
      const half = Math.round(2 * Math.sqrt(r*r - (y+.25-r)**2)) / 2;
      x.clearRect(door.x+r-half, door.y+y, 2*half, .5);
    }
    x.clearRect(door.x, door.y+r, door.w, door.h-r);
  } else if (name === 'tent' || name === 'tent2') {
    const green = name === 'tent2';
    const [light, cloth, fold, hem] = green ? leaf : petal;
    // Both tents use the same three poles and canvas cut. The back corner
    // recedes from the two lower front pegs, and the cap follows the same fold.
    line(11,0,17,8,maple,1.5); line(18,0,12,8,maple,1.5);
    line(11,0,14,4,wheat); line(18,0,15,4,wheat);
    const peak = [15,6], left = [0,29], right = [27,29], back = [32,26.5];
    poly([peak,back,right],fold);
    poly([peak,left,right],cloth);
    poly([[14.5,10],[5,29],[22,29]],shop.coffee);
    poly([[14.5,12],[6,28],[21,28]],cocoa);
    poly([[14,11],[2,28],[5.5,28]],light);
    poly([[15,11],[22,28],[25,28]],light);
    line(18,12,26.5,28.5,hem);
    line(27,28.5,31.5,26,hem);
    for (const x of [0,22]) rect(x,28,5,1,fold);
    // A loose rainfly hangs over the taut door. The front sags more in the
    // middle, with a smaller, raised fold where the cloth turns the corner.
    poly([[7,12.5],[10,9.5],[14,5.5],[16,5.5],[19,8.5],[22.5,12.5],
      [21,13],[8,13]],fold);
    for (const [a,b,w,h] of [[6.5,11,4.5,4],[10.5,11,5,5],[15,11,4.5,4.5],[19,11,4,3.5]]) {
      oval(a,b,w,h,fold);
    }
    poly([[16,6.5],[19,9],[22.5,12.5],[21,13.5],[19.5,13]],cloth);
    poly([[13.5,7],[10,12.5],[11,10]],cloth);
    poly([[16,9],[17,11],[17.5,14],[16.5,13]],cloth);
    rect(12,15.5,2,.5,hem);
    rect(16.5,15,1.5,.5,hem);
    rect(13,5,5,1.5,maple); rect(13,5,5,1,custard);
    poly([[7,26],[20,26],[23,31],[4,31]],cream);
    rect(5,29,17,1,cloth);
    if (green) {
      // The window follows the side panel. No glass protrudes past the seam.
      for (let i=0; i<9; i++) {
        const x0 = 22.5 + Math.round(i * .6) / 2;
        const y = 20+i/2;
        rect(x0,y,3.5,.5,i===0 ? cloth : i===5 ? hem : cream);
        if (i>0) rect(x0+1.5,y,.5,.5,hem);
      }
    } else {
      for (const [a,b] of [[23.5,21.5],[26,21.5],[24,20],[25.5,23]]) oval(a,b,1.5,1.5,cream);
      oval(24.5,21.5,2,1.5,honey);
    }
  } else if (name === 'hangball') {
    disc(0, 22, 17, 4.5, 2.5, timber);
    oval(2, 23, 7, 2, shop.biscuitEdge);
    rect(3, 2, 4, 24, maple);
    rect(3, 12, 4, 11, wheat);
    for (let y = 13; y < 23; y += 2) rect(3,y,4,.5,custard);
    slab(1, 0, 17, 4, 1, maple);
    rect(1.5,3,16,1,shop.woodShade);
    rect(2,0,15,.5,wheat);
    rect(12, 0, 3, 4, shop.fabricShade);
    rect(13.5,0,1,4,shop.fabric);
    rect(3,4,4,1.5,shop.woodShade);
    rect(6,5.5,1,6.5,shop.biscuitEdge);
  } else if (name === 'hangball_ball') {
    rect(3, 0, 1, 9, maple);
    oval(0,8,7,7,shop.fabricShade);
    oval(.5,8,6.5,6,coral);
    line(1, 13, 5, 9, rose, 1);
  } else if (name === 'fishbowl') {
    oval(0, 2, 22, 20, sky);
    rect(5, 1, 12, 4, sky);
    slab(4, 0, 14, 2, 1, lake);
    oval(1, 5, 20, 16, lake);
    rect(2, 5, 18, 3, sky);
    oval(4,18,14,3,shop.mistShade);
    oval(5,17.5,12,3,custard);
    oval(7,18.5,3,1.5,wheat);
    line(17,17,19,13,shop.mistLight,1);
    line(16,17,15,15,shop.leafShade,1);
    rect(6,1,9,.5,shop.steelLight);
    oval(6, 10, 8, 5, honey);
    poly([[13,12.5],[17,10],[17,15]], shop.fire);
    rect(9,14,3,1,shop.fire);
    rect(9,10,2,.5,custard);
    rect(8, 11.5, 1, 1, cocoa);
    oval(4, 8.5, 1.5, 1.5, cream);
    oval(6, 6, 1, 1, cream);
  }
  return finish();
}

export function objectToy(name: string): HTMLCanvasElement {
  const { x, rect, oval, line, poly, finish } = brush(24, 24);
  if (name === 'fish') {
    x.imageSmoothingEnabled = false;
    x.drawImage(fishPlush(2), 0, 3, 24, 16);
  } else if (name === 'yarn') {
    line(12, 18, 16, 22, berry, 2); line(16, 22, 22, 19, berry, 2);
    oval(1,1,20,20,shop.fabricEdge);
    oval(2,1,19,18,coral);
    line(7,5,11,2,shop.fabricLight,1);
    line(2, 13, 13, 2, rose, 2);
    line(6, 17, 17, 6, rose, 2);
    line(2, 7, 7, 12, berry, 2);
    line(12, 13, 17, 18, berry, 2);
  } else if (name === 'mouse') {
    line(16, 13, 21, 16, berry, 2); line(21, 16, 18, 20, berry, 2);
    rect(13, 20, 7, 2, berry);
    oval(4,7,15,11,shop.woodShade);
    oval(4,7,15,9,wheat);
    poly([[0,15],[7,9],[10,18],[2,17]], wheat);
    oval(8,4,7,8,shop.fabricShade);
    oval(9,5,5,5,shop.fabric);
    rect(5, 12, 2, 2, cocoa); rect(0, 15, 2, 2, berry);
  } else {
    line(1, 22, 12, 11, maple, 2);
    poly([[10,13],[12,5],[21,0],[20,8],[15,12]], coral);
    poly([[11,13],[19,10],[24,12],[17,16]], sage);
    line(13,10,18,4,rose,1);
    line(16,13,21,12,shop.leafShade,1);
    oval(8,10,5,5,shop.brass);
    oval(9,10,4,4,honey);
    rect(10,11,2,1,custard);
  }
  return finish();
}

export function objectSack(): HTMLCanvasElement {
  const { rect, oval, poly, finish } = brush(42, 40);
  // The bag rests on a broad base and leans slightly towards the belt.
  poly([[14,14],[33,14],[33,17],[39,24],[41,29],[41,34],[38,37],
    [33,39],[8,39],[3,37],[1,34],[1,29],[4,24],[13,17]], shop.teaStitch);
  poly([[14,15],[32,15],[32,18],[38,25],[40,30],[39,34],[35,36],
    [29,37],[9,37],[4,35],[2,32],[2,29],[5,24],[13,18]], shop.oatSide);
  poly([[15,16],[30,16],[36,25],[37,30],[35,33],[28,35],[12,35],
    [6,33],[4,30],[6,24]], shop.oat);
  poly([[16,17],[21,17],[12,26],[14,21]], shop.porcelain);
  poly([[26,17],[30,17],[33,25]], shop.oatSide);
  poly([[4,34],[11,31],[8,34]], shop.oatSide);
  // Keep the opening clear at (27,12). The front layer starts at row 13.
  poly([[10,9],[38,9],[35,16],[31,18],[15,17]], shop.teaStitch);
  oval(10,4,29,11,shop.porcelain);
  oval(13,6,24,7,shop.tea);
  oval(15,8,20,5,shop.cocoa);
  poly([[10,10],[16,13],[29,14],[38,11],[35,15],[30,16],[15,16]], shop.oat);
  poly([[14,12],[18,13],[19,16],[16,16]], shop.oatSide);
  poly([[27,14],[34,12],[31,16],[26,16]], shop.porcelain);
  rect(14,16,20,2,shop.fabricShade);
  rect(17,16,14,1,shop.fabric);
  // Short loose ends of the drawstring, tucked to the left of the cuff.
  poly([[14,16],[10,15],[6,16],[5,20],[10,20],[15,18]], shop.fabricShade);
  poly([[14,17],[11,22],[8,23],[12,25],[16,18]], shop.fabricShade);
  poly([[16,17],[15,23],[18,25],[18,18]], shop.fabric);
  rect(7,16,4,2,shop.fabric);
  rect(13,15,4,4,shop.fabricEdge);
  rect(13,15,3,3,shop.fabric);
  return finish();
}

export const MIXER_AXIS = 8.5;

export function objectProp(name: string, tier: number): HTMLCanvasElement {
  const { rect, slab, oval, poly, line, finish } = brush(22, 24, 2);
  // Keep the broad enamel surfaces quiet so the moving whisk and baking
  // shells read at shop scale. Reserve the dark tones for points of contact.
  const [glint, paint, shade] = [steel, leaf, steel, timber][tier];
  function feet() {
    for (const a of [2, 16]) {
      rect(a,19,4,5,maple);
      rect(a,20,4,1,shop.woodShade);
    }
  }
  function dial(a: number, b: number, shadow: string) {
    oval(a,b+.5,3,3,shadow);
    oval(a,b,3,3,cream);
  }
  function buns(y: number) {
    [petal,glaze,leaf].forEach(([light,body,foot],i) => {
      const a = 4+5*i;
      slab(a,y,4,3.5,1.5,foot);
      slab(a,y,4,2,1,body);
      rect(a+2,y+.5,1,.5,light);
      rect(a,y+1.5,4,.5,foot);
      rect(a,y+2,4,.5,cream);
    });
  }
  if (name === 'mixer') {
    slab(1,21,20,3,1.5,paint);
    rect(2.5,23.5,17,.5,shade);
    if (tier === 0 || tier === 2) {
      rect(15,6,5,16,paint);
      rect(15,8,5,1.5,shade);
      rect(MIXER_AXIS-2,7,4,2.5,maple);
      slab(2,2,18,7,3.5,shade);
      slab(2,2,18,6,3,paint);
      rect(5,5,6,1,cream);
      dial(14.5,4,shade);
      if (tier === 2) {
        slab(6,1,9,2,1,shade);
        rect(16,12,3,5,shade);
        rect(16,13,3,1.5,cream);
      }
    } else if (tier === 1) {
      rect(19,6,2,16,shade);
      rect(15,5,6,2,shade);
      slab(4.5,4,13,5,2,paint);
      rect(6.5,8,9,1.5,shade);
      for (const [a,b] of [[7.5,10],[11,10.5],[13.5,10],[9,11.5]]) rect(a,b,1,1,wheat);
    } else {
      line(10,13,19,2,maple,2);
      line(14,10,19,2,wheat);
    }
    // The sifter and the hand-mixing bowl sit on the centre of the scale.
    // The electric models offset the bowl to make room for the motor housing.
    const cx = tier === 0 || tier === 2 ? MIXER_AXIS : 11;
    // Mirror each row below the lip. On a 45° slope a polygon's half-open
    // fill rule otherwise drops the pixel on the right edge of every row.
    const bowlRadii = [13,13,13,13,12,12,12,11,10,9,8,7]; // native pixels
    bowlRadii.forEach((radius, row) => rect(cx-radius/2,15+row/2,radius,.5,shop.mist));
    poly([[cx-7,14],[cx-5,14],[cx-4,18],[cx-2,21],[cx-3,21],[cx-6,18]],shop.mistShade);
    poly([[cx+3,15],[cx+5.5,15],[cx+5,17.5],[cx+2.5,20],[cx+1,20]],shop.mistLight);
    // The far rim sits behind the wires. The near lip overlaps the batter.
    oval(cx-7.5,11.5,15,3.5,shop.steelShade);
    oval(cx-6.5,12,13,2.5,shop.steelLight);
    oval(cx-5,12.5,10,2,shop.enamelLight);
    if (tier === 3) {
      poly([[7,14],[12,6],[16,9],[12,14]],shop.biscuitEdge);
      poly([[7,14],[12,6],[15.5,8.5],[11,14]],honey);
    }
    slab(cx-7.5,13.5,15,1.5,.5,shop.steelShade);
  } else if (name === 'piping') {
    const y = tier ? 12 : 15;
    if (tier) feet();
    if (tier === 3) {
      rect(14,10,3,3,maple);
      oval(10,0,11,11,shop.leafShade);
      oval(10.5,0,10,10,shop.leaf);
      oval(11,1,9,9,ivory);
      for (const [a,b] of [[12,4],[15,2],[16,5],[14,6]]) oval(a,b,3,3,shop.leafShade);
      oval(14,4,3,3,honey);
    }
    slab(0,y,22,9,1.5,shade);
    slab(0,y,22,7.5,1.5,tier === 2 ? glint : shop.enamelLight);
    rect(2,y+7.5,18,.5,paint);
    for (const a of [3,9,15]) for (const b of [y+1,y+4.5]) {
      const green = tier === 2 && b===y+1;
      slab(a,b,4,2.5,1,green ? shop.leafShade : shop.fabricShade);
      oval(a,b-.5,4,2.5,green ? shop.leaf : shop.fabric);
      rect(a+2,b,1,.5,green ? shop.leafLight : shop.fabricLight);
    }
    if (tier === 1) poly([[18,y],[22,y],[22,y+4]],wheat);
  } else if (name === 'oven') {
    const top = [7,6,3,2][tier];
    const [,body,side] = [glaze,leaf,steel,timber][tier];
    feet();
    slab(0,top,22,22-top,2.5,side);
    // Reveal one native pixel of the existing shadow on the pale oven only.
    slab(0,top,tier === 0 ? 21.5 : 22,21-top,2.5,body);
    rect(3,top+1.5,10,1,cream);
    if (tier === 1) slab(1,3,20,3,1,wheat);
    if (tier === 2) for (const a of [16,18,20]) rect(a,6,1,2,cream);
    if (tier === 3) for (const a of [3,9,15]) rect(a,1,4,1,maple);
    const door = (y: number, h: number) => {
      const a = y-h/2;
      slab(2,a,14,h,1.5,maple);
      slab(3,a+1,12,h-2,1,shop.fire);
      const rack = y + (h>8 ? 2.5 : 1.5);
      rect(3,rack-2,12,2,honey);
      for (const x of [4.5,9.5]) {
        slab(x,rack-3,4,3,1.5,custard);
        rect(x,rack-1,4,1,shop.biscuit);
      }
      rect(3,rack,12,.5,shop.hearth);
      dial(17.5,y-2,side);
    };
    if (tier === 3) { door(9.5,7); door(17.5,7); }
    else door([16.5,16,14.5][tier],tier === 2 ? 12 : 9);
  } else if (tier === 3) {
    slab(1,0,20,24,2,shade);
    slab(1.5,0,19.5,23,2,paint);
    rect(3,4,15,18,shop.mistShade);
    rect(4,4.5,14,17,shop.mistLight);
    rect(19,10,1,5,cream);
    rect(5,1.5,6,1,cream);
    for (const y of [5,10.5,16]) { buns(y); rect(3,y+4,15,1,cream); }
  } else {
    feet();
    if (tier === 1) {
      rect(17,6,3,14,shade); rect(18,6,2,14,paint);
      rect(10,5,10,2,shade);
      poly([[8,15],[10,7],[15,4],[17,7],[13,12]],shop.biscuitEdge);
      poly([[9,14],[12,7],[15,4],[17,7],[13,12]],shop.biscuit);
      poly([[14,5],[14,1],[19,3],[16,6]],shop.fabricShade);
      line(14,4,16,5,shop.cocoa,1);
      oval(6,15,6,3,shop.fabric);
      rect(7,16.5,4,.5,shop.fabricShade);
    } else {
      const [,box,crease] = tier === 0 ? petal : steel;
      slab(2,5,18,14,1.5,box);
      rect(3,7,16,5,custard);
      if (tier === 2) {
        // Two matching folds, gathered into a small knot above the window.
        for (const side of [-1, 1]) {
          const fold = (points: number[][], color: string) =>
            poly(points.map(([dx, y]) => [11 + side * dx, y]), color);
          fold([[.5,4.5],[4,3],[5.5,3],[5.5,7],[5,8],[.5,6.5]],shop.fabricShade);
          fold([[.5,4.5],[4,3],[5,3],[5,6.5],[3,5.5],[.5,5.5]],shop.fabric);
          fold([[1,6],[3,6],[5,7.5]],shop.fabricEdge);
        }
        slab(9.5,4,3,3,1,shop.fabricEdge);
        slab(9.5,4,2.5,2.5,.5,shop.fabric);
        rect(10,4.5,1,.5,shop.fabricLight);
      }
      rect(3,11,16,3,cream);
      buns(10);
      rect(2,14,18,3,box);
      rect(2,14,18,.5,crease);
      rect(9,14,4,3,cream);
    }
    slab(0,17,22,4,1,wheat);
    rect(1,17,20,1.5,custard);
  }
  return finish();
}

// The codex button and all patting upgrades share one flat paw print.
export const PAW_PRINT = [
  '..pp..pp..',
  '..pp..pp..',
  '..........',
  'pp......pp',
  'pp..pp..pp',
  '...pppp...',
  '..pppppp..',
  '.pppppppp.',
  '.pppppppp.',
  '..pp..pp..',
];
export const PAW_INK = '#DB7397';

export function objectPat(variant: string): HTMLCanvasElement {
  const { rect, finish } = brush(12, 12);
  const color = variant === 'click2' ? '#CC5586' : PAW_INK;
  PAW_PRINT.forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell === 'p') rect(x + 1, y + 1, 1, 1, color);
  }));
  // Only the corner marks change with the upgrade.
  const cross = (x: number, y: number, ink: string) => {
    rect(x - 1, y, 3, 1, ink); rect(x, y - 1, 1, 3, ink);
  };
  const dash = shop.steelShade;
  if (variant === 'click2') cross(10, 1, honey);
  if (variant === 'click3') { rect(0, 9, 1, 2, teal); rect(1, 11, 2, 1, teal); rect(1, 10, 1, 1, teal); }
  if (variant === 'click4') { rect(10, 1, 1, 2, teal); rect(11, 0, 1, 4, teal); }
  if (variant === 'click5') { rect(0, 0, 3, 1, dash); rect(0, 2, 2, 1, dash); }
  if (variant === 'pct1') { for (const x of [0, 10]) { rect(x, 6, 2, 1, dash); rect(x, 8, 2, 1, dash); } }
  if (variant === 'pct2') cross(10, 10, teal);
  if (variant === 'pct3') { rect(9, 0, 1, 1, shop.clay); rect(11, 0, 1, 1, shop.clay); rect(9, 1, 3, 1, shop.clay); rect(10, 2, 1, 1, shop.clay); }
  return finish();
}
