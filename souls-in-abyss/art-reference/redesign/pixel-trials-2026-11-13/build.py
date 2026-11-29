"""Deterministic resolution study; no generative redraw or production integration."""
from pathlib import Path
from collections import deque
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent / 'approved-2026-11-12/creature-color-variants.png'
source = Image.open(SOURCE).convert('RGB')
specs = [
    ('flower-spirit', 'Flower spirit', (72, 112, 390, 427), (32, 48)),
    ('mimic-pup', 'Mimic pup', (422, 139, 802, 417), (32, 48)),
    ('antler-dragon', 'Antler dragon', (1090, 493, 1745, 811), (96, 128)),
]

def cutout(im):
    # Remove only edge-connected warm paper; preserve pale enclosed body areas.
    w, h = im.size
    pixels = im.load()
    seen = set()
    queue = deque([(x, y) for x in range(w) for y in (0, h-1)] +
                  [(x, y) for y in range(h) for x in (0, w-1)])
    while queue:
        x, y = queue.popleft()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
            continue
        r, g, b = pixels[x, y]
        if not (r > 237 and g > 227 and b > 215 and max(r,g,b)-min(r,g,b) < 32):
            continue
        seen.add((x,y))
        queue.extend(((x-1,y),(x+1,y),(x,y-1),(x,y+1)))
    alpha = Image.new('L', im.size, 255)
    for xy in seen:
        alpha.putpixel(xy, 0)
    result = im.convert('RGBA')
    result.putalpha(alpha)
    return result

cutouts = [cutout(source.crop(box)) for _, _, box, _ in specs]
# Learn a shared 40-color palette from opaque artwork, excluding paper.
samples = [p[:3] for im in cutouts for p in im.getdata() if p[3] == 255]
strip = Image.new('RGB', (len(samples), 1))
strip.putdata(samples)
palette = strip.quantize(colors=40, method=0)
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 22)
small = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 16)
sheet = Image.new('RGB', (1440, 1060), '#f6f1e8')
draw = ImageDraw.Draw(sheet)
draw.text((30, 20), 'PIXEL STUDY  /  original shape + shared palette', font=font, fill='#49483f')
draw.text((30, 55), 'Resolution comparison — unapproved trials, not finished game sprites', font=small, fill='#76786a')
records = []
html_rows = []
for i, ((slug, title, box, sizes), original) in enumerate(zip(specs, cutouts)):
    source.crop(box).save(ROOT / f'{slug}-source.png')
    y = 100 + i * 315
    draw.text((30, y), title + ' / source', font=small, fill='#49483f')
    thumb = source.crop(box)
    thumb.thumbnail((410, 265))
    sheet.paste(thumb, (30+(410-thumb.width)//2, y+30+(265-thumb.height)//2))
    cards = [f'<figure><img class="source" src="{slug}-source.png"><figcaption>配色稿原圖</figcaption></figure>']
    for j, size in enumerate(sizes):
        scale = (size-4) / max(original.size)
        wh = tuple(max(1, round(v*scale)) for v in original.size)
        reduced = original.resize(wh, Image.LANCZOS)
        alpha = reduced.getchannel('A').point(lambda a: 255 if a >= 150 else 0)
        rgb = reduced.convert('RGB').quantize(palette=palette, dither=0).convert('RGBA')
        rgb.putalpha(alpha)
        sprite = Image.new('RGBA', (size,size))
        sprite.paste(rgb, ((size-wh[0])//2, (size-wh[1])//2))
        # Explicit pixel touchups: restore the two glowing eyes lost to reduction.
        if slug in ('flower-spirit', 'mimic-pup'):
            eyes = ((190-72,230-112),(226-72,230-112)) if slug == 'flower-spirit' else ((540-422,263-139),(586-422,263-139))
            ink = ImageDraw.Draw(sprite)
            for ex, ey in eyes:
                px = round(ex*scale)+(size-wh[0])//2
                py = round(ey*scale)+(size-wh[1])//2
                ink.line((px,py-1,px,py+1), fill='#d8ae62', width=1)
                ink.point((px,py), fill='#ffe4a0')
        name = f'{slug}-{size}.png'
        sprite.save(ROOT/name)
        factor = min(8, 260//size)
        enlarged = sprite.resize((size*factor,size*factor), Image.NEAREST)
        x = 500+j*460
        draw.text((x, y), f'{size} x {size} / {factor}x nearest-neighbor', font=small, fill='#49483f')
        sheet.paste(enlarged, (x+(350-enlarged.width)//2,y+32), enlarged)
        sheet.paste(sprite, (x+300,y+180),sprite)
        draw.text((x+300,y+160), '1x', font=small, fill='#76786a')
        records.append({'file':name,'canvas':[size,size],'opaque_colors':len({p[:3] for p in sprite.getdata() if p[3]}),'source_crop':box})
        cards.append(f'<figure><img class="pixel" style="width:{size*factor}px" src="{name}"><figcaption>{size} × {size} · {factor} 倍</figcaption><img class="pixel" src="{name}"><figcaption>實際 1 倍</figcaption></figure>')
    html_rows.append(f'<section><h2>{title}</h2><div class="row">'+''.join(cards)+'</div></section>')
sheet.save(ROOT/'comparison.png')
(ROOT/'manifest.json').write_text(json.dumps({'source':str(SOURCE.relative_to(ROOT.parent)),'method':'edge-connected paper removal; aspect-preserving reduction; shared 40-color quantization; binary alpha; nearest-neighbor display','status':'resolution trials; eye highlights retouched; remaining contours not production-ready','assets':records},ensure_ascii=False,indent=2)+'\n')
(ROOT/'index.html').write_text('''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Souls in Abyss 像素試版</title><style>body{background:#f6f1e8;color:#49483f;font:16px system-ui;margin:32px auto;max-width:1400px;padding:0 20px}h1{font-size:28px}section{border-top:1px solid #cccbbd;margin-top:30px}.row{display:flex;gap:24px;align-items:center;flex-wrap:wrap}figure{margin:0;flex:1;min-width:280px;text-align:center}img{max-width:100%}.source{max-height:265px}.pixel{image-rendering:pixelated}figcaption{margin:10px;color:#717363}</style><h1>三隻生物 · 像素解析度試版</h1><p>以多色配色稿直接縮格，保留比例；共用 40 色候選色票、無抖色、整數倍放大。這是解析度比較，尚未逐格精修或整合遊戲。</p>'''+''.join(html_rows))
print(json.dumps(records, indent=2))
