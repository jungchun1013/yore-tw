"""Local pixel-cluster cleanup, preserving accepted exemplars and silhouettes."""
from pathlib import Path
from collections import Counter
from functools import lru_cache
import importlib.util
import json
from PIL import Image, ImageDraw, ImageFont
ROOT=Path(__file__).resolve().parent
SOURCE=ROOT.parent/'pixel-set-2026-11-13'
spec=importlib.util.spec_from_file_location('colors',ROOT.parent/'pixel-trials-2026-11-13/merge_colors.py')
colors=importlib.util.module_from_spec(spec);spec.loader.exec_module(colors)
BASELINES={'sprout','fawn','owl'}
@lru_cache(None)
def distance(a,b):
    return sum((x-y)**2 for x,y in zip(colors.lab(a[:3]),colors.lab(b[:3])))**.5

def cleanup(im,item):
    if item['id'] in BASELINES:return im.copy(),0
    w,h=im.size;original=list(im.getdata());pixels=original[:]
    # Freeze faces of humanoids; do not average away eyes/noses at this scale.
    bbox=im.getbbox();face_bottom=bbox[1]+int((bbox[3]-bbox[1])*.38)
    def protected(i):
        return item['group'] in ('characters','views') and i//w<face_bottom
    def neighbors(i):
        x,y=i%w,i//w
        return [ny*w+nx for nx,ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)) if 0<=nx<w and 0<=ny<h]
    # Synchronous passes: only tiny, low-contrast islands join adjacent solid regions.
    for _ in range(2):
        visited=set();patches=[]
        for start,c in enumerate(pixels):
            if not c[3] or start in visited:continue
            todo=[start];region=[];visited.add(start);border=Counter()
            while todo:
                i=todo.pop();region.append(i)
                for j in neighbors(i):
                    if pixels[j]==c:
                        if j not in visited:visited.add(j);todo.append(j)
                    elif pixels[j][3]:border[pixels[j]]+=1
            if len(region)>3 or any(protected(i) for i in region):continue
            eligible=[v for v,n in border.items() if n>=2 and distance(c,v)<20 and distance(c,v)>0]
            if not eligible:continue
            target=min(eligible,key=lambda v:(-border[v],distance(c,v)))
            # Preserve strong isolated highlights and dark detail against lighter masses.
            if abs(colors.lab(c[:3])[0]-colors.lab(target[:3])[0])>14:continue
            if any(distance(original[i],target)>20 for i in region):continue
            patches.extend((i,target) for i in region)
        for i,c in patches:pixels[i]=c
    out=Image.new('RGBA',im.size);out.putdata(pixels)
    assert out.getchannel('A').tobytes()==im.getchannel('A').tobytes()
    assert all(a==b for i,(a,b) in enumerate(zip(original,pixels)) if protected(i))
    return out,sum(a!=b for a,b in zip(original,pixels))

def main():
    (ROOT/'sprites').mkdir(exist_ok=True)
    manifest=json.loads((SOURCE/'manifest.json').read_text());records=[];finals={};originals={}
    for item in manifest['assets']:
        im=Image.open(SOURCE/item['file']).convert('RGBA');out,changed=cleanup(im,item)
        assert out.size==im.size
        assert {p for p in out.getdata()} <= {p for p in im.getdata()}
        if item['id'] in BASELINES:assert out.tobytes()==im.tobytes()
        out.save(ROOT/item['file']);finals[item['id']]=out;originals[item['id']]=im
        records.append({**item,'colors':len({p[:3] for p in out.getdata() if p[3]}),'changed_pixels':changed,'baseline_unchanged':item['id'] in BASELINES})
    font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',18)
    # Uniform 3x display, so every displayed pixel has the same physical size.
    primary=[i for i in records if i['group']!='views']
    sheet=Image.new('RGB',(2000,2220),'#f6f1e8');d=ImageDraw.Draw(sheet)
    d.text((24,16),'PIXEL CLEANUP / all sprites at 3x / sprout, fawn, owl unchanged',font=font,fill='#49483f')
    for n,item in enumerate(primary):
        x=(n%5)*400;y=65+(n//5)*430;im=finals[item['id']]
        d.text((x+16,y),item['id'],font=font,fill='#49483f')
        big=im.resize((im.width*3,im.height*3),Image.NEAREST)
        sheet.paste(big,(x+(400-big.width)//2,y+420-big.height),big)
    sheet.save(ROOT/'overview.png')
    selected=['human','crystal-turtle','flower-spirit','mimic-pup','crystal-boar','antler-dragon']
    compare=Image.new('RGB',(1080,1660),'#f6f1e8');d=ImageDraw.Draw(compare)
    d.text((20,15),'BEFORE / AFTER  |  local color islands merged; no blur filter',font=font,fill='#49483f')
    for n,slug in enumerate(selected):
        y=55+n*265;d.text((20,y),slug,font=font,fill='#49483f')
        for col,im in enumerate([originals[slug],finals[slug]]):
            factor=4 if im.width==48 else 2
            big=im.resize((im.width*factor,im.height*factor),Image.NEAREST)
            compare.paste(big,(200+col*450,y+250-big.height),big)
    compare.save(ROOT/'comparison.png')
    parts=[]
    for item in records:
        slug=item['id'];w,h=item['canvas'];label='基準保留' if item['baseline_unchanged'] else f"整理 {item['changed_pixels']} 格"
        parts.append(f'<article><h2>{item["label"]} · {label}</h2><div class="pair"><figure><img src="../pixel-set-2026-11-13/{item["file"]}" width="{w*3}" height="{h*3}"><figcaption>整理前</figcaption></figure><figure><img src="{item["file"]}" width="{w*3}" height="{h*3}"><figcaption>整理後</figcaption></figure></div></article>')
    (ROOT/'index.html').write_text('''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>像素色塊整理</title><style>body{background:#f6f1e8;color:#49483f;font:16px system-ui;margin:24px}main{display:flex;flex-wrap:wrap;gap:24px}article{border:1px solid #d8d5c6;padding:16px}h2{font-size:18px}.pair{display:flex;align-items:end;overflow:auto}figure{margin:8px;text-align:center}img{image-rendering:pixelated}figcaption{margin:12px}</style><h1>像素色塊整理 · 全部統一 3 倍檢視</h1><p>發芽小怪、花鹿、貓頭鷹完全保留。其餘素材合併相鄰的微小近色色塊，保留透明輪廓及人物臉部；未使用模糊濾鏡。這是自動整理試版，尚未替換遊戲素材。</p><main>'''+''.join(parts)+'</main>')
    manifest.update(status='local cluster cleanup review',assets=records,baseline_ids=sorted(BASELINES),method='two synchronous passes; connected islands <=3px; neighboring color delta E76 <20; lightness difference <=14; no alpha changes')
    (ROOT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({i['id']:i['changed_pixels'] for i in records},indent=2))
if __name__=='__main__':main()
