// Additional paper pieces on the same 96 × 84 cutting mat as the shop.
const repeat=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('')
const flower=(x:number,y:number,shade:string)=>`<g transform="translate(${x} ${y})" fill="${shade}">
  ${repeat(5,i=>`<ellipse cy="-5" rx="4.1" ry="5.5" transform="rotate(${72*i})"/>`)}
  <circle r="3.4" fill="#e9a138"/></g>`
const water='<path fill="#71918a" d="M4 71Q32 65 92 70L79 74H20ZM28 78H69L52 81Z"/>'
export function keepsake(key:string,on:boolean){
  switch(key){
    case 'skiff':return water+`<path d="M9 57V30" stroke="#83482e" stroke-width="6"/>
      <path d="M5 31H13M5 37H13M5 40H13" stroke="#e7ae70" stroke-width="2"/>
      <path fill="none" stroke="#aa6b39" stroke-width="2" d="M10 39Q13 63 28 50"/>
      <g transform="rotate(${on?-5:1} 21 56)">
      <path fill="#642e22" d="M12 45Q48 56 93 42L78 64Q51 77 26 66Z"/>
      <path fill="#b46734" d="M19 48Q52 53 89 45L78 62Q51 72 24 62Z"/>
      <path fill="#6c3e25" d="M31 50Q36 20 53 24L65 27L68 50Z"/>
      <path fill="#d79b46" d="M40 48Q46 15 69 25Q81 28 79 48Z"/>
      ${repeat(4,i=>`<path d="M${44+i*9} 48q2 -19 ${12-i*5} -23" stroke="#f8cd7f" stroke-width="2" fill="none"/>`)}
      <path d="M13 45Q48 58 92 42M23 58Q51 67 82 55" stroke="#f1b967" stroke-width="3" fill="none"/>
      <path d="M36 30L40 18H73" fill="none" stroke="#6e3a27" stroke-width="2"/>
      <path d="M70 18V28" stroke="#87442d" stroke-width="2"/>
      <ellipse cx="70" cy="32" rx="6" ry="8" fill="${on?'#ffe397':'#cc432a'}"/>
      <path d="M67 24H73M67 40H73" stroke="#72362a" stroke-width="3"/></g>`
    case 'raft':return water+`<g transform="translate(0 ${on?-2:0})">
      ${repeat(4,i=>`<rect x="${6+i*2}" y="${47+i*6}" width="${84-i*4}" height="7" rx="3" fill="${i%2?'#99632d':'#d19b49'}"/>
        <path stroke="#f9d694" stroke-width="1.4" d="M${9+i*2} ${48+i*6}h${78-i*4}"/>`)}
      <path stroke="#785035" stroke-width="4" d="M22 48L27 72M74 48L69 72"/>
      <path stroke="#eacc91" stroke-width="2" d="M24 48L29 72M72 48L67 72"/>
      <path fill="#466856" d="M23 37H74L68 59H29Z"/><path fill="#6d9471" d="M19 36H77V43H19Z"/>
      ${repeat(5,i=>`<path fill="${i%2?'#748044':'#a8ad53'}" d="M${21+12*i} 43q-15 -8 -13 -21q16 5 13 21q5 -19 15 -17q1 12 -15 17"/>`)}
      ${flower(30,29,'#ffedc4')}${flower(64,29,'#e47768')}${flower(47,20,on?'#fce5a4':'#dc5249')}
      ${on?flower(46,39,'#fff1d4')+flower(73,42,'#fff5cb')+flower(20,41,'#ef8867'):''}</g>`
    case 'lion':return `<path fill="#663527" d="M16 13L48 2L80 13V64L48 82L16 64Z"/>
      <path fill="#9c412b" d="M19 14L48 5L77 14V61L48 77L19 61Z"/>
      <path fill="#d99d50" d="M19 18L37 20L48 8L59 20L77 18L73 36L80 45L65 57H31L16 45L23 36Z"/>
      ${repeat(2,i=>`<g transform="translate(${i?96:0} 0) scale(${i?-1:1} 1)">
        <circle cx="29" cy="24" r="8" fill="#476453"/><circle cx="29" cy="24" r="4" fill="#b9bc79"/>
        <path fill="#3f625b" d="M45 28Q21 9 22 38T36 56L49 47Z"/>
        <circle cx="36" cy="35" r="7" fill="#fff1cf"/><circle cx="38" cy="36" r="4" fill="#412e25"/>
        <path fill="#f5c378" d="M23 22L45 27V33Q29 31 23 22"/></g>`)}
      <path fill="#d77b38" d="M37 41Q48 33 59 41L48 51Z"/><path fill="#3d3531" d="M42 40H54L48 45Z"/>
      <g transform="rotate(${on?-11:3} 48 51)"><circle cx="48" cy="61" r="13" fill="none" stroke="#e8b55c" stroke-width="5"/>
      <path fill="#eee1bd" d="M6 51L19 47H77V55H19Z"/><path fill="#717870" d="M6 51H76V55H19Z"/>
      <path stroke="#b84528" stroke-width="6" d="M72 51H91"/><path stroke="#e7ab49" stroke-width="5" d="M73 43V59M89 47V55"/></g>
      <path fill="#ffefd1" d="M34 46L38 55L42 46M54 46L58 55L62 46"/>`
    case 'plum':return `<ellipse cx="48" cy="34" rx="24" ry="7" fill="#562e27"/>
      ${on?'<g transform="rotate(-12 48 34)"><path fill="#cc9b52" d="M32 7H66L62 46H34Z"/><path fill="#f5d799" d="M34 11L67 6L62 43H36Z"/><path fill="#be4129" d="M47 13L57 21L49 30L39 22Z"/></g>':''}
      <path fill="#874324" d="M27 33Q46 42 69 33C87 44 79 70 69 78Q48 84 27 78C14 65 11 45 27 33"/>
      <path fill="#b26338" d="M27 37Q48 45 68 37Q80 55 66 74Q48 80 28 74Q17 54 27 37"/>
      <path fill="#f1c87a" d="M19 48Q48 54 77 48V65Q48 72 19 65Z"/>
      <path fill="#aa392a" d="M48 41L65 57L48 75L31 57Z"/>${flower(48,57,'#fff3d1')}
      <g transform="${on?'translate(40 3) rotate(38 48 30)':'translate(0 2)'}"><rect fill="#673c29" x="23" y="25" rx="3" width="50" height="9"/>
      <path fill="#bc412c" d="M17 32L24 19H71L78 32L69 29L63 34L49 29L32 35L25 29Z"/>
      <path stroke="#ffca70" stroke-width="3" d="M24 25H72"/></g>`
    case 'terrazzo':return `<path fill="#644a3b" d="M17 72H79L75 81H21Z"/>
      <path fill="#829287" d="M20 61H76L80 76H16Z"/>
      ${repeat(18,i=>`<path fill="${['#efd5a1','#3b5256','#ba6055'][i%3]}" d="M${22+i*17%51} ${65+i*7%10}l3 -2l2 3Z"/>`)}
      <path fill="#366461" d="M22 61V28A26 26 0 0 1 74 28V61Z"/>
      <path fill="${on?'#ffdf86':'#cac5a3'}" d="M27 60V28A21 21 0 0 1 69 28V60Z"/>
      ${repeat(4,i=>`<path transform="rotate(${90*i} 48 36)" d="M48 36Q25 15 48 16Q70 16 48 36" fill="none" stroke="#46716a" stroke-width="3"/>`)}
      <circle cx="48" cy="36" r="5" fill="#ce643e"/><path stroke="#c39554" stroke-width="5" d="M18 61H78"/>`
    default:return ''
  }
}
