"""Reproducible pixel conversion of the accepted character/creature references."""
from pathlib import Path
from collections import deque, Counter
import importlib.util
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
REF = ROOT.parent/'approved-2026-11-12'
spec = importlib.util.spec_from_file_location('merge', ROOT.parent/'pixel-trials-2026-11-13/merge_colors.py')
merge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(merge)
ITEMS = []
def add(slug,label,source,box,size,group,scale=None):
    ITEMS.append(dict(id=slug,label=label,source=source,crop=box,canvas=size,group=group,scale=scale))
for slug,label,box in [
 ('human','人類',(48,0,137,150)),('elf','精靈',(208,0,303,150)),
 ('dwarf','矮人',(368,0,478,150)),('orc','獸人',(550,0,669,150)),('undead','亡靈',(760,0,858,150))]:
    add(slug,label,'reference-01.png',box,(64,96),'characters',.60)
for slug,label,box in [
 ('sprout','發芽小怪',(0,0,112,119)),('fawn','花鹿幼獸',(120,0,243,119)),
 ('owl','花羽貓頭鷹',(254,0,368,119)),('crystal-turtle','水晶龜',(380,0,528,119))]:
    add(slug,label,'reference-02.png',box,(48,48),'small')
for slug,label,box in [
 ('arch-golem','遺跡石像',(0,0,182,196)),('crystal-boar','水晶野豬',(181,0,347,196)),
 ('griffin','獅鷲',(350,0,555,196)),('waterfall-golem','瀑布石像',(521,0,737,196)),
 ('antler-stag','鹿角巨獸',(716,0,950,196))]:
    add(slug,label,'reference-03.png',box,(128,128),'large')
for slug,label,box,size,group in [
 ('flower-spirit','花靈',(72,112,390,427),48,'small'),
 ('mimic-pup','寶箱汪',(422,139,802,417),48,'small'),
 ('floral-wolf','花草狼',(848,112,1275,417),48,'small'),
 ('hollow-knight','空甲騎士',(1350,88,1675,418),96,'medium'),
 ('scorpion','赤褐蠍子',(32,505,375,800),48,'small'),
 ('flame-spirit','青藍火靈',(389,510,603,800),48,'small'),
 ('crystal-beast','水晶石獸',(605,493,1075,808),128,'large'),
 ('antler-dragon','鹿角龍',(1090,493,1745,811),128,'large')]:
    add(slug,label,'creature-color-variants.png',box,(size,size),group)
# Existing small reference views are converted as-is, not invented animations.
view_boxes = [
 ('human',[(27,152,64,224),(68,152,105,224),(108,152,149,224)]),
 ('elf',[(184,152,224,224),(226,152,266,224),(271,152,312,224)]),
 ('dwarf',[(351,152,397,224),(399,152,443,224),(445,152,492,224)]),
 ('orc',[(539,152,585,224),(591,152,637,224),(641,152,691,224)]),
 ('undead',[(744,152,786,224),(787,152,830,224),(832,152,876,224)])]
for race,boxes in view_boxes:
    for direction,box in zip(('front','side','back'),boxes):
        add(f'{race}-{direction}',f'{race} · {direction}','reference-01.png',box,(64,96),'views',1.1)

def cutout(im):
    im=im.convert('RGBA'); w,h=im.size
    q=deque([(x,y) for x in range(w) for y in (0,h-1)]+[(x,y) for y in range(h) for x in (0,w-1)])
    seen=set(); pixels=im.load()
    while q:
        x,y=q.popleft()
        if (x,y) in seen or not (0<=x<w and 0<=y<h): continue
        seen.add((x,y)); r,g,b,a=pixels[x,y]
        if not (r>237 and g>227 and b>215 and max(r,g,b)-min(r,g,b)<32): continue
        pixels[x,y]=(r,g,b,0)
        q.extend(((x-1,y),(x+1,y),(x,y-1),(x,y+1)))
    return im.crop(im.getbbox())

def main():
    (ROOT/'sprites').mkdir(exist_ok=True); (ROOT/'sources').mkdir(exist_ok=True)
    reduced={}
    for item in ITEMS:
        crop=Image.open(REF/item['source']).crop(item['crop'])
        crop.save(ROOT/'sources'/f"{item['id']}.png")
        # Source-space isolation masks where neighboring silhouettes share a sheet.
        masks = {
          'griffin': [(350,0),(555,0),(555,109),(523,126),(523,196),(350,196)],
          'waterfall-golem': [(557,0),(716,0),(716,111),(737,139),(737,196),(521,196),(521,129),(552,114)],
          'antler-stag': [(716,0),(950,0),(950,196),(744,196),(744,119),(716,104)],
        }
        if item['id'] in masks:
            mask=Image.new('L',crop.size)
            ox,oy,_,_=item['crop']
            ImageDraw.Draw(mask).polygon([(x-ox,y-oy) for x,y in masks[item['id']]],fill=255)
            paper=Image.new('RGB',crop.size,(250,243,232))
            paper.paste(crop,(0,0),mask);crop=paper
        im=cutout(crop); w,h=item['canvas']
        scale=min((w-4)/im.width,(h-6)/im.height)
        if item['scale']: scale=min(scale,item['scale'])
        im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.LANCZOS)
        im.putalpha(im.getchannel('A').point(lambda a:255 if a>=150 else 0))
        sprite=Image.new('RGBA',(w,h))
        sprite.paste(im,((w-im.width)//2,h-3-im.height))
        reduced[item['id']]=sprite
    # Build shared candidate palette for the whole pack before Delta E cleanup.
    samples=[p[:3] for im in reduced.values() for p in im.getdata() if p[3]]
    strip=Image.new('RGB',(len(samples),1));strip.putdata(samples)
    palette=strip.quantize(colors=64,method=0)
    quantized={}
    for slug,im in reduced.items():
        q=im.convert('RGB').quantize(palette=palette,dither=0).convert('RGBA')
        q.putalpha(im.getchannel('A'));quantized[slug]=q
    counts=Counter(p[:3] for im in quantized.values() for p in im.getdata() if p[3])
    color_map=merge.mapping(counts,10)
    records=[]; finals={}
    for item in ITEMS:
        im=quantized[item['id']];out=Image.new('RGBA',im.size)
        out.putdata([(*color_map[p[:3]],p[3]) if p[3] else (0,0,0,0) for p in im.getdata()])
        assert im.getchannel('A').tobytes()==out.getchannel('A').tobytes()
        out.save(ROOT/'sprites'/f"{item['id']}.png");finals[item['id']]=out
        records.append({**item,'file':f"sprites/{item['id']}.png",'colors':len({p[:3] for p in out.getdata() if p[3]}),'anchor':[im.width//2,im.height-3]})
    font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',18)
    primary=[i for i in ITEMS if i['group']!='views']
    sheet=Image.new('RGB',(1400,1580),'#f6f1e8');d=ImageDraw.Draw(sheet)
    d.text((24,18),'SOULS IN ABYSS / 22 designs / pixel color-cleanup study',font=font,fill='#49483f')
    for n,item in enumerate(primary):
        x=20+(n%5)*278;y=65+(n//5)*300;im=finals[item['id']]
        factor=3 if im.width==64 else 4 if im.width==48 else 2
        large=im.resize((im.width*factor,im.height*factor),Image.NEAREST)
        sheet.paste(large,(x+(260-large.width)//2,y+280-large.height),large)
        d.text((x,y),item['id'],font=font,fill='#49483f')
        d.text((x,y+23),f'{im.width} x {im.height}',font=font,fill='#757466')
    sheet.save(ROOT/'overview.png')
    parts=[]
    for group,title in [('characters','五種族 · 原版裝備外觀'),('small','小型生物 · 48×48'),('medium','中型怪物'),('large','大型怪物 · 128×128'),('views','原版三視圖 · 64×96')]:
        cards=[]
        for item in records:
            if item['group']!=group: continue
            w,h=item['canvas'];factor=3 if w==64 else 4 if w==48 else 2
            cards.append(f'<article><h3>{item["label"]}</h3><div class="images"><img class="source" src="sources/{item["id"]}.png"><img class="pixel" src="{item["file"]}" width="{w*factor}" height="{h*factor}"></div><p>{w}×{h} · {item["colors"]} 色 · {factor} 倍</p><details><summary>實際 1 倍</summary><img class="pixel" src="{item["file"]}"></details></article>')
        parts.append(f'<h2>{title}</h2><section>'+''.join(cards)+'</section>')
    (ROOT/'index.html').write_text('''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Souls in Abyss 完整像素試版</title><style>body{font:16px system-ui;background:#f6f1e8;color:#49483f;margin:28px}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:20px}article{background:#fffbf4;padding:18px;border:1px solid #d8d5c6;border-radius:8px}.images{display:flex;gap:18px;align-items:center;justify-content:center;min-height:290px}.source{max-width:130px;max-height:160px;object-fit:contain}.pixel{image-rendering:pixelated;max-width:100%;object-fit:contain}h2{margin-top:44px}p{line-height:1.7}button{padding:8px 16px}</style><h1>完整像素試版 · 22 種造型 / 37 張素材</h1><p>左為來源、右為像素版。人物 64×96，小型生物 48×48；共用候選色票、ΔE76 &lt; 10 近色合併。原圖保留。這批是靜態轉製試版，供比較原圖與靜態像素造型。</p><button onclick="document.body.style.background='#343842';document.body.style.color='#e3ddc9';document.querySelectorAll('article').forEach(e=>{e.style.background='#343842';e.style.color='#e3ddc9'})">深底檢視</button> <button onclick="location.reload()">淺底檢視</button>'''+''.join(parts))
    (ROOT/'manifest.json').write_text(json.dumps({'status':'static pixel conversion review; no runtime integration','threshold_delta_e76':10,'palette_rgb':sorted(set(color_map.values())),'assets':records},ensure_ascii=False,indent=2)+'\n')
    print(f'Created {len(records)} sprites; {len(primary)} primary designs; {len(set(color_map.values()))} shared colors')
if __name__=='__main__':main()
