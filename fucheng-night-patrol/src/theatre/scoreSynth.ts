// Two instrumental arrangements written for this street. The scheduler owns
// one context and a bus per performance, so fades also silence queued notes.
type Track='street'|'patrol'
let context:AudioContext|undefined, bus:GainNode|undefined
let music:GainNode|undefined
let playing:Track|undefined
let pulse=0,next=0,timer=0
const positions:Record<Track,number>={street:0,patrol:0}
const notes=new Map<number,AudioBuffer>()
const hz=(n:number)=>440*2**((n-69)/12)

// A picked string with a short nail attack. Each harmonic rings for a
// different duration, with a quiet detuned second string at the bridge.
function guitar(n:number){
  if(notes.has(n))return notes.get(n)!
  const c=context!,rate=c.sampleRate,buf=c.createBuffer(1,Math.floor(rate*2.9),rate)
  const data=buf.getChannelData(0)
  for(let k=1;k<=9;k++){
    const frequency=hz(n)*k*(1+.000055*k*k)
    const w=2*Math.PI*frequency/rate
    const fall=Math.exp(-(1.55+.36*k+.008*(n-40))/rate)
    let amp=.40*Math.sin(.79*k)/k
    const a=2*Math.cos(w)
    let last=-Math.sin(w),sample=0
    for(let i=0;i<data.length;i++){
      data[i]+=amp*sample
      const temp=a*sample-last;last=sample;sample=temp;amp*=fall
    }
  }
  for(let i=0;i<data.length;i++){
    data[i]*=Math.min(1,i/130,(data.length-i)/450)
    if(i<510)data[i]+=(Math.random()-.5)*.038*(1-i/510)
  }
  notes.set(n,buf)
  return buf
}
function pick(n:number,time:number,volume:number){
  const c=context!,g=c.createGain(),src=c.createBufferSource()
  src.buffer=guitar(n);g.gain.value=volume
  src.detune.value=Math.sin(pulse*.82)*2
  src.connect(g).connect(bus!);src.start(time)
}
function tone(n:number,t:number,l:number,vol:number,type:OscillatorType,slide=0){
  const c=context!,o=c.createOscillator(),g=c.createGain()
  o.type=type;o.frequency.setValueAtTime(hz(n),t)
  if(slide)o.frequency.exponentialRampToValueAtTime(hz(n+slide),t+l*.75)
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.007)
  g.gain.exponentialRampToValueAtTime(.0001,t+l)
  o.connect(g).connect(bus??c.destination);o.start(t);o.stop(t+l+.01)
}
function brush(t:number,accent:boolean){
  const c=context!,len=accent?.17:.055
  const b=c.createBuffer(1,Math.floor(c.sampleRate*len),c.sampleRate),d=b.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=(Math.random()-.5)*(accent?.32:.13)*(1-i/d.length)**3
  const s=c.createBufferSource(),f=c.createBiquadFilter()
  f.type=accent?'bandpass':'highpass';f.frequency.value=accent?1750:6400
  s.buffer=b;s.connect(f).connect(bus!);s.start(t)
}
// 巷口微風 — alternating thumb, open strings and a second voice above them.
const chords=[
  [38,45,54,57,64],[33,45,52,59,61],[35,42,50,57,62],[31,43,50,59,62],
  [40,47,52,55,62],[33,45,52,57,62],[42,49,52,57,61],[31,43,50,57,59]
]
const changes=[0,1,2,3,4,5,0,0, 0,6,3,2,4,1,3,5, 2,6,7,0,4,3,5,1, 3,0,6,2,4,5,0,0]
const phrases=[
  [66,0,69,71,0,69,64,0],[64,0,0,61,62,0,64,0],[66,0,62,0,59,0,0,62],[64,62,0,59,0,0,0,0],
  [67,0,66,64,0,62,0,59],[61,0,64,0,69,0,71,69],[66,0,0,0,64,0,62,0],[0,0,0,0,0,0,0,0],
  [71,0,0,69,66,64,62,0],[61,0,64,66,0,69,0,0],[67,0,71,0,74,0,71,0],[69,0,0,66,64,0,0,0],
  [64,0,67,0,71,69,0,67],[66,0,62,0,0,59,62,0],[64,0,0,66,69,0,0,0],[0,0,64,0,61,0,0,0]
]
function fingerstyle(bar:number,i:number,t:number){
  const chord=chords[changes[bar]]
  const note=phrases[bar<16?bar%8:8+bar%8][i]
  const hand=[0,2,3,1,2,3,4,2]
  if(i!==6||!note)pick(chord[hand[i]],t,i===0?.83:i===3?.51:.34)
  if(note&&!(bar>=8&&bar<12))pick(note,t+.024,.76)
  if(i===0&&bar%8===6)pick(chord[3],t+.058,.45)
}
// 過街鼓 — syncopated minor pentatonic calls over a two-bar bass pattern.
function procession(bar:number,i:number,t:number){
  const root=[38,38,36,33,38,41,36,31][bar%8]
  const rest=bar===15||bar===31
  if(rest&&i>10)return
  if(i===0||i===8||i===11||i===6&&bar%2)tone(50,t,.33,.62,'sine',-24)
  if(i===4||i===12){brush(t,true);tone(54,t,.18,.25,'triangle',-8)}
  if(i%4===2||bar%4===3&&i>11)brush(t,false)
  if([0,3,6,8,10,14].includes(i))tone(root+(i===6?12:i===14?7:0),t,.33,.34,'triangle')
  const tune=[[0,0,69,72,74,0,69,0,65,0,67,0,69,0,0,0],
    [67,0,0,65,0,62,0,0,0,0,62,65,67,0,69,0],
    [74,0,0,77,76,0,72,0,69,0,0,67,0,65,0,0],
    [62,0,65,0,67,69,0,0,0,0,65,0,62,0,0,0]]
  const n=tune[(bar+(bar>=16?2:0))%4][i]
  if(n&&bar%16<12){
    tone(n,t,.42,.17,'triangle');tone(n+12,t,.19,.044,'sine')
    tone(n,t+.35,.32,.042,'triangle')
  }
  if(bar>=8&&i%4===1)tone(root+[24,31,36,31][Math.floor(i/4)],t,.28,.074,'sine')
  if(bar%8===7&&i===13)tone(88,t,.9,.075,'sine')
}
function schedule(){
  const c=context!
  if(next<c.currentTime)next=c.currentTime+.02
  while(next<c.currentTime+.18){
    if(playing==='street'){
      fingerstyle(Math.floor(pulse/8)%32,pulse%8,next)
      next+=(pulse%2?.965:1.035)*30/78
    }else{
      procession(Math.floor(pulse/16)%32,pulse%16,next)
      next+=15/128
    }
    pulse++
  }
}
function getContext(){
  const AC=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
  if(!AC)return
  if(!context||context.state==='closed')context=new AC()
  if(context.state!=='running')void context.resume().catch(()=>{})
  return context
}
// Shared music output for the synthesizer and browsers with fixed media volume.
export function musicOutput(){
  const c=getContext()
  if(c&&music?.context!==c){
    music=c.createGain()
    music.connect(c.destination)
  }
  return music
}
export function synth(track?:Track){
  const c=track?getContext():context
  if(!c)return
  if(playing===track)return
  clearInterval(timer)
  if(bus){
    const past=bus;bus=undefined
    past.gain.cancelScheduledValues(c.currentTime)
    past.gain.setTargetAtTime(0,c.currentTime,.055)
    window.setTimeout(()=>past.disconnect(),460)
  }
  if(playing)positions[playing]=pulse
  playing=track
  if(!track)return
  bus=c.createGain();bus.connect(musicOutput()!)
  bus.gain.setValueAtTime(0,c.currentTime)
  bus.gain.linearRampToValueAtTime(track==='street'?.41:.28,c.currentTime+.35)
  next=c.currentTime+.055;pulse=positions[track]
  schedule();timer=window.setInterval(schedule,85)
}
export function chime(step:number){
  const c=getContext()
  if(c)tone([74,76,78,81,83][step],c.currentTime+.015,1,.24,'sine')
}
