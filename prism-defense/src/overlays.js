import {trailHealth, LEVELS_PER_FORM, MAX_LEVEL} from './engine.mjs';

export const modes = {stars:'星等', progress:'升級進度', status:'狀態', minimal:'極簡'};
const ink='#302e3b', gold='#ffdc86', ice='#93ebff';

function box(c,x,y,w,h,color) {
  c.fillStyle=color;
  c.fillRect(x,y,w,h);
}

// Half a board unit is one pixel on the 2× canvas. Each pair of
// widths draws the silhouette and fill of a row, from the tip inwards.
const sparkle=[[1,0],[3,1],[3,1],[7,3],[9,7],[7,3],[3,1],[3,1],[1,0]];
const shield=[[9,0],[9,7],[9,7],[9,7],[9,7],[9,7],[7,5],[5,3],[3,1],[1,0]];
function glyph(c,x,y,rows,color) {
  for(let i=0;i<rows.length;i++) {
    const [outer,inner]=rows[i];
    box(c,x-(outer-1)/4,y+i*.5,outer*.5,.5,ink);
    if(inner) box(c,x-(inner-1)/4,y+i*.5,inner*.5,.5,color);
  }
}
function star(c,x,y,color) {
  glyph(c,x,y-2,sparkle,color);
}

// The disk and eight rays use the same flat gold as the other ranks.
const sunColors={'#':ink,'+':gold};
const sun=[
  '.......###.......',
  '.......#+#.......',
  '..##...#+#...##..',
  '..#+####+####+#..',
  '...#+#######+#...',
  '...###+++++###...',
  '...##+++++++##...',
  '#####+++++++#####',
  '#+++#+++++++#+++#',
  '#####+++++++#####',
  '...##+++++++##...',
  '...###+++++###...',
  '...#+#######+#...',
  '..#+####+####+#..',
  '..##...#+#...##..',
  '.......#+#.......',
  '.......###.......',
];
function sunBadge(c,x,y) {
  for(let row=0;row<sun.length;row++) {
    for(let col=0;col<sun[row].length;col++) {
      const color=sunColors[sun[row][col]];
      if(color) box(c,x-4+col*.5,y-4+row*.5,.5,.5,color);
    }
  }
}

function rank(c,x,y,level) {
  if(level===MAX_LEVEL) return sunBadge(c,x,y);
  if(level>LEVELS_PER_FORM) {
    const count=level-LEVELS_PER_FORM;
    for(let i=0;i<count;i++) star(c,x+(i-(count-1)/2)*5,y,gold);
  } else {
    for(let i=0;i<level;i++) {
      const cx=x+(i-(level-1)/2)*2;
      // One gold pixel with a one-pixel outline on the 2× canvas.
      for(let row=0;row<4;row++)
        box(c,cx-row*.5,y-2.5+row,1.5,2,ink);
      for(let row=0;row<4;row++)
        box(c,cx+.5-row*.5,y-2+row,.5,1,gold);
    }
  }
}

function statusRow(c,x,top,armor,stacks) {
  const count=stacks+Number(armor);
  let cx=x-2*(count-1);
  if(armor) {
    glyph(c,cx,top-6,shield,'#d4d7e4');
    box(c,cx,top-5,1,2.5,'#8390af');
    cx+=4;
  }
  for(let i=0;i<stacks;i++) star(c,cx+i*4,top-4,ice);
}

function towerLabel(c,game,{x,y,t},mode) {
  y=Math.round(y)+5;
  if (mode==='stars') {
    rank(c,x,y,t.level);
  } else if (mode==='progress') {
    // The fill tracks funds. Purple distinguishes a boss lock from an affordable upgrade.
    const maxed=t.level===MAX_LEVEL;
    const fraction=maxed ? 1 : Math.min(1,game.cash/game.upgradeCost(t));
    const color=maxed ? gold : t.level>=game.levelCap ? '#b79ade' : fraction===1 ? '#a2efb6' : '#b3c7dc';
    box(c,x-8.5,y-1.5,17,3,ink);
    box(c,x-8,y-1,Math.floor(16*fraction),2,color);
    if (maxed) sunBadge(c,x,y);
  } else if (mode==='status' && game.has('critical')) {
    const charge=t.shots%5;
    box(c,x-5.5,y-.5,12,2,ink);
    for(let i=0;i<4;i++) box(c,x-5+i*3,y,2,1,i<charge?'#ffc0f6':'#676373');
    if(charge===4) star(c,x+7,y,'#ffc0f6');
  }
}

// Draw the HUD last, in board coordinates. Reserve the full height of
// each bar and its status row, so crowded lanes do not hide either.
export function drawOverlays(c,game,actors,{mode='stars',reducedEffects=false}) {
  const rows=[];
  if(mode!=='minimal') for(const a of actors) {
    if(!a.t) continue;
    towerLabel(c,game,a,mode);
    if(mode!=='status'||game.has('critical')) {
      const half=mode==='stars' && a.t.level<=LEVELS_PER_FORM ? 5 : 10;
      rows.push({start:a.x-half,end:a.x+half,top:Math.round(a.y)+1,bottom:Math.round(a.y)+10});
    }
  }
  for(const {x,y,e,size} of actors) {
    if(!e) continue;
    const stacks=mode!=='minimal' && e.slowUntil>game.time ? (e.frost || 0) : 0;
    const armor=mode!=='minimal' && e.armor>0;
    if(e.hp>=e.maxHp && !stacks && !armor) continue;
    const left=Math.round(x)-8, right=left+16;
    let top=Math.round(y-size*.83);
    const extra=armor||stacks ? 6 : 0;
    const blocked=rows.filter(r=>r.end>left && r.start<right).sort((a,b)=>b.top-a.top);
    for(const r of blocked) {
      if(top-extra<r.bottom+1 && top+3>r.top) top=r.top-3;
    }
    top=Math.max(extra,top);
    rows.push({start:left,end:right,top:top-extra,bottom:top+2});
    if(extra) statusRow(c,left+8,top,armor,stacks);
    const hp=Math.max(0,e.hp/e.maxHp);
    box(c,left,top,16,2,'#3a3d44');
    if(!reducedEffects) box(c,left,top,16*trailHealth(e,game.time)/e.maxHp,2,'#ffe2ae');
    // Both colors round to 160 in linear-light sRGB grayscale.
    box(c,left,top,16*hp,2,e.kind==='boss'?'#ff7474':'#df8c4f');
  }
}
