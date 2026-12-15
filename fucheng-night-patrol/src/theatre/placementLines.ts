// A shared side is drawn only once. Cells belonging to the same object have
// the same owner so only the outside of its footprint receives an edge.
export function placementLines(cols:number,rows:number,size:number,owner:(col:number,row:number)=>string,height=size){
  const lines:string[]=[]
  for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
    const x=c*size,y=r*height
    const here=owner(c,r)
    const bend=((c*23+r*37)%11-5)*.18
    if(c<cols&&here!==owner(c,r-1)){
      lines.push('M'+x+' '+y+'q'+size*.54+' '+bend+' '+size+' 0')
    }
    if(r<rows&&here!==owner(c-1,r)){
      lines.push('M'+x+' '+y+'q'+(-bend)+' '+height*.46+' 0 '+height)
    }
  }
  return lines.join('')
}
