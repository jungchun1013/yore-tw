import {decodeSheet} from './paper'
type Pt = [number, number];
const stoneBox = new Map<HTMLImageElement, [number, number, number, number]>();
function boxOf(img: HTMLImageElement): [number, number, number, number] {
  let b = stoneBox.get(img);
  if (b) return b;
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  const g = cv.getContext('2d')!; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 120) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  b = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  stoneBox.set(img, b);
  return b;
}
function clipPoly(poly: Pt[], a: number, b: number, c0: number): Pt[] {   // keep a*x + b*y <= c0
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i], Q = poly[(i + 1) % poly.length];
    const fp = a * P[0] + b * P[1] - c0, fq = a * Q[0] + b * Q[1] - c0;
    if (fp <= 0) out.push(P);
    if ((fp < 0) !== (fq < 0)) { const t = fp / (fp - fq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return out;
}
const PAPERS = [2,2,3,4,5,0,1]
export async function preparePath(cv:HTMLCanvasElement) {
  const slabs=await Promise.all(['01','04','05','07','08','10'].map(async id=>{
    const im=new Image()
    im.src=import.meta.env.BASE_URL+'art/patrol/street/slab'+id+'.png'
    await decodeSheet(im)
    return im
  }))
  // Use the same perspective as the gate hit area. Depth is measured along the ground.
  return (scene:'market'|'landmarks')=>drawPath(cv,slabs,scene==='market')
}
function drawPath(cv:HTMLCanvasElement,slabs:HTMLImageElement[],short:boolean){
  const L=short?42:112, PX=5, W0=56, NEAR=short?1.7:2.86, TILT=.62, KERB=short?3.8:4.1
  const m=(NEAR-1)/L, D=Math.log(NEAR)/(TILT*m)
  const proj = (x: number, d: number): Pt => { const y = (Math.exp(TILT * m * d) - 1) / m; return [x * (1 + m * y), y]; };
  const gw = W0 / 2 - KERB
  const ox = (W0 / 2) * NEAR + 1;
  cv.width = Math.ceil(ox * 2 * PX); cv.height = Math.ceil((L + 1) * PX);
  const g = cv.getContext('2d')!; g.scale(PX, PX); g.translate(ox, 0);
  // Vary corner wear while keeping the long sides of each stone intact.
  const trace = (q: Pt[], round = 2): void => {
    g.beginPath();
    const n = q.length;
    for (let k = 0; k < n; k++) {
      const A = q[(k + n - 1) % n], B = q[k], C = q[(k + 1) % n];
      const la = Math.hypot(A[0] - B[0], A[1] - B[1]) || 1, lc = Math.hypot(C[0] - B[0], C[1] - B[1]) || 1;
      const ra = Math.min(round, la * 0.42), rc = Math.min(round, lc * 0.42);
      const P: Pt = [B[0] + (A[0] - B[0]) * ra / la, B[1] + (A[1] - B[1]) * ra / la], Q: Pt = [B[0] + (C[0] - B[0]) * rc / lc, B[1] + (C[1] - B[1]) * rc / lc];
      if (k) g.lineTo(P[0], P[1]); else g.moveTo(P[0], P[1]);
      g.quadraticCurveTo(B[0], B[1], Q[0], Q[1]);
    }
    g.closePath();
  };
  // The grout sheet hides the street seam beneath the path. Adjacent faces
  // share projected edges, so a single inset gives a continuous joint.
  trace([proj(-W0/2,0),proj(W0/2,0),proj(W0/2,D),proj(-W0/2,D)],.9)
  g.fillStyle='#bda88e'
  g.fill()
  const stone = (ground: Pt[], seed: number, border=false): void => {
    const face = ground.map(([x,d])=>proj(x,d))
    const depth=face.reduce((s,v)=>s+v[1],0)/face.length
    const scale=1+m*depth
    let q=face
    for(let i=0;i<face.length;i++){
      const [x,y]=face[i],[u,v]=face[(i+1)%face.length]
      const a=v-y,b=x-u,len=Math.hypot(a,b)
      if(len<1e-5)continue
      const inset=.30*(1+m*(y+v)/2)
      q=clipPoly(q,a,b,a*x+b*y-inset*len)
      if(q.length<3)return
    }
    const xs = q.map((v) => v[0]), ys = q.map((v) => v[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
    const rnd=(border ? .57 : .95+((seed>>>21)%5)*.15)*scale
    const img = slabs[PAPERS[seed % PAPERS.length]], [bx, by, bw, bh] = boxOf(img);
    const ix = bx + bw * 0.1, iy = by + bh * 0.18, iw = bw * 0.8, ih = bh * 0.6;
    const sw = Math.min(iw, w * 5), sh = Math.min(ih, h * 5);
    const sx = ix + ((seed >>> 4) % 100) / 100 * (iw - sw), sy = iy + ((seed >>> 11) % 100) / 100 * (ih - sh);
    g.save(); trace(q,rnd); g.clip();
    g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    const warmth=['#f0d7b4','#e7dbcd','#b4b7ad','#f6dfbd','#e8ccae']
    g.globalAlpha=border ? .17 : .2+((seed>>>18)%9)/100
    g.fillStyle=border?'#958776':warmth[(seed>>>12)%warmth.length]
    g.fillRect(x,y,w,h)
    g.restore();
  };
  // Larger paving stones fan out towards the viewer. Keep the ends open.
  const courses=short?[3,2,3]:[3,4,3,3,4,3,3,4,3]
  const step=D/courses.length
  const seeds:Pt[]=[]
  for(const [row,count] of courses.entries()){
    for(let col=0;col<count;col++){
      const h=mix(row*41+col,148)
      const x=(col+.5+((h%101)/100-.5)*.51)/count
      const y=row+.5+(((h>>>8)%101)/100-.5)*.54
      seeds.push([(x*2-1)*gw,y*step])
    }
  }
  seeds.forEach(([x,y],i)=>{
    let poly:Pt[]=[[-gw,0],[gw,0],[gw,D],[-gw,D]]
    for(const [u,v] of seeds){
      if(Math.abs(v-y)>step*3||(x===u&&y===v))continue
      poly=clipPoly(poly,u-x,v-y,(u*u+v*v-x*x-y*y)/2)
    }
    stone(poly,mix(i,4711))
  })

  // Long kerbstones only along the two outer edges.
  const curb=(x:number,y:number,w:number,h:number,seed:number)=>
    stone([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],seed,true)
  for(let i=0;i<2;i++){
    const x=i?gw:-W0/2
    const count=short?2:5
    let y=0
    for(let k=1;k<=count;k++){
      const seed=mix(k,236+i)
      const next=k===count?D:D*(k+(seed%101-50)/360)/count
      curb(x,y,KERB,next-y,seed)
      y=next
    }
  }
}

// a well-mixed hash for patterns over small integers (the plain one repeats along rows)
function mix(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return h >>> 0;
}
