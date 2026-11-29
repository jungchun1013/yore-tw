from pathlib import Path
import json, html
root=Path(__file__).resolve().parent
rows=json.loads((root/'manifest.json').read_text())
nav=''.join(f'<button data-id="{r["id"]}">{r["label"]}</button>' for r in rows)
cards=''.join(f'<section id="{r["id"]}"><h2>{r["label"]} · 局部染色試稿</h2><p>{html.escape(r["review_note"])}</p><a href="{r["id"]}.png"><img loading="lazy" src="{r["id"]}.png" alt="{r["label"]}17種生物"></a></section>' for r in rows)
(root/'index.html').write_text('''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>生物局部染色系列</title><style>body{margin:24px;background:#f8f4ed;color:#49483f;font:16px system-ui}nav{position:sticky;top:0;background:#f8f4ed;padding:12px;display:flex;gap:8px;flex-wrap:wrap}button{padding:10px 16px;cursor:pointer}img{display:block;width:100%;max-width:1402px;height:auto}section{margin:36px 0}p{line-height:1.7}</style><h1>10色系 · 局部染色試稿</h1><p>白色、奶油色、苔蘚、葉片、花、角、鳥喙與盔甲不染。以下為生成式局部編修，仍有漏染／越界，未通過正式驗收。</p><nav>'''+nav+'''<button data-id="all">全部</button></nav>'''+cards+'''<script>document.querySelectorAll('button').forEach(b=>b.onclick=()=>{document.querySelectorAll('section').forEach(s=>s.hidden=b.dataset.id!=='all'&&s.id!==b.dataset.id);window.scrollTo(0,0)})</script></html>''')
assert len(rows)==10
assert all((root/(r['id']+'.png')).is_file() for r in rows)
print('10 image files and gallery references verified')
