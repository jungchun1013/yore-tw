import {paper} from './paper'
import {timberColor} from './ink'

// Match the round stool's wood. The painted band moves around the axle
// while the toe stays on the ground, even at the one-cell street size.
const diamonds=Array.from({length:5},(_,i)=>
  '<path transform="translate('+(18+i*24)+' 0)" d="M0 29L7 34L0 39L-7 34Z"/>'
).join('')
function print(spinning:boolean){
  return paper(`<clipPath id="paint"><path d="M5 27H79V42H5Z"/></clipPath>
    ${spinning?`<style>@media (prefers-reduced-motion:no-preference) {
      @keyframes turn {to {transform:translateX(-24px)}}
      #weave {animation:turn .15s linear infinite}
    }</style>`:''}
    <path fill="${timberColor(68)}" d="M36 62H48V73L44 82H40L36 73Z"/>
    <path fill="${timberColor(96)}" d="M6 39H78Q66 63 49 71H35Q17 62 6 39Z"/>
    <path fill="${timberColor(128)}" d="M9 38H71Q62 57 47 66H35Q21 59 9 38Z"/>
    <path fill="#4e7972" d="M9 44H75L69 54H15Z"/>
    <path fill="${timberColor(164)}" d="M5 27Q8 16 31 13H53Q76 16 79 27V45H5Z"/>
    <path fill="#b64934" d="M5 26H79V42H5Z"/>
    <g clip-path="url(#paint)"><g id="weave" fill="#ffdda2">${diamonds}</g></g>
    <path fill="${timberColor(96)}" d="M36 3H48V18H36Z"/>
    <path fill="${timberColor(128)}" d="M33 2H51V8H33Z"/>
    <path fill="${timberColor(164)}" d="M33 2H51V5H33Z"/>`,84)
}
export const topArt=[print(false),print(true)]
