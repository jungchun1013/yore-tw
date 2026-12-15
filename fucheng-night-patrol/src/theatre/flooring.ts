import {paper} from './paper'
import {tilePitch} from './maps'

// One cell is 84 paper units. Neighbouring cuts share an edge at the actual grid pitch.
export const flooring=[
  ['carpet','花菱毯',12,3,tilePitch,'沿紅邊排開三朵花菱。試著把長椅放上去。'],
  ['sod','草皮',3,1,tilePitch,'一塊一塊鋪起來，給虎爺一片打滾的草地。'],
  ['bloom','落花',4,1,tilePitch,'風吹過孔廟，三朵落花留在草地上。'],
  ['cobbles','石子路',4,1,tilePitch,'大小不同的溪石，翻個面，接成一條小徑。'],
  ['plank','木地板',7,2,tilePitch,'舊船板曬乾，還看得見一圈圈木紋。'],
  ['ceramic','花磚',6,1,tilePitch,'四角的藍瓣合攏，又是一朵花。']
] as const
const turns=(n:number,x:number,y:number,body:string)=>Array.from({length:n},(_,i)=>
  '<g transform="rotate('+i*360/n+' '+x+' '+y+')">'+body+'</g>').join('')
const rosette=turns(4,42,42,'<path fill="#f7e5b7" d="M42 8 55 27 42 40 29 27Z"/><path fill="#518381" d="M42 13 50 26 42 33 34 26Z"/>')+
  '<circle fill="#daa04c" cx="42" cy="42" r="8"/>'
const grass='<path fill="#9ba364" d="M0 0H84V84H0Z"/><path fill="#a7af71" d="M0 0H68L42 21L49 31L0 65Z"/>'+
  [[17,23],[60,14],[33,60],[59,71],[11,76],[73,43],[44,34]].map(([x,y],i)=>
    '<path fill="'+(i%2?'#818e54':'#c6c783')+'" d="M'+x+' '+y+'l-5 -9 6 5 7 -7 -5 11Z"/>').join('')
const flower=(x:number,y:number,r:number,fill:string)=>'<g transform="translate('+x+' '+y+') scale('+r+')">'+
  '<path fill="#637948" d="M0 4Q-21 11 -23 -4Q-12 -5 0 4Q15 -8 20 -6Q17 9 0 4"/>'+
  turns(5,0,0,'<ellipse cx="0" cy="-6" rx="5.5" ry="8" fill="'+fill+'"/>')+
  '<circle fill="#cf8036" r="4"/></g>'
const stones=['M1 2L29 1L37 14L26 36L1 34Z','M33 1H64L59 20L42 21Z','M68 1H83V36L65 33L62 22Z',
  'M40 25L58 23L66 39L51 55L28 46Z','M1 38L23 39L28 52L10 67L1 64Z','M1 68L13 70L24 83H1Z',
  'M16 68L33 52L51 59L49 83H29Z','M55 56L69 40L83 41V82H53Z']
const prints=[
  '<path fill="#9f4432" d="M5 2H247V82H5Z"/><path fill="#da9a58" d="M15 9H237V75H15Z"/><path fill="#b6523a" d="M20 13H232V71H20Z"/>'+
    Array.from({length:12},(_,i)=>'<path stroke="#f1c58f" stroke-width="4" d="M0 '+(9+i*6)+'h11m230 0h11"/>').join('')+
    [66,126,186].map(x=>'<g transform="translate('+x+' 42) scale(.76) translate(-42 -42)">'+rosette+'</g>').join(''),
  grass,grass+flower(25,26,1,'#fff0cd')+flower(60,47,.96,'#f6ac91')+flower(28,65,.66,'#fff0cd'),
  '<path fill="#af9475" d="M0 0H84V84H0Z"/>'+stones.map((d,i)=>'<path fill="'+['#d4c2a9','#e2cdb1','#c2b7a4','#d7c8b6'][i%4]+'" d="'+d+'"/>').join(''),
  '<path fill="#935935" d="M0 0H168V84H0Z"/>'+[0,1,2].map(i=>
    '<g transform="translate(0 '+i*28+')"><path fill="'+['#ca8753','#d39561','#bd7748'][i]+'" d="M0 0H168V25H0Z"/>'+
    '<path fill="none" stroke="#edbc80" stroke-width="2" d="M0 2H168M8 16Q35 9 55 14T100 15M117 9L155 8"/>'+
    '<path stroke="#965933" stroke-width="3" d="M'+[42,120,77][i]+' 0v26"/></g>').join(''),
  '<path fill="#e8cca0" d="M0 0H84V84H0Z"/><path fill="#345c69" d="M2 2H82V82H2Z"/>'+
    turns(4,42,42,'<path fill="#91b2a3" d="M3 3H32Q28 28 3 32Z"/><path fill="#eec080" d="M3 3H20Q16 17 3 20Z"/>')+rosette
]
export const floorArt=new Map<string,string>(flooring.map(([key,,,span],i)=>[key,paper(prints[i],84*span,true)]))
