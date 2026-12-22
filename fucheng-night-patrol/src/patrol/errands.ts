import {paper} from '../theatre/paper'
import {residents,type Resident} from '../theatre/maps'

type Extra='nine'|'park'|'ticket'
type Trigger=Extra|'seat'|'garden'|'water'|'pave'|'watch'|'supper'|'dessert'|'rice'|'fortune'|'seeds'
type Job={extra?:Extra,reward?:'turtlePrint'|'parkPrint',who:Resident,when:Trigger,name:string,request:string,goal:string,thanks:string,art:string}
const cut=(d:string,fill:string)=>'<path fill="'+fill+'" d="'+d+'"/>'
const gold='#edb452',ink='#453746',red='#b34431',jade='#477873',ivory='#ffedc4',oak='#af6939'
const thread='<path d="M52 18Q41 -2 29 9T11 20" fill="none" stroke="#a34230" stroke-width="4"/>'
const seal=(cx:number,cy:number,r:number,c:string)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+c+'"/>'
export const errands:Job[]=[
  {who:'bookseller',when:'watch',name:'末班書籤',request:'客人說，打烊以後，書裡的時間會倒著走。幫我看看林百貨的錶。',goal:'到林百貨夜巡，遇見懷錶仔',thanks:'原來牠也捨不得翻到最後一頁。這張書籤給你。',art:paper(thread+cut('M31 14H66V80L49 68 31 80Z',jade)+seal(48,19,4,gold)+seal(48,44,14,ivory)+cut('M46 33H50V43L57 48 54 51 46 46Z',ink))},
  {who:'luban',when:'seat',name:'木匠曲尺',request:'誰最先坐上新椅子，誰就有福氣。幫我找個好位置吧。',goal:'擺放長椅、石凳、包管竹椅、圓凳或長凳',thanks:'椅腳穩穩的。這把小曲尺送你，量量下一張椅子。',art:paper(cut('M14 8H36V54H83V74H14Z',oak)+cut('M14 8H33V54H80V69H14Z',gold)+Array.from({length:7},(_,i)=>cut('M14 '+(14+7*i)+'h'+(i%2?6:11)+'v2H14Z',ink)).join('')+seal(69,61,4,oak))},
  {who:'fruit-seller',when:'garden',name:'芒果籽',request:'這顆籽跟著我走了一條街，想挑個有花有草的地方住。',goal:'擺放花圃、盆栽、落花或草皮',thanks:'你聽，土裡有人打哈欠。明年夏天記得回來。',art:paper(cut('M51 39Q16 40 7 13Q44 8 51 39',jade)+cut('M49 43Q44 6 86 7Q81 30 49 43','#9da75b')+cut('M46 56L49 21L54 19L51 56Z',jade)+cut('M17 64Q26 33 70 40Q88 48 76 65Q57 86 17 64',oak)+cut('M17 61Q26 31 70 38Q87 45 73 60Q53 73 17 61',gold))},
  {who:'boatman',when:'water',name:'半張船票',request:'今晚有位客人怕水。讓河上多一點東西陪他吧。',goal:'在美食街放一件水上家具',thanks:'這半張留給你，另一半讓水帶走。哪天碰上了，就能搭船。',art:paper(cut('M7 19H87V35Q74 42 87 49V65H7V49Q20 42 7 35Z','#d49153')+cut('M17 24H76V59H17Z',ivory)+cut('M22 46H60L51 54H31ZM39 28V43H25ZM43 30L54 43H43Z',jade)+'<path stroke="'+red+'" stroke-width="3" stroke-dasharray="4 3" d="M67 20V65"/>')},
  {who:'mazu',when:'seeds',name:'護心袋',request:'夜裡撿到的種子，有一顆會跟著你的心跳。你聽聽看。',goal:'夜巡時收下一顆愛心種子',thanks:'聽到了吧？把那一聲收進袋裡，路就不遠了。',art:paper(cut('M27 7H69L62 24Q91 69 61 76H35Q5 69 34 24Z',red)+cut('M30 20H66V27H30Z',gold)+cut('M48 65Q19 41 37 38Q44 36 48 43Q54 34 62 39Q74 45 48 65',ivory))},
  {who:'zaojun',when:'supper',name:'試味匙',request:'紙上寫了九道菜，我還少一句「好吃」。替我試一道？',goal:'在美食街吃完任一道料理',thanks:'好，這下菜單寫完了。湯匙給你，記得趁熱。',art:paper(cut('M28 44L68 8Q82 5 78 17L43 58C20 94 -6 62 28 44',jade)+cut('M25 40L68 6Q80 2 75 13L39 54C17 87 -5 58 25 40',ivory)+seal(26,52,10,'#d6ab78')+seal(69,11,3,red))},
  {who:'chef',when:'pave',name:'攤前小燈',request:'收攤時我老踩進水窪，幫我鋪一小段乾路吧。',goal:'在美食街鋪一件鋪地家具',thanks:'終於能穿布鞋上工了。這盞燈送你照路。',art:paper('<path fill="none" stroke="'+ink+'" stroke-width="5" d="M35 23V13Q48 -4 61 13V23"/>'+cut('M20 24H76L65 69H31Z',gold)+cut('M20 24H36L40 69H31ZM76 24H60L56 69H65Z','#d17e38')+cut('M13 26L31 13H65L83 26ZM26 67H70V75H26Z',red)+seal(48,47,10,ivory))},
  {who:'baker',when:'dessert',name:'梅花餅模',request:'我把甜味藏在最後一口。幫我嚐嚐看，藏得好不好？',goal:'吃完椪餅或杏仁豆腐',thanks:'竟然被你找到了。下回我把它藏進花瓣裡。',art:paper(cut('M21 6H75V58H56V81H40V58H21Z',oak)+cut('M21 6H71V54H21Z','#d69356')+Array.from({length:5},(_,i)=>'<g transform="rotate('+i*72+' 46 30)">'+seal(46,19,9,'#884532')+'</g>').join('')+seal(46,30,6,gold))},
  {who:'ricecook',when:'rice',name:'稻穗結',request:'鍋底的飯碗仔說，今天米粒特別香。你也嚐一碗？',goal:'吃完米糕或滷肉飯',thanks:'香氣來自田裡。我把最後一束稻穗紮給你。',art:paper(cut('M45 8H50V78H45Z',jade)+[14,26,38].map(y=>'<g transform="translate(48 '+y+')">'+cut('M-1 12Q-19 13 -19 -5Q-6 -5 -1 12',gold)+cut('M1 12Q19 13 19 -5Q6 -5 1 12','#d08a39')+'</g>').join('')+cut('M48 60L24 52V71L48 64L72 71V52Z',red)+seal(48,62,6,'#cd6445'))},
  {who:'yue-lao',when:'fortune',name:'月牙紅線',request:'有一支籤自己溜回了筒裡。你抽抽看，說不定它在等你。',goal:'找月老抽一次籤，需一枚香油錢',thanks:'籤上的字先別急著懂。這一段紅線，留著綁好夢。',art:paper(cut('M62 4C-6 14 19 101 83 62C36 73 25 23 62 4',gold)+'<path d="M8 68C18 53 32 58 46 62C84 73 69 29 51 58Q46 74 73 79" fill="none" stroke="'+red+'" stroke-width="5"/>'+seal(49,61,6,red))},
  {who:'boatman',extra:'ticket',when:'ticket',name:'潮水的回程票',request:'那半張船票漂到林默娘公園了。潮水退時，替我把它帶回來吧。',goal:'林默娘公園取材 20 秒後，靠近沙洲上的回程票',thanks:'兩張票合起來，背面竟是我娘寫的「早點回來」。這回換我搭船了。',art:paper(cut('M8 16H86V66H8V47L18 40L8 33Z',jade)+cut('M24 23H78V59H24Z',ivory)+cut('M28 46H71L60 55H39ZM48 26V42H33ZM53 29L66 42H53Z',red))},
  {who:'luban',extra:'nine',reward:'turtlePrint',when:'nine',name:'九碑拓印',request:'石龜也有換班的時候。替我記下牠們亮起來的順序吧。',goal:'接下後通關赤崁樓五分鐘副本',thanks:'這座贔屭小碑留在你家門前，替你顧厝。',art:paper(cut('M17 6H79V78H17Z',ivory)+cut('M23 11H73V72H23Z',jade)+Array.from({length:9},(_,i)=>seal(33+i%3*15,22+Math.floor(i/3)*18,5,gold)).join(''))},
  {who:'fruit-seller',extra:'park',reward:'parkPrint',when:'park',name:'秋葉書信',request:'風一吹，巴克禮的樹就寫信給我。能替我帶一封回來嗎？',goal:'接下後通關巴克禮公園五分鐘副本',thanks:'這棵落羽松讓你帶回去。明年換你收信。',art:paper(cut('M6 23H90V74H6Z',gold)+cut('M6 23H90L48 59Z',ivory)+cut('M50 51Q24 33 65 4Q72 41 50 51',red))}
]
export const jobKey=(job:Job)=>job.extra??job.who
export type Journal=Partial<Record<Resident|Extra,'taken'|'ready'|'done'>>
export const client=(job:Job)=>residents.find(r=>r.id===job.who)!
export const token=(job:Job)=>'gift-'+jobKey(job)
export function advance(journal:Journal,event:Trigger){
  const job=errands.find(j=>j.when===event)
  if(!job||journal[jobKey(job)]!=='taken')return false
  journal[jobKey(job)]='ready'
  return true
}
export function directions(job:Job,journal:Journal){
  const person=client(job)
  switch(journal[jobKey(job)]){
    case 'taken':return '已接下　'+job.goal
    case 'ready':return '可回報　找'+person.name+'聊聊，領取謝禮'
    case 'done':return job.thanks
    default:return '找'+person.name+'聊聊，接下委託'
  }
}
