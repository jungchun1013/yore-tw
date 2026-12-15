import {actorScale} from './dollMotion'

export type District = 'landmarks' | 'market';
export type Piece = [art: string, x: number, height: number, base?: number];

// Positions are measured at the foot of each cutout. The rear lane stays empty.
export const tilePitch=36
export const tileDepth=tilePitch*.75
const oldPitch=43.2
// Keep saved coordinates relative to the old street, even west of the gate.
export const origin={landmarks:7*oldPitch,market:0}
export const widths = {landmarks:74*oldPitch,market:2490}
export const gates = {landmarks:155+origin.landmarks,market:2340}
export const centre = {landmarks:945+origin.landmarks,market:945}
export const districts = { landmarks: '府城大街', market: '美食街' };
export const dolls = {
  miko: '小滿', fox: '狐靈', huye: '虎爺',
};
export type Doll = keyof typeof dolls;
export const ids = Object.keys(dolls) as Doll[];
export type Positions = Partial<Record<Doll, [x: number, depth: number]>>;
export function initial(scene: District): Positions {
  return scene === 'landmarks'
    ? { miko: [905+origin.landmarks,.54], fox: [1068+origin.landmarks,.32], huye: [765+origin.landmarks,.37] }
    : {};
}

export const standingHeight=(id:Doll)=>(id==='huye'?90:120)*actorScale(id)
const personHeight=standingHeight('fox')
const deityHeight=Math.round(personHeight*1.08)
const marketBanyanX=2123

export const cooks=['chef','baker','ricecook'] as const
export const isCook=(id:string)=>cooks.some(c=>c===id)

// Street residents never enter the movable doll layout, including on old saves.
export const residents=[
  {id:'luban',scene:'landmarks',name:'魯班公',x:533+origin.landmarks,h:deityHeight,w:174,label:'家具'},
  {id:'bookseller',scene:'landmarks',name:'書店店員',x:1138+origin.landmarks,h:personHeight,w:76,label:'聊天'},
  {id:'fruit-seller',scene:'market',name:'水果阿嬤',x:132,h:personHeight,w:80,label:'聊天'},
  {id:'mazu',scene:'market',name:'媽祖',x:580,h:deityHeight,w:110,label:'聽故事'},
  {id:'chef',scene:'market',name:'小廚師',x:844,h:personHeight,w:100,label:'看餐點'},
  {id:'baker',scene:'market',name:'點心師阿杏',x:1445,h:personHeight,w:96,label:'看餐點'},
  {id:'ricecook',scene:'market',name:'米店阿和',x:226,h:personHeight,w:98,label:'看餐點'},
  {id:'boatman',scene:'market',name:'船伕',x:1980,h:personHeight,w:86,label:'聊天'},
  {id:'zaojun',scene:'market',name:'灶君',x:963,h:deityHeight,w:128,label:'點餐'},
  {id:'yue-lao',scene:'market',name:'月老',x:marketBanyanX,h:deityHeight,w:187,label:'算命'},
] as const
export type Resident=typeof residents[number]['id']

const originalStreet: Piece[] = [
  ['sakura', 300, 275, -27], ['sakura', 2735, 244, -4], ['sakura', -138, 218, -20],
  ['confuciusWall', 338, 40], ['confuciusWall', 287, 40],
  ['confuciusWall', 22, 40], ['confuciusWall', -160, 40], ['confuciusWall', -342, 40],
  ['confucius', 155, 218], ['museum', 945, 304],
  ['hall', 1460, 198], ['blueprint', 1871, 264], ['chikan', 2141, 290],
  ['poinciana', 1678, 258, 12],
  ['hayashi', 2500, 336, 4],
  ['stoneLantern', 670, 85, 13], ['stoneLantern', 1223, 85, 13],
];

const landmarks:Piece[]=originalStreet.map(([key,x,h,y])=>[key,x+origin.landmarks,h,y])

// Tight groups with a single fork. Centers account for the roof overhangs.
const market: Piece[] = [
  ['rice-shop', 226, 281], ['herbal-shop', 432, 233],
  ['brick-townhouse', 654, 305], ['narrow-oden', 844, 210],
  ['shophouse', 1225, 312], ['market-shop', 1445, 254], ['woodhouse', 1665, 276],
  ['pastry-shop', 1865, 293], ['banyan', 2090, 264, 34],
  ['noodles', 1335, 82, 26], ['panggong',gates.market,191],
];
export const streets = { landmarks, market };

export const diningSets=cooks.map(id=>({shop:residents.find(r=>r.id===id)!.x}))
// The first three IDs keep their kitchen associations in legacy saves.
export const tableColumns=[23,39,7,55]
export const marketDepth=106
export const templeDepth=30
// The permanent serving table sits beside the cook, outside the furniture grid.
export const smallTableX=residents.find(r=>r.id==='zaojun')!.x+106
