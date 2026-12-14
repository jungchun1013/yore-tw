import {paper} from '../theatre/paper'
export const newDishes:Record<string,string>={
  shrimp:paper(`<ellipse cx="48" cy="50" rx="46" ry="24" fill="#68785e"/>
    <ellipse cx="48" cy="45" rx="46" ry="24" fill="#b0b482"/>
    <ellipse cx="48" cy="46" rx="38" ry="18" fill="#f5dfac"/>
    <path fill="#71834a" d="M12 46Q2 30 17 33Q9 14 28 22Q31 8 40 21L55 44Z"/>
    ${[0,1,2].map(i=>`<g transform="translate(${13+9*i} ${33+10*i}) rotate(-18)">
    <rect width="52" height="15" fill="#af572a" rx="6"/><rect width="52" y="-4" height="15" fill="#e59636" rx="6"/>
    <path fill="#f6be68" d="M6 -4H45L33 2H3Z"/><ellipse cx="50" cy="4" rx="5" ry="7" fill="#ffdfab"/>
    <circle cx="49" cy="4" r="3" fill="#d66239"/></g>`).join('')}`),
  melon:paper(`<path fill="#597660" d="M53 28L63 1 69 3 60 31Z"/>
    <path fill="#f1cf92" d="M16 22L25 73Q48 83 71 73L80 22Z"/>
    <path fill="#a45328" d="M19 25L27 70Q47 79 69 70L77 25Z"/>
    <ellipse cx="48" cy="23" rx="32" ry="12" fill="#ffdfaa"/>
    <ellipse cx="48" cy="24" rx="28" ry="9" fill="#86411f"/>
    <path fill="#e5ae66" d="M26 22L39 18 43 25 31 28ZM51 22L63 19 66 25 55 29Z"/>
    <path fill="#e3b771" d="M22 43Q48 53 74 43L71 61Q48 71 25 61Z"/>
    <path fill="#64825c" d="M48 59Q41 49 33 53Q38 61 48 59Q60 60 63 50Q51 50 48 59Z"/>`),
  tofu:paper(`<ellipse cx="48" cy="70" rx="23" ry="6" fill="#934735"/>
    <path fill="#bd5a40" d="M3 36Q8 75 48 73Q89 74 93 36Z"/>
    <ellipse cx="48" cy="35" rx="45" ry="23" fill="#fae7c7"/>
    <ellipse cx="48" cy="35" rx="40" ry="19" fill="#c88b4c"/>
    ${[0,1,2].map(i=>`<g transform="translate(${10+13*i} ${32+5*i}) rotate(-14)">
    <ellipse cx="18" cy="1" rx="18" ry="10" fill="#e9c79a"/><ellipse cx="18" cy="-2" rx="18" ry="10" fill="#fff0ce"/></g>`).join('')}
    ${[[52,22],[64,25],[58,31],[74,31],[69,38],[77,39],[48,29]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="5.6" ry="4.6" fill="#85382c"/>`).join('')}`)
}
