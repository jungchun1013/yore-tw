"""Merge similar colors using bounded CIELAB Delta E 76 clusters."""
from pathlib import Path
from collections import Counter
from math import sqrt
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'color-merge'
THRESHOLDS = (6, 10, 14)
PROTECTED = {(216, 174, 98), (255, 228, 160)}  # Explicit eye touchups.

def lab(rgb):
    c = [v / 255 for v in rgb]
    r, g, b = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]
    xyz = ((.4124564*r+.3575761*g+.1804375*b)/.95047,
           .2126729*r+.7151522*g+.0721750*b,
           (.0193339*r+.1191920*g+.9503041*b)/1.08883)
    x, y, z = [v ** (1/3) if v > (6/29)**3 else v/(3*(6/29)**2)+4/29 for v in xyz]
    return (116*y-16, 500*(x-y), 200*(y-z))

def mapping(counts, threshold):
    colors = sorted(counts)
    coords = {c: lab(c) for c in colors}
    def distance(a, b):
        return sqrt(sum((x-y)**2 for x,y in zip(coords[a], coords[b])))
    groups = [[c] for c in colors if c not in PROTECTED]
    while True:
        choices = []
        for i, a in enumerate(groups):
            for j in range(i+1, len(groups)):
                # Complete-link bound prevents chains merging distant shades.
                diameter = max(distance(x,y) for x in a for y in groups[j])
                if diameter < threshold:
                    choices.append((diameter, i, j))
        if not choices:
            break
        _, i, j = min(choices)
        groups[i] += groups.pop(j)
    groups += [[c] for c in colors if c in PROTECTED]
    result = {}
    for group in groups:
        # Weighted medoid selects an actual source color, no invented average.
        representative = min(group, key=lambda c: (sum(counts[v]*distance(c,v)**2 for v in group), c))
        for c in group:
            result[c] = representative
            assert distance(c, representative) < threshold or c == representative
    return result

def main():
    OUT.mkdir(exist_ok=True)
    files = sorted(p for p in ROOT.glob('*.png') if p.stem.rsplit('-', 1)[-1] in ('32','48','96','128'))
    images = {p.name: Image.open(p).convert('RGBA') for p in files}
    counts = Counter(p[:3] for im in images.values() for p in im.getdata() if p[3])
    report = {'metric':'CIELAB Delta E 76, D65', 'clustering':'complete-link; weighted source-color medoid', 'protected_rgb':sorted(PROTECTED), 'thresholds':{}}
    variants = {}
    for threshold in THRESHOLDS:
        color_map = mapping(counts, threshold)
        stats = {}
        for name, im in images.items():
            out = Image.new('RGBA', im.size)
            out.putdata([(*color_map[p[:3]],p[3]) if p[3] else p for p in im.getdata()])
            assert out.getchannel('A').tobytes() == im.getchannel('A').tobytes()
            assert out.size == im.size
            assert all(a == b for a,b in zip(im.getdata(),out.getdata()) if a[:3] in PROTECTED)
            out.save(OUT / name.replace('.png',f'-de{threshold}.png'))
            variants[(name,threshold)] = out
            stats[name] = {'before':len({p[:3] for p in im.getdata() if p[3]}),'after':len({p[:3] for p in out.getdata() if p[3]})}
        report['thresholds'][threshold] = {'assets':stats,'palette_map':{','.join(map(str,c)):v for c,v in color_map.items()}}
    font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 20)
    small = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 16)
    sheet = Image.new('RGB',(1440,1010),'#f6f1e8')
    d = ImageDraw.Draw(sheet)
    d.text((24,18),'COLOR CLEANUP / same pixels, fewer near-identical colors',font=font,fill='#49483f')
    chosen = ['flower-spirit-48.png','mimic-pup-48.png','antler-dragon-128.png']
    rows = []
    for row,name in enumerate(chosen):
        y = 65+row*310
        d.text((24,y),name,font=small,fill='#49483f')
        cells = []
        for col,t in enumerate((0,*THRESHOLDS)):
            im = images[name] if not t else variants[(name,t)]
            n = len({p[:3] for p in im.getdata() if p[3]})
            label = ('Before' if not t else f'Delta E < {t}')+f' / {n} colors'
            x = col*360+24
            d.text((x,y+28),label,font=small,fill='#49483f')
            factor = 5 if im.width==48 else 2
            enlarged = im.resize((im.width*factor,im.height*factor),Image.NEAREST)
            sheet.paste(enlarged,(x+30,y+52),enlarged)
            src = '../'+name if not t else name.replace('.png',f'-de{t}.png')
            cells.append(f'<figure><img src="{src}" width="{im.width*factor}"><figcaption>{label}</figcaption></figure>')
        rows.append('<h2>'+name+'</h2><div>'+''.join(cells)+'</div>')
    sheet.save(OUT/'comparison.png')
    (OUT/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    (OUT/'index.html').write_text('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>像素色差合併</title><style>body{background:#f6f1e8;color:#49483f;font:16px system-ui;padding:24px}div{display:flex;flex-wrap:wrap;gap:24px}figure{margin:0;min-width:270px;text-align:center}img{image-rendering:pixelated}h2{font-size:18px;margin-top:32px}</style><h1>像素色差合併比較</h1><p>原版／ΔE76 &lt; 6／&lt; 10／&lt; 14。固定輪廓與透明度，保護眼睛亮點；只合併近色，不模糊或移動像素。</p>'+''.join(rows))
    print(json.dumps({t:report['thresholds'][t]['assets'] for t in THRESHOLDS},indent=2))

if __name__ == '__main__':
    main()
