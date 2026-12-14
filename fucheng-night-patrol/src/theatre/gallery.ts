// Cut on the same 96 × 84 sheet as the rest of the shop.
// Flower, fruit and leaf are individual pieces. Only inset panels carry a pattern.
const repeat=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join('')
const shades=[['#bd5242','#f3c261','#315652'],['#4e7b96','#f5d293','#213f5a'],['#b47283','#ffda96','#667343']]
const flower=(x:number,y:number,step:number,size=1)=>{
  const [petal,heart,leaf]=shades[step%3]
  return `<g transform="translate(${x} ${y}) scale(${size})">
  ${repeat(4,i=>`<g transform="rotate(${90*i})">
    <path d="M3-3Q3-9 9-9Q9-3 3-3" fill="${leaf}"/>
    <path d="M0 0Q-6-5 0-10Q6-5 0 0" fill="${petal}"/></g>`)}
  <circle r="2.45" fill="${heart}"/></g>`
}
const bottle=(x:number,y:number,colour:string,scale:number)=>`<g transform="translate(${x} ${y}) scale(${scale})">
 <path d="M-3-16H3V-13L6-11V0H-6V-11L-3-13" fill="${colour}"/>
 <path d="M-4-13H2L-3-10V-2H-4" fill="#fff5c5" opacity=".55"/>
 <path d="M-3-18H3V-15H-3" fill="#47352e"/>
 <path d="M-5-9H5V-3H-5" fill="#f9e5bd"/>
 <path d="M-3-7H3V-5H-3" fill="#c28445"/></g>`

function perfume(s:number){
  return `<path fill="#603c29" d="M11 82V18H23Q48-13 73 18H85V82H76V76H20V82Z"/>
  <path fill="#a45330" d="M9 18H22Q48-10 74 18H87V23H9Z"/>
  <path fill="#dd9754" d="M7 16H23Q48-12 73 16H89V20H7Z"/>
  <path fill="#3e6661" d="M14 21H82V73H14Z"/>
  <path d="M18 24H46V64H18Z" fill="#263d3a"/><path d="M19 25H45V61H19Z" fill="#906239"/>
  <path d="M17 43H46V46H17ZM17 61H46V64H17Z" fill="#efb873"/>
  ${bottle(26,43,'#a24423',.94)}${bottle(39,43,'#345852',.7)}
  ${bottle(25,61,'#4f7476',.68)}${bottle(37,61,'#78472d',.8)}
  <path d="M49 23H79V64H49Z" fill="#bd8955"/><path fill="#f4deaf" d="M51 25H77V62H51Z"/>
  <path d="M52 29H76M52 58H76" stroke="#709287" stroke-width="1.3"/>
  ${flower(64,43.5,s,1.18)}
  <path d="M9 67H87V72H9" fill="#d88b4b"/><path fill="#723b21" d="M44 68H52V71H44"/>
  <path d="M41 14Q48 1 55 14Z" fill="#674830"/><circle cx="48" cy="11" r="2.4" fill="#efc67d"/>`
}
function sink(on:boolean){
  return `<path d="M10 5H86V54H10" fill="#436a61"/>
  ${repeat(3,i=>`<path fill="#faedce" d="M${12+i*24} 7h23v24h-23Z"/>${flower(23.5+24*i,19,i===1?0:1)}`)}
  <path d="M17 52H79L75 81H21" fill="#855a49"/><path d="M23 52H73L70 79H26" fill="#659385"/>
  <path fill="#d9b481" d="M46 58H49V80H46Z"/><circle fill="#f9d37f" cx="40" cy="65" r="2.5"/><circle fill="#f9d37f" cx="55" cy="65" r="2.5"/>
  <path d="M11 32H85L93 49L88 58H8L3 49Z" fill="#ba9476"/>
  <path fill="#e9d3ad" d="M11 32H85L93 49H3Z"/>
  ${repeat(21,i=>`<path transform="translate(${8+(37*i)%79} ${51+i%5}) rotate(${i*29})" d="M-1 0L1-1L2 1H0" fill="${['#628275','#f1cd99','#a45839'][i%3]}"/>`)}
  <ellipse cx="48" cy="41.5" rx="28" ry="6.5" fill="#6d5640"/>
  <ellipse cx="48" cy="43" rx="26" ry="5" fill="${on?'#6fb1b0':'#c9af88'}"/>
  <path d="M47 35V26Q47 19 54 19Q61 19 61 27" fill="none" stroke="#77472d" stroke-width="5"/>
  <path d="M46 35V26Q46 19 53 19Q60 19 60 27" fill="none" stroke="#e4a24a" stroke-width="3"/>
  ${on?'<path fill="#cde9db" d="M59 27H63V42H59Z"/><ellipse cx="60" cy="42" rx="9" ry="2" stroke="#fdf4ce" fill="none"/>':''}`
}
function screen(on:boolean){
  const wood='#703d2e'
  return `<path fill="${wood}" d="M2 19L28 10H34V6H40V2H56V6H62V10H68L94 19V82H89V76L68 70V79H62V70H34V79H28V70L7 76V82H2Z"/>
  <path d="M4 21L28 13H68L92 21V73L68 66H28L4 73Z" fill="#ecb360"/>
  <path d="M7 24L27 17H69L89 24V68L69 62H27L7 68Z" fill="${on?'#344763':'#fae2b8'}"/>
  <circle cx="${on?42:54}" cy="30" r="10" fill="${on?'#ffda88':'#d56042'}"/>
  <path d="M7 46L24 35L51 48L71 32L89 44V68L69 62H27L7 68Z" fill="${on?'#586e88':'#91a384'}"/>
  <path d="M7 54L24 49L37 52L57 43L89 56V68L69 62H27L7 68Z" fill="${on?'#223947':'#416b62'}"/>
  <path d="M7 63L26 57H69L89 62V68L69 62H27L7 68Z" fill="#e8b96c"/>
  ${[27,65].map(x=>`<path fill="${wood}" d="M${x} 11h4v57h-4Z"/><path fill="#ffda80" d="M${x} 12h1v54h-1Z"/>`).join('')}
  <path stroke="#edb665" stroke-width="2" d="M42 7V13M48 5V13M54 7V13"/>`
}
function moon(on:boolean){
  return `<path d="M4 55Q48 64 92 55L77 67H19Z" fill="#49354a"/>
    <path d="M4 54Q48 60 92 54L87 59H9Z" fill="#ce7a4c"/>
    <path d="M65 5A29 29 0 1 0 76 48A26 26 0 0 1 65 5" fill="${on?'#ffd57a':'#ebac63'}"/>
    <path d="M16 49L42 32L74 55H23Z" fill="#597e7a"/><path d="M37 55L62 40L80 55Z" fill="#313e56"/>
    <path d="M13 52L47 55L71 51L85 54L64 58L24 57Z" fill="#ebcca2"/>
    <path d="M56 18L59 26L66 28L59 31L56 39L53 31L46 28L53 26Z" fill="${on?'#fff7c6':'#d86443'}"/>
    <path d="M22 70H62M42 74H78M30 78H58M44 82H51" stroke="${on?'#ffdf8f':'#d2a675'}" stroke-width="2.8" stroke-linecap="round"/>`
}
export function gallery(key:string,step:number){
  switch(key){
    case 'perfumery':return perfume(step)
    case 'basin':return sink(!!step)
    case 'folding':return screen(!!step)
    case 'moonboat':return moon(!!step)
    default:return ''
  }
}
