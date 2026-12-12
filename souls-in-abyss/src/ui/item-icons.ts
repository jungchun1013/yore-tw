import type { Item } from '../game/types';
import type { Grid } from './icons';
import { NAMES } from '../data/items';

export function itemIconKey(it: Pick<Item, 'kind'|'weight'|'name'>): string {
  return ['item', it.kind, it.weight, it.name].filter(x => x !== undefined).join('-');
}

// Each column follows the corresponding name in NAMES. Base, shadow, light and trim.
const sets = {
  light: ['t d T r','T t w r','P o p L','g G l w','B P b Y'],
  medium: ['t d T h','b B h l','G d g y','r R T y','h b w y'],
  heavy: ['s B h t','b B w y','p P L g','R d r T','y d Y p'],
};
function star(g: Grid, x: number, y: number, c: string) {
  g.rect(x-1,y,3,1,c).rect(x,y-2,1,5,c).dot(x,y,'w');
}
function weapon(g: Grid, group: string, n: number) {
  const blade = (x: number, y: number, length: number, width: number, base: string, edge: string) => {
    g.line(x-3,y+3,x,y,'d').dot(x-3,y+3,'y');
    for (let j=1; j<=length; j++) {
      const w = Math.min(length-j,width);
      g.rect(x+j-w,y-j,w+1,1,base).dot(x+j-w,y-j,edge);
    }
    g.line(x-2,y-2,x+2,y+2,'y').dot(x-2,y-2,'Y').dot(x,y,'T');
  };
  if (group === 'light') {
    if (n===1) { blade(4,8,5,1,'s','h'); blade(8,11,5,1,'b','w'); return; }
    blade(5,10,[5,5,9,7,6][n],[2,1,0,1,2][n],['s','b','b','P','p'][n],['h','h','h','p','L'][n]);
    if (n===0) g.rect(8,6,3,2,'h').dot(10,5,'w');
    if (n===2) g.line(3,9,4,12,'Y').line(4,12,6,12,'y');
    if (n===3) g.line(4,11,1,11,'R').dot(1,12,'r');
    if (n===4) star(g,12,4,'Y');
  } else if (group === 'medium') {
    blade(5,10,8,n===2?1:2,n===3?'p':n===4?'y':'b',n===4?'Y':'w');
    if (n===0) g.line(3,8,7,12,'s');
    if (n===1) g.line(3,7,2,9,'Y').line(8,12,6,13,'y').dot(5,10,'r');
    if (n===2) g.line(11,3,14,2,'w').line(5,10,2,13,'R');
    if (n===3) g.line(3,6,4,9,'P').line(6,11,9,12,'P').dot(5,10,'L');
    if (n===4) { star(g,6,9,'Y'); g.line(2,6,4,9,'y').line(7,11,10,13,'y').dot(6,9,'b'); }
  } else if (n===2 || n===3) {
    blade(5,10,9,4,n===2?'s':'R',n===2?'h':'T');
    if (n===3) g.line(7,10,13,4,'r').line(9,10,14,5,'y').dot(11,9,'Y');
    else g.line(6,9,12,3,'b').dot(5,10,'w');
  } else {
    g.line(2,13,12,3,'d').line(3,13,12,4,'t').line(1,13,2,14,'y');
    if (n===0) {
      g.poly([[5,2],[9,2],[13,6],[12,10],[8,9],[6,6]],'s').line(5,2,7,7,'h').line(7,7,11,9,'w').rect(9,3,3,3,'t');
    } else {
      g.poly([[4,4],[8,1],[14,7],[11,11]],n===1?'s':'P').line(4,4,8,1,'h').line(8,1,14,7,'b').line(11,11,14,8,'h');
      if (n===4) { g.line(4,5,10,11,'y').line(7,1,14,8,'Y'); star(g,9,6,'Y'); }
    }
  }
}

function garment(g: Grid, kind: string, group: keyof typeof sets, n: number) {
  const [base,dark,light,trim] = sets[group][n].split(' ');
  const plate = group==='heavy', cloth = group==='light';
  const gem = (x:number,y:number) => g.rect(x-1,y,3,2,trim).dot(x,y-1,light).dot(x,y+2,dark);
  if (kind==='head') {
    if ((cloth && n>=3) || (!plate && n===4)) {
      g.poly([[2,5],[5,8],[8,3],[10,8],[14,5],[12,11],[3,11]],base).rect(3,10,10,2,'y').line(3,10,10,10,'Y');
      gem(8,8);
      if (n===3) g.line(2,4,6,8,'l').line(10,7,13,4,'w');
      if (cloth && n===4) star(g,8,5,'Y');
      return;
    }
    const hood = cloth && n===2;
    g.poly([[3,6],[5,3],[9,hood?1:3],[12,5],[13,11],[3,11]],base)
      .line(4,6,6,4,light).rect(10,5,2,5,dark).rect(3,8,10,2,trim);
    if (plate || hood || (!cloth && n!==2)) {
      g.rect(3,8,10,5,dark).rect(4,8,8,2,'o').rect(3,8,2,5,base).rect(11,8,2,5,base);
      if (!hood) g.rect(7,7,2,5,light);
      if (plate) g.rect(5,12,6,2,base).line(6,6,9,6,light);
      if (n===1) g.rect(7,1,5,2,trim).rect(11,2,3,3,dark);
      if (n===2 && plate) g.dot(5,9,'l').dot(10,9,'l');
      if (n>=3) for (const x of [1,14]) g.rect(x,2,1,5,'Y').line(x,6,x<8?4:11,8,'y');
      if (n===4) gem(8,4);
    } else if (n===0) g.line(10,9,13,13,dark).line(4,8,11,6,light);
    else g.rect(1,9,14,2,dark).line(9,8,13,2,light).line(10,8,14,2,'w');
  } else if (kind==='body') {
    if (cloth && n===0) {
      g.poly([[6,2],[10,2],[14,13],[8,11],[1,14]],'R').poly([[6,3],[9,3],[8,10],[2,13]],'r').line(5,4,2,11,'T').rect(6,3,4,2,'t').dot(8,4,'Y'); return;
    }
    g.poly([[3,3],[5,2],[8,5],[10,2],[12,3],[11,9],[12,14],[3,14],[4,9]],base)
      .rect(4,5,2,7,light).rect(10,5,2,8,dark).line(5,2,7,4,dark).line(8,4,10,2,light);
    if (!(cloth && n===1)) for (const x of [1,11]) {
      g.rect(x,4,4,plate?4:3,base).rect(x,4,4,1,light).rect(x,plate?7:6,4,1,dark);
      if (cloth && n>1) g.rect(x,7,3,4,dark).rect(x,10,3,1,trim);
      if (plate && n>=2) g.line(x,4,x===1?1:14,1,trim);
    }
    if (plate) g.line(4,7,8,9,dark).line(8,9,11,7,dark).rect(4,11,8,1,light);
    else if (cloth) g.rect(7,5,2,9,dark).rect(4,12,7,1,trim);
    else if (n===2) g.line(4,8,11,3,'t').line(4,9,11,4,'d');
    else for(let y=6;y<11;y+=2) for(let x=4;x<12;x+=2) g.dot(x+(y===8?1:0),y,dark);
    g.rect(4,10,8,1,'d').rect(7,10,2,1,'Y');
    if(n>=3 || plate) gem(8,6);
    if(n===4) star(g,8,6,'Y');
  } else if (kind==='legs') {
    g.rect(3,2,10,5,base).rect(3,2,10,2,dark).rect(7,2,2,2,trim);
    for(const x of [3,9]) {
      const offset = x===3?-1:1;
      g.rect(x,5,4,8,base).rect(x,6,1,6,light).rect(x+3,7,1,6,dark).rect(x,12,4,2,cloth?dark:trim);
      if(plate || (!cloth && n===3)) g.rect(x,8,4,3,dark).rect(x,8,4,1,light).rect(x+1,9,2,1,trim).rect(x+offset,4,4,3,base).rect(x+offset,6,4,1,dark);
      if(n===1 && !plate && !cloth) g.rect(x+offset,6,5,4,base).rect(x+offset,9,5,1,light).rect(x+offset,7,5,1,dark);
      if(n===2) g.rect(x+offset,5,3,2,trim);
      if(n===3) g.line(x,5,x+2,7,trim);
      if(n===4) g.line(x+1,5,x+1,8,trim).dot(x+2,6,'w');
    }
  } else if(kind==='feet') {
    const y = plate ? 2 : n===0 ? 6 : 4;
    g.poly([[5,y],[12,y],[11,10],[13,13],[2,13],[2,10],[6,8]],base).rect(2,12,11,2,dark).rect(3,10,5,1,light)
      .rect(9,y,3,8-y+3,dark).rect(5,y,8,2,trim).line(6,y,10,y,light);
    if (cloth && n===0) g.rect(5,6,7,4,'w').line(5,6,9,10,'t').line(6,10,10,6,'d');
    if (plate || group==='medium') g.line(5,8,11,8,light).line(4,9,9,9,dark).rect(2,10,3,2,trim);
    if(n===1) g.rect(6,y+2,2,3,light);
    if(n===2) g.rect(6,6,4,2,trim).dot(8,6,light);
    if(n===3) g.line(9,8,14,3,light).line(10,9,14,6,trim);
    if(n===4) star(g,8,7,'Y');
  } else {
    const tip = plate ? 13 : 15;
    g.poly(cloth ? [[5,2],[10,2],[14,6],[14,10],[10,14],[5,14],[2,10],[2,6]]
      : [[2,plate?2:4],[8,1],[13,plate?2:4],[13,10],[plate?13:8,tip],[2,plate?tip:10]],dark);
    g.poly([[4,5],[8,3],[11,5],[11,10],[8,13],[4,10]],base).rect(4,5,1,5,light);
    if(plate) g.rect(2,3,1,10,light).rect(12,3,1,10,trim);
    if(n===0) gem(8,7);
    if(n===1) g.rect(7,4,2,8,trim).rect(5,6,6,2,trim);
    if(n===2) g.line(5,6,8,9,trim).line(8,9,11,6,trim);
    if(n===3) g.line(5,10,9,4,light).line(7,11,11,5,trim);
    if(n===4) star(g,8,8,'Y');
  }
}

function jewel(g: Grid, kind: string, n: number) {
  const metal = ['t','h','g','y','p'][n], stone = ['T','w','l','r','L'][n];
  for(const x of [3,11]) g.rect(x,kind==='ring'?6:2,2,5,metal).line(x,10,7,13,metal).line(x+1,10,8,13,metal);
  if (kind==='ring') g.rect(4,5,8,2,metal).rect(6,12,4,2,metal).dot(3,7,'w');
  else g.line(3,6,7,9,metal).line(12,6,8,9,metal);
  const y=kind==='ring'?4:10;
  g.rect(6,y-2,4,5,metal).rect(6,y-1,4,3,stone).dot(7,y-1,'w');
  if(n===1) g.rect(8,y-2,2,3,'s');
  if(n===2) g.line(4,y-2,7,y+1,stone).line(8,y+1,11,y-2,stone);
  if(n===3) {
    if(kind==='ring') g.rect(8,y-1,1,3,'o');
    else g.line(6,9,8,14,'w').line(8,9,8,13,'Y');
  }
  if(n===4) {
    if(kind==='ring') g.rect(7,y,2,2,'P');
    else g.rect(5,8,6,7,'T').rect(6,8,4,6,'w').rect(7,10,3,1,'p').rect(7,12,2,1,'p');
  }
}

export function registerItems(draw: (key:string, f:(g:Grid)=>void)=>void) {
  for (const [family, names] of Object.entries(NAMES)) {
    const [kind, weight] = family.split('.');
    names.forEach((_,n) => draw('item-' + family.replace('.', '-') + '-' + n, g => {
      if (kind === 'weapon') weapon(g,weight,n);
      else if (kind === 'neck' || kind === 'ring') jewel(g,kind,n);
      else garment(g,kind,weight as keyof typeof sets,n);
      g.outline();
    }));
  }
}
