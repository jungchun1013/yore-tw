import {tours} from './outings'
const repeat=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const dusk=['#df995c','#e6ad7d','#c18783','#a1bf98','#77acbe','#d68a73','#9bb7b1']
export const grounds=['#b39b8c','#b68c78','#a99aa4','#9baf87','#92afad','#bc9389','#a6aa91']
const roof=(x:number,y:number,w:number,color='#465268')=>`<g transform="translate(${x} ${y}) scale(${w/160} 1)">
<path fill="#b45036" d="M15 0H145V58H15Z"/><path fill="#fae2ae" d="M18 4H142V12H18Z"/>
${repeat(5,i=>`<path fill="#593f37" d="M${27+i*23} 19h15v32h-15z"/>`)}
<path fill="${color}" d="M0 -21Q30 -2 49 -31H111Q130 -2 160 -21L151 1H9Z"/>
<path fill="#ffcf74" d="M0 -21Q30 -2 49 -31H111Q130 -2 160 -21Q126 0 109 -27H51Q34 0 0 -21M8 0H152V4H8Z"/></g>`
const tree=(x:number,y:number,k:number)=>`<g transform="translate(${x} ${y}) scale(${k})"><path fill="#885438" d="M-10 0L0 -72L11 0Z"/><path fill="#465f53" d="M-46 -24L0 -96L46 -24Z"/><path fill="#7c9458" d="M-39 -45L0 -104L39 -45Z"/><path fill="#abb45e" d="M-27 -67L0 -110L27 -67Z"/></g>`
const scenes=[
  '', // Courtyard thumbnail uses the actual paper stage.
  '<path fill="#aa6045" d="M95 42H985V109H95Z"/>'+repeat(22,i=>`<path fill="#f8d899" d="M${106+i*40} 103v-32a14 14 0 0128 0v32Z"/>`)+'<path fill="#fff0c9" d="M456 108V30H624V108H588V73Q540 26 492 73V108Z"/><path fill="#59575a" d="M438 32L540 4L642 32Z"/>',
  '<path fill="#ab503b" d="M117 106V54L373 14V105M398 106V15L951 43V106Z"/><path fill="#433c49" d="M159 104V62L358 30V104M427 104V50H893V104Z"/>'+repeat(13,i=>`<path fill="#f4cd8a" d="M${432+i*37} 52h15v52h-15Z"/>`),
  repeat(19,i=>tree(i*61,110,.6+.4*Math.sin(i*17)**2))+'<path d="M280 110Q540 21 800 110" stroke="#99492c" stroke-width="18" fill="none"/><path d="M280 101Q540 12 800 101" stroke="#f8bc6a" stroke-width="5" fill="none"/>',
  '<path fill="#498695" d="M0 65H1080V112H0Z"/>'+repeat(14,i=>`<path fill="#fff1b9" d="M${13+i*77} ${73+i%4*10}h43l-13 3h-32Z"/>`)+'<path fill="#fff3d9" d="M410 83L483 98L568 70L535 104H438ZM486 90V10L549 70ZM478 90L427 74L478 26Z"/>'+tree(820,106,.88)+tree(880,106,.7),
  roof(315,62,450,'#8a5140')+repeat(5,i=>`<path stroke="#5d4340" stroke-width="4" d="M${376+i*82} 53v51"/><ellipse fill="#da492e" cx="${376+i*82}" cy="82" rx="17" ry="20"/><ellipse fill="#ffb85f" cx="${376+i*82}" cy="82" rx="10" ry="18"/>`),
  roof(108,79,285)+roof(687,79,285)+roof(340,43,400,'#407669')+tree(193,108,.8)+tree(887,108,.8)
]
export const banners=tours.map((_,i)=>i===0?new URL('./chihkan.webp',import.meta.url).href:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="120" viewBox="0 0 1080 120">
<path fill="${dusk[i]}" d="M0 0H1080V120H0Z"/><circle fill="#ffdd9e" cx="736" cy="43" r="35"/>
<path fill="#605466" opacity=".44" d="M0 81L170 21L460 99L655 47L782 93L991 29L1080 69V120H0Z"/>
${scenes[i]}<path fill="#735443" d="M0 116H1080V120H0Z"/></svg>`))
