import './choice.css'

export function choiceFace(head:string,rank:string,drawing:string,name:string,desc:string,hint:string){
  const tag='<small><span>'+head+'</span>'+(rank?'<span class="rank">'+rank+'</span>':'')+'</small>'
  return tag+'<span class="artwork" aria-hidden="true">'+drawing+'</span>'+
    '<b>'+name+'</b><p>'+desc+'</p><span class="pair">'+hint+'</span>'
}
