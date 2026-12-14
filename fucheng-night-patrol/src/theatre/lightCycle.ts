const smooth=(v:number)=>v*v*(3-2*v)
const cycle=10*60
const fade=30
const dawn=fade+5*60

// The two twilight transitions are outside the five full minutes of night.
export function streetLight(seconds:number){
  const t=seconds%cycle
  if(t<fade)return {dark:smooth(t/fade),day:0}
  if(t<dawn)return {dark:1,day:0}
  if(t<dawn+fade){
    const u=(t-dawn)/fade
    return {dark:smooth(Math.max(0,1-2*u)),day:smooth(Math.max(0,2*u-1))}
  }
  return {dark:0,day:smooth(Math.min(1,(cycle-t)/fade))}
}
