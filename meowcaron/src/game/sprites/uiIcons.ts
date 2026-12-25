import { shop } from '../shopPalette';
import { toolInks, tools } from './toolArt';
import { drawTemplate, makeCanvas, productionIconCanvas, shelfMacaronCanvas } from './pixel';

// One cell is one native pixel. Keep silhouettes legible on both the toolbar and stage.
const ink = {
  '#': shop.coffee, p: '#DB7397', t: '#489286', b: shop.steelShade, v: '#856498',
  o: '#CF792E', y: '#F8BF4C', r: shop.clay, l: shop.sky, w: shop.cream,
};
const art = {
  ...tools,
  sparkle: [
    '.....o..',
    '..o.oyo.',
    '..y..o..',
    '.oyo....',
    'oywyo.o.',
    '.oyo.oyo',
    '..y...o.',
    '..o.....',
  ],
  hourglass: [
    '.######.',
    '.byyyyb.',
    '.b.y..b.',
    '..byyb..',
    '..b..b..',
    '.b.yy.b.',
    '.byyyyb.',
    '.######.',
  ],
  rainbow: [
    '..........',
    '...pppp...',
    '..pyyyyp..',
    '.pyttttyp.',
    '.ytbbbbty.',
    'ptb....btp',
    'ytb....bty',
    'tb......bt',
    'wwl....lww',
    '..........',
  ],
  yarn: [
    '...ppp....',
    '..ppp.p...',
    '.ppp.ppp..',
    '.pp.pp.pp.',
    '.p.pp.ppp.',
    '.ppp.pp.p.',
    '..p.pp.p..',
    '...pppp...',
    '.....p..p.',
    '......pp..',
  ],
  star: [
    '...oo...',
    '...yy...',
    'ooyyyyoo',
    'oyyyyyyo',
    '.oyyyyo.',
    '..yyyo..',
    '.oy..yo.',
    '.o....o.',
  ],
  dust: [
    '...vv...',
    '...vv...',
    '..vvvv..',
    'vvvwwvvv',
    'vvvwwvvv',
    '..vvvv..',
    '...vv...',
    '...vv...',
  ],
  speaker: [
    '...b....',
    '..bb..b.',
    '.bbb.b.b',
    'bbbb.b.b',
    'bbbb.b.b',
    '.bbb.b.b',
    '..bb..b.',
    '...b....',
  ],
  muted: [
    '...b....',
    '..bb....',
    '.bbb.r.r',
    'bbbb..r.',
    'bbbb..r.',
    '.bbb.r.r',
    '..bb....',
    '...b....',
  ],
  coffee: [
    '..#.#...',
    '.#.#....',
    '........',
    '########',
    '######.#',
    '########',
    '.####...',
    '#######.',
  ],
  check: [
    '........',
    '......tt',
    '.....ttt',
    'tt..ttt.',
    'tttttt..',
    '.tttt...',
    '..tt....',
    '........',
  ],
  empty: [
    '..####..',
    '.#....#.',
    '#......#',
    '#......#',
    '#......#',
    '#......#',
    '.#....#.',
    '..####..',
  ],
  external: [
    '..####',
    '....##',
    '...#.#',
    '..#..#',
    '.#....',
    '#.....',
  ],
};
export type UiIcon = keyof typeof art | 'heart' | 'macaron';

export function uiIconCanvas(name: UiIcon): HTMLCanvasElement {
  if (name === 'heart') return productionIconCanvas('heart');
  if (name === 'macaron') return shelfMacaronCanvas('rose');
  const rows = art[name];
  const canvas = makeCanvas(rows[0].length, rows.length);
  drawTemplate(canvas.getContext('2d')!, rows, 0, 0, name in tools ? toolInks : ink);
  return canvas;
}
