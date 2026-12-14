import {paper} from './paper'

// Cut across each vertical spindle at 90°. The whole assembly tilts together.
const sageShadow='#586749', sage='#8a9a7b', sheen='#acbb9c'
const leftRoll=paper(`
  <path fill="#70432e" d="M7 4Q7 1 10 1H17Q20 1 20 4V81Q20 83 17 83H10Q7 83 7 81Z"/>
  <path fill="#b57849" d="M7 4Q7 1 10 1H16V80H7Z"/>
  <path fill="#ac774a" d="M2 12Q2 8 6 8H20Q24 8 24 12V73Q24 77 20 77H6Q2 77 2 73Z"/>
  <path fill="#e9bf82" d="M1 11Q1 7 5 7H17Q21 7 21 11V71Q21 75 17 75H5Q1 75 1 71Z"/>
  <path fill="#ffe2aa" d="M4 8H10V74H4Z"/>
  <rect fill="${sageShadow}" x="2" y="12" width="22" height="60"/>
  <rect fill="${sage}" x="1" y="12" width="20" height="58"/>
  <path fill="${sheen}" d="M4 12H10V70H4Z"/>
`,25)

const rightRoll=paper(`
  <path fill="#70432e" d="M6 6Q6 1 13 1Q20 1 20 6V79Q20 83 14 83H12Q6 83 6 79Z"/>
  <path fill="#b57849" d="M6 6Q6 1 14 1V81H6Z"/>
  <path fill="#ac774a" d="M2 13Q2 8 7 8H19Q24 8 24 13V72Q24 77 19 77H7Q2 77 2 72Z"/>
  <path fill="#e9bf82" d="M1 12Q1 7 6 7H16Q21 7 21 12V70Q21 75 16 75H6Q1 75 1 70Z"/>
  <path fill="#ffe2aa" d="M5 8H10V74H5Z"/>
  <rect fill="${sageShadow}" x="2" y="12" width="22" height="60"/>
  <rect fill="${sage}" x="1" y="12" width="20" height="58"/>
  <path fill="${sheen}" d="M5 12H9Q9 42 11 70H5Z"/>
`,25)

const hills=paper(`
  <path fill="#f9e6c1" d="M0 9H66V75H0Z"/>
  <circle cx="42" cy="32" r="13" fill="#be7541"/>
  <circle cx="41" cy="30" r="13" fill="#edaa4c"/>
  <path fill="#a5a064" d="M0 47L18 30L66 62V75H0Z"/>
  <path fill="#737753" d="M0 66L45 42L66 54V75H0Z"/>
  <path fill="#ffefd1" d="M11 75Q13 68 29 65T30 56Q54 60 40 65T33 75Z"/>
`,66)

// Two folded paper chevrons, with a darker underside along each cut edge.
const foldMark=paper(`
  <path fill="#813a25" d="M5 18L18 9L46 43L18 78L5 68L26 43Z"/>
  <path fill="#b84b2c" d="M3 15L16 6L44 40L16 74L3 64L24 40Z"/>
  <path fill="#d96c3f" d="M3 15L16 6L44 40H24Z"/>
  <path fill="#813a25" d="M50 17L64 8L93 42L63 77L50 67L72 42Z"/>
  <path fill="#b84b2c" d="M48 14L62 5L91 39L61 73L48 63L70 39Z"/>
  <path fill="#d96c3f" d="M48 14L62 5L91 39H70Z"/>
`)

export function mapScroll(controls:string){
  return `<div id="mapScroll">
    <img class="mapRoll leftRoll" src="${leftRoll}" alt="" draggable="false">
    <button id="mapToggle" aria-label="地圖繪卷" aria-expanded="false" aria-controls="pan" title="展開地圖繪卷">
      <img class="mapCover" src="${hills}" alt="" draggable="false">
      <img class="mapRoll" src="${rightRoll}" alt="" draggable="false">
      <span class="mapLabel">地圖</span>
      <img class="mapFold" src="${foldMark}" alt="" draggable="false">
    </button>
    ${controls}
  </div>`
}
