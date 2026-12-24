import { artSrc, texture } from './sprites';
import { layer } from './creature-motion/pixels';

/** Field sprites share the battle palette. All five races face right. */
export const heroArtUrl = (race: string): string => `./sprites/field/hero/${race}.png`;

// Small corrections on the original field grid, sampled from adjacent fabric.
// Each triple is [x, y, neighbour offset]. No filtering or cascading changes.
const stitches: Record<string, number[][]> = {
  human: [[24,21,1],[41,22,-1],[19,23,1],[16,29,-1],[33,67,-1],[8,72,1],[1,73,-1]],
  elf: [[23,41,1],[49,58,-1],[30,89,1],[28,115,1],[47,116,1]],
  dwarf: [[18,19,-1],[24,29,1],[33,34,-1],[1,63,-1],[42,87,-1],[55,91,1]],
  giant: [[26,4,-1],[15,11,1],[58,17,1],[27,31,-1],[35,36,1],[40,50,1],[11,57,-1],
    [35,64,1],[70,79,1],[23,127,1]],
  undead: [[4,30,-1],[25,59,1],[53,73,1],[15,74,1],[30,74,1],[58,77,1],[15,86,1]],
};

// Native pixels, before area lighting and limb separation. Use each sprite's
// own swatches. Never filter by brightness: the same ivory can be a stray
// cheek pixel, a folded cuff or a reflection in a lens.
function retouch(c: CanvasRenderingContext2D, race: string) {
  function ink(color: string, ...runs: [number, number, number?, number?][]) {
    c.fillStyle = color;
    for (const [x,y,w=1,h=1] of runs) c.fillRect(x,y,w,h);
  }
  function eyes(left: number, right: number, y: number, iris = '#4b3d42', lower = '#5f5050') {
    ink(iris, [left,y,2,4], [right,y,2,4]);
    ink(lower, [left,y+4,2], [right,y+4,2]);
  }
  const skin = '#e2b18b', tan = '#bc9278', umber = '#9f7868';
  const bone = '#e4d1b9', shade = '#cdb99f', shadow = '#8f7974';
  switch (race) {
    case 'human':
      ink(skin, [19,29,2], [22,32,2], [35,28], [34,28,1,4], [33,32],
        [42,26,1,7], [41,32], [32,38,7]);
      eyes(32,40,27);
      ink(shade, [37,61]);
      // The far fist is below the blue sleeve. Keep the pale cuff on the near arm.
      ink(skin, [48,66,4], [49,67,4,3], [49,70,2], [14,78]);
      ink(tan, [47,66], [48,67,1,3], [47,69], [48,70], [51,70], [15,79,3]);
      ink(umber, [46,66,1,4], [47,67,1,2], [46,70,2], [52,70], [48,71,3], [17,76,1,2]);
      break;
    case 'elf':
      ink(shade, [27,9]);
      ink(bone, [43,49]);
      ink(skin, [15,32], [35,32,1,4], [40,34], [41,32,1,5],
        [33,37,2], [42,37], [43,38], [41,42], [35,43,5]);
      eyes(33,42,32,'#4e4d5c','#756779');
      ink(skin, [25,77], [26,79,1,3]);
      ink('#d8b376', [33,59], [24,61], [55,87], [14,98]);
      break;
    case 'dwarf':
      // Keep the shadow under the brim, with both eyes above the moustache.
      ink('#d4ac89', [32,20,1,5], [33,24,2], [40,21], [44,22,1,2], [42,28]);
      ink(tan, [32,19], [41,18,2], [43,19,1,4], [44,21]);
      eyes(33,41,19);
      ink(bone, [24,31,2], [24,32], [54,30], [53,41,1,2], [33,46]);
      break;
    case 'giant':
      ink(skin, [52,21,2], [45,27,2], [55,27], [57,27,1,10],
        [44,28,5,6], [53,28,4,6], [55,36,2,2], [45,37,2,2], [50,38,2]);
      for (const x of [45,54]) {
        ink(shadow, [x,28,3,5]);
        ink('#45485b', [x+1,28,1,5], [x,29,3,3]);
      }
      ink(umber, [29,34], [30,35,2], [32,37], [57,37], [55,38,2], [45,39,2]);
      ink(shadow, [45,40], [57,38], [55,39,3], [56,40]);
      // Model the fist with the thumb crease and one connected lower shadow.
      ink(skin, [31,88], [17,89], [16,90,1,8], [34,92,1,3], [24,100,1,2],
        [19,101], [21,102], [79,91,1,5], [71,92,1,4], [76,101]);
      ink(umber, [30,95,2], [20,102,2], [24,103,6], [30,102], [69,100,5,2], [70,102,3]);
      // Preserve the toe shapes, closing isolated pinholes in the shaded foot.
      ink('#af9e8d', [37,121], [57,121], [58,127]);
      ink(shade, [23,127], [54,125,4], [53,126,6,2]);
      break;
    case 'undead':
      // Larger empty sockets in the skull, with an ivory bridge between them.
      ink(shade, [22,34]);
      ink(bone, [32,21,6,7], [42,21,5,7], [34,28,2], [46,29], [32,30,2],
        [43,30,3], [43,31,1,2]);
      for (const x of [33,43]) {
        ink('#363544', [x+1,21,2,6], [x,22,4,4]);
        ink('#45485b', [x+1,23,2,3]);
      }
      // Separate phalanges with shadow. Light bone is a continuous plane.
      ink(bone, [47,61], [51,64], [28,66,2,5], [27,71,4], [34,68,1,2], [36,67], [37,68,2], [37,69],
        [26,74], [30,74], [23,78,3,4], [28,78,2,6], [32,80,1,3],
        [51,74,1,4], [50,78,2], [55,71,1,2], [43,78,1,3], [44,79,1,2],
        [42,88], [42,89,2,6], [25,94]);
      ink(shadow, [26,78,1,5], [30,78,1,5]);
      ink(shade, [25,82], [26,83,1,2], [28,84,3], [32,83], [50,79]);
      break;
  }
}

const frames = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
export function heroFrame(race: string, src: HTMLImageElement) {
  const cached = frames.get(src);
  if (cached) return cached;
  const c = layer(src.naturalWidth, src.naturalHeight);
  c.drawImage(src, 0, 0);
  for (const [x,y,dx] of stitches[race] ?? []) c.drawImage(src, x+dx,y,1,1, x,y,1,1);
  if (race === 'dwarf') c.clearRect(50,12,4,2); // detached tip of the old pick
  retouch(c, race);
  frames.set(src, c.canvas);
  return c.canvas;
}

// Creation and the equipment card use the same frame as the battlefield.
const portraits = new Map<string,string>();
export function heroPortrait(race: string) {
  const url = heroArtUrl(race);
  if (!portraits.has(race)) {
    const original = artSrc(url);
    portraits.set(race, original);
    const src = texture(url);
    const ready = () => {
      const portrait = heroFrame(race, src).toDataURL();
      portraits.set(race, portrait);
      for (const el of document.querySelectorAll('[data-portrait]')) {
        if (el.getAttribute('data-portrait') === race)
          el.setAttribute(el.tagName === 'IMG' ? 'src' : 'href', portrait);
      }
    };
    if (src.complete && src.naturalWidth) ready();
    else src.addEventListener('load', ready, { once: true });
  }
  return portraits.get(race)!;
}
