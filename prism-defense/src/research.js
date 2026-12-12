import iconAtlas from './research-icon-bounds.json';
export const RESEARCH_ART={dormant:import.meta.env.BASE_URL+'art/research-tree-dormant-v5.png',awake:import.meta.env.BASE_URL+'art/research-tree-v4.png',icons:import.meta.env.BASE_URL+iconAtlas.atlas.slice(1)};
// Keep decoded images alive and share in-flight work across restarts and modal opens.
const researchImages=new Map(),researchLoads=new Map();
export function preloadResearchArt(){
 return Promise.all(Object.values(RESEARCH_ART).map(src=>{
  if(!researchLoads.has(src)){
   const image=new Image();image.decoding='async';image.src=src;researchImages.set(src,image);
   const ready=image.decode().catch(error=>{researchLoads.delete(src);researchImages.delete(src);throw error;});
   researchLoads.set(src,ready);
  }
  return researchLoads.get(src);
 }));
}
// Flat skill sprites and the painted tree are independent assets. Coordinates track branch tips.
export const BRANCHES={power:{name:'火力',tone:'#d5a08e',points:[[28.5,75.7],[21.1,60.9],[24.7,46.2],[12.4,30],[24.7,15.7]]},control:{name:'控制',tone:'#a4c6c7',points:[[48.5,68.3],[42,54],[53.2,39],[44.3,25],[52.9,9.7]]},economy:{name:'經濟',tone:'#d4be8a',points:[[68.9,75.6],[77.9,60.3],[73.4,45.7],[85.4,30.9],[74.7,16]]}};
const HEX='<svg class="skill-hex" viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true"><path class="skill-edge" transform="translate(0 3)" d="M14 1H18V2H20V3H22V4H24V5H26V6H28V7H30V25H28V26H26V27H24V28H22V29H20V30H18V31H14V30H12V29H10V28H8V27H6V26H4V25H2V7H4V6H6V5H8V4H10V3H12V2H14Z"/><path class="skill-face" d="M14 1H18V2H20V3H22V4H24V5H26V6H28V7H30V25H28V26H26V27H24V28H22V29H20V30H18V31H14V30H12V29H10V28H8V27H6V26H4V25H2V7H4V6H6V5H8V4H10V3H12V2H14Z"/></svg>';
export function researchIcon(node){const viewBox=iconAtlas.icons[node.id].viewBox.join(' ');return `<svg class="skill-icon" viewBox="${viewBox}" data-icon="${node.id}" aria-hidden="true"><image href="${RESEARCH_ART.icons}" width="${iconAtlas.width}" height="${iconAtlas.height}"/></svg>`;}


export function researchTree(nodes,learned,selected,cores,locked){
 const positions=Object.fromEntries(Object.keys(BRANCHES).flatMap(branch=>nodes.filter(n=>n.branch===branch).map((n,i)=>[n.id,BRANCHES[branch].points[i]])));

 const branches=Object.entries(BRANCHES).map(([id,branch])=>{
   const skills=nodes.filter(n=>n.branch===id);
   const used=skills.filter(n=>learned.includes(n.id)).reduce((sum,n)=>sum+n.cost,0);
   const total=skills.reduce((sum,n)=>sum+n.cost,0);
   return `<span style="color:${branch.tone}"><b>${branch.name}</b> ${used}/${total} ◈</span>`;
 }).join('');
 const awakening=Math.min(1,learned.length/nodes.length);return `<div class="research-canopy" style="--awakening:${awakening}" data-awakening="${awakening}"><img class="research-art research-dormant" src="${RESEARCH_ART.dormant}" alt="灰白古樹隨技能覺醒逐漸發光，三條主枝各承接五項技能"><img class="research-art research-awake" src="${RESEARCH_ART.awake}" alt="" aria-hidden="true">${nodes.map(n=>{const done=learned.includes(n.id),ready=n.requires.every(id=>learned.includes(id)),canBuy=ready&&!done&&!locked&&cores>=n.cost,p=positions[n.id],outset=n.branch==='power'?-48:n.branch==='economy'?48:n.id==='reach'?-20:n.id==='spectrum'?0:p[0]<50?-44:44,rise=['reach','spectrum'].includes(n.id)?58:20,mobileRise=['reach','spectrum','critical','repair','overdrive','interest'].includes(n.id)?50:16;return `<button class="node ${canBuy?'affordable':''} ${done?'learned':ready?'available':'locked'} ${selected===n.id?'chosen':''}" style="--x:${p[0]}%;--y:${p[1]}%;--tone:${BRANCHES[n.branch].tone};--outset-x:${outset}px;--mobile-outset-x:${Math.round(outset*.8)}px;--rise:${rise}px;--mobile-rise:${mobileRise}px" data-research="${n.id}" aria-label="${n.name}，${done?'已完成':ready?'可研究':'尚未解鎖'}，${n.desc}" aria-pressed="${selected===n.id}" aria-controls="research-detail" title="${n.name} · ${n.desc}">${HEX}${researchIcon(n)}<span class="node-mark" aria-hidden="true">${done?'✓':ready?n.cost:'·'}</span><span class="node-caption">${n.name}</span></button>`;}).join('')}</div><div class="tree-branch-labels">${branches}</div>`;
}
export function researchDetail(node,nodes,save,locked){
 const done=save.learned.includes(node.id),missing=node.requires.filter(id=>!save.learned.includes(id)),enough=save.cores>=node.cost;
 const status=done?'已完成研究':missing.length?'需要先完成前置研究':locked?'戰鬥中僅供檢視':!enough?'晶核不足':'可以升級';
 return `<div class="skill-detail-head" style="--tone:${BRANCHES[node.branch].tone}">${researchIcon(node)}<div><div class="eyebrow">${BRANCHES[node.branch].name} / 永久研究</div><h3>${node.name}</h3></div><span class="skill-status">${status}</span></div><p class="skill-effect">${node.desc}</p>${node.id==='cold'?'<p class="skill-example">霜靈命中刷新時間 1.5 → 2.2 秒，上限仍為三層。</p>':''}<dl class="skill-requirements"><div><dt>前置研究</dt><dd>${node.requires.length?node.requires.map(id=>{const n=nodes.find(n=>n.id===id);return `<button class="require-link" data-research="${id}">${save.learned.includes(id)?'✓ ':''}${n.name}</button>`;}).join('、'):'無'}</dd></div><div><dt>所需晶核</dt><dd>${done?'已投入':node.cost+' ◈'}${done?' '+node.cost+' ◈':' / 持有 '+save.cores+' ◈'}</dd></div></dl><p class="skill-timing">${node.id==='fund'?'下一場開局生效。':'於準備階段套用到全場防禦塔。'}<br>研究跨場保留，可在準備階段免費重置。</p><button id="research-upgrade" class="primary" data-upgrade-research="${node.id}" ${done||missing.length||!enough||locked?'disabled':''}>${done?'已升級完成':locked?'準備階段可升級':missing.length?'先完成前置研究':!enough?'還差 '+(node.cost-save.cores)+' 顆晶核':'升級技能 · '+node.cost+' ◈'}</button>`;
}
