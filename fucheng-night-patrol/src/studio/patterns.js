const pi=Math.PI,tau=2*pi,{sin,cos,abs,min,max,sqrt,exp,pow}=Math
const sat=x=>min(1,max(0,x)), smooth=t=>sat(t)**2*(3-2*sat(t)),amp=(t,a,b)=>smooth((t-a)/(b-a)),curve=t=>1-(1-sat(t))**3
const fps=30,opening=18
const wrapBird=(v,span)=>v-span*Math.floor(v/span)
// Coordinates relative to the body in a side view. Only the path travels
// diagonally on the court. The bird's feet always meet a level floor.
export function heronPose(x,y,side,step,load,rush,tilt,n){
 const bob=cos(2*step)*(1-rush),slow=(1-rush)*(1-load)
 const headX=15.7+slow*(.8+1.27*sin(2*step)) - 2.4*load + 12.45*rush
 const headY=-23.3+13.1*load+23.25*rush+slow*(1.34*bob-.6)+rush*(.78*tilt+.25*bob)
 const beakPitch=(.037+slow*.032*sin(2*step)-.055*load)*(1-rush)+rush*tilt
 const bodyY=y+5.4*load+2.82*rush+.71*bob
 const tipX=headX+20.6*cos(beakPitch),tipY=headY+20.6*sin(beakPitch)
 const tip={x:x+side*tipX,y:bodyY+tipY}
 return {x,y:bodyY,ground:y+27,side,step,load,rush,headX,headY,beakPitch,tip,n}
}
export function heronJoints(p){
 const r=p.rush,reach=8.5+7.8*r,liftHeight=7.8-.5*r
 return [0,1].map(i=>{
   const s=i*2-1,phase=wrapBird(p.step+i*pi,pi*2)/pi
   // The planted foot counters one half-stride of travel. The other
   // folds at the hock, then reaches forward before bearing weight.
   const air=phase>1?phase-1:0
   const lift=Math.pow(sin(pi*air),1.65)*(1-p.load)
   const travel=phase<=1?1-2*phase:2*amp(air,.08,.96)-1
   const hip={x:-1+s*1.1+5.8*r,y:6-1.1*r}
   const toe={x:s*1.5+5.8*r+(1-p.load)*travel*reach+p.load*s*6.1,y:p.ground-p.y-liftHeight*lift}
   const dx=toe.x-hip.x,dy=toe.y-hip.y,d=Math.hypot(dx,dy)
   const fold=Math.sqrt(Math.max(1,(11.8+.38*r)**2-d*d*.25))
   const heel={x:hip.x+.5*dx-fold*dy/d,y:hip.y+.5*dy+fold*dx/d}
   return {hip,heel,toe,lift,pitch:lift*(.97-1.14*air)}
 })
}

// Separate timing, altitude and span for the evolved birds. The pale third
// bird takes the wide outer route and makes the deepest dive.
const trioTracks=[
 {offset:104,span:180,rise:127,lift:22,dive:61,tempo:.037,flap:.71},
 {offset:32,span:161,rise:135,lift:20,dive:82,tempo:.057,flap:.62},
 {offset:68,span:206,rise:126,lift:27,dive:78,tempo:.040,flap:.79}
]
function trioPose(n,j,x,y){
 const {offset,span,rise,lift,dive,tempo,flap}=trioTracks[j]
 const step=(n+offset)%108
 function track(t){
   // A slow, continuous drift keeps successive passes distinct. Multiplying
   // by sin(phase) anchors each crossing and keeps the shots on the dive.
   const phase=Math.PI*(t+offset-27)/54,drift=t*tempo+j*2.8
   const a=phase+Math.sin(phase)*(.16*Math.sin(drift)+.045*Math.cos(phase*2+j))
   const wave=Math.sin(2*a),dip=Math.max(0,wave)**2
   const width=span+18*Math.sin(drift+.8)
   const height=rise+6*Math.cos(drift)
   return {x:x+width*Math.sin(a),y:y-height+lift*wave+(dive+10*Math.sin(drift))*dip,dip}
 }
 // Set the heading from a short chord across the turn, even while scrubbing.
 const p=track(n),before=track(n-3.4),after=track(n+3.4)
 const dx=after.x-before.x,dy=after.y-before.y,side=dx<0?-1:1
 const pitch=side*Math.atan2(dy,Math.abs(dx))
 const k=.94+.14*p.dip,squash=.93+.10*Math.sin(flap*n+j*2)
 const u=25*side*k,v=5*k*squash
 return {...p,pitch,side,k,squash,step,j,
   tip:{x:p.x+u*Math.cos(pitch)-v*Math.sin(pitch),y:p.y+u*Math.sin(pitch)+v*Math.cos(pitch)}}
}

// One 108-frame lemniscate. Each downward half-stroke folds into a dive.
// The inner bird dives first, leaving room for the outer bird to follow.
function wingPose(n,j,count,x,y){
 if(count===3)return trioPose(n,j,x,y)
 const step=(n+16*j)%108,span=j?140:190,depth=j?105:46
 const a=2*Math.PI*step/108-Math.PI/2, wave=Math.sin(2*a)
 const dip=Math.max(0,wave)**2
 const dx=span*Math.cos(a),dy=2*Math.cos(2*a)*(53+2*depth*Math.max(0,wave))
 const side=dx<0?-1:1,bank=Math.atan2(dy,Math.abs(dx))*.57
 const k=(.94+.15*dip+.045*wave),squash=.93+.11*Math.sin(.73*n+2*j)
 const px=x+span*Math.sin(a),py=y-80+53*wave+depth*dip
 // The painted beak sits 40% across and 8% below the centre.
 const across=Math.min(1,Math.abs(dx)/75),pitch=side*((bank+.11)*across-(1-across)*Math.PI/2),u=25*side*k,v=5*k*squash
 return {x:px,y:py,pitch,side,k,squash,dip,step,j,
   tip:{x:px+u*Math.cos(pitch)-v*Math.sin(pitch),y:py+u*Math.sin(pitch)+v*Math.cos(pitch)}}
}
// Only the descending beak strikes. Match the printed enemy's bob in opponent()
// and remember each target for the duration of this pass.
function dive(sim,n,birds){
 let launched=false
 const strikes=sim.diveHits??=[]
 for(const b of birds){
   const beat=b.step%54
   if(n<opening||beat<34||beat>41)continue
   if(beat===34){
     strikes[b.j]=new Set()
     launched=true
   }
   const hit=strikes[b.j]??=new Set()
   for(const m of sim.enemies){
     if(m.hp<=0||hit.has(m.id))continue
     const cy=m.y-7-2*Math.cos(5*n/fps+m.id)
     if(Math.hypot(m.x-b.tip.x,cy-b.tip.y)>m.r+sim.pad)continue
     hit.add(m.id)
     // The simulator applies the same damage and knockback for both forms.
     sim.testRay(m,b.tip)
   }
 }
 return {birds,rays:[],launched}
}
function fly(sim,n,x,y,beams){
 const birds=Array.from({length:sim.birdCount},(_,j)=>guidedPose(sim,n,j,x,y))
 if(!sim.deck.evolved.has(4))return dive(sim,n,birds)
 const rays=[]
 let launched=false
 for(const b of birds){
   const beat=b.step%54
   // Successive shots on the downward motion. No contact damage.
   // The three descent phases sit 18 frames apart. Skip the incomplete
   // dive at entry. Finish each pass before the next bird fires.
   if(n>=33&&(beat===29||beat===34||(sim.volley===3&&beat===39))){
     const cost=m=>{
       const dist=Math.hypot(m.x-b.tip.x,m.y-b.tip.y)
       return (m.x-b.tip.x)*b.side<24||dist<84?500+dist:dist+(m.y<b.tip.y?70:0)
     }
     const m=sim.enemies.filter(q=>q.hp>0).sort((a,b)=>cost(a)-cost(b))[0]
     if(m){
       beams.push({j:b.j,start:n,m,from:{...b.tip}})
       launched=true
     }
   }
 }
 for(const beam of beams){
   const {j,m,start}=beam,age=n-start,b=birds[j]
   if(age>8||beam.lost)continue
   if(age<=3){
     if(m.hp<=0){beam.lost=true;continue}
     beam.end={x:m.x,y:m.y-7}
     beam.from={...b.tip}
     if(age===3)sim.testRay(m,beam.from,((birds[j].step-3)%54)!==29)
   }
   const t=Math.min(1,(age+1)/4)
   const {from,end}=beam
   rays.push({age,j,id:m.id,from,to:{x:from.x+(end.x-from.x)*t,y:from.y+(end.y-from.y)*t}})
 }
 return {birds,rays,launched}
}


function emberTrail(q){
 const nextBurn=new WeakMap()
 let live=[],source=0
 return (n,f,enemies,deal)=>{
   live=live.filter(e=>n-e.born<q.emberLife)
   if(n>0&&n%q.emberGap===0){
     // Leave breathing room between the small prints when the trail folds back.
     for(let k=0;k<f.flames.length;k++){
       const {x,y,j}=f.flames[(source+k)%f.flames.length]
       if(live.some(e=>(x-e.x)**2+(y-e.y)**2<18**2))continue
       live.push({x,y,j,born:n})
       source=(j+1)%f.flames.length
       break
     }
   }
   f.embers=live
   for(const m of enemies){
     if(m.hp<=0||n<(nextBurn.get(m)??0))continue
     for(const e of live){
       const age=n-e.born
       if(age<3||age>=q.emberLife-4)continue
       if((e.x-m.x)**2+(e.y-m.y)**2>(q.emberSize+m.r)**2)continue
       // All footprints share one cooldown per target. They don't consume
       // the main fire's hit window, push, or apply movement penalties.
       nextBurn.set(m,n+q.emberLock)
       deal(m,q.emberDmg,e,'ember',0)
       break
     }
   }
 }
}

// Same targeting, turn rate, lifetime and first-contact rule as the tag study.
// Use the simulation clock so a fractional rate never drifts across seconds.
function charmVolley(q,evolved){
 let shots=[],clouds=[],phase=1,index=0
 return (n,x,y,f,enemies,contact)=>{
   function seek(p){
     const reserved=new Set(shots.filter(s=>s!==p).map(s=>s.target))
     const candidates=enemies.filter(m=>m.hp>0)
     const distance=m=>Math.hypot(p.x-m.x,p.y-m.y)
     candidates.sort((a,b)=>distance(a)-distance(b))
     return candidates.find(m=>!reserved.has(m.id))||candidates[0]
   }
   phase+=q.rate/fps
   if(phase>=1){
     phase--;index++
     const target=seek({x,y})
     if(target){
       const dir=Math.atan2(target.y-y,target.x-x)+(index%2?1:-1)*(evolved?.89:.66)
       shots.push({x,y,age:0,kind:0,r:12,life:1.2,key:index+1,target:target.id,dir})
       f.fired=true
     }
   }
   for(const p of shots){
     const m=enemies.find(m=>m.id===p.target&&m.hp>0)??seek(p)
     if(!m)continue
     p.target=m.id
     const turn=Math.atan2(m.y-p.y,m.x-p.x)-p.dir
     p.dir+=Math.atan2(sin(turn),cos(turn))*min(.72,.125+p.age*1.85)
   }
   shots=shots.filter(p=>{
     p.age+=1/fps
     p.x+=400/fps*cos(p.dir);p.y+=400/fps*sin(p.dir)
     f.shots.push({...p})
     const m=enemies.find(m=>m.hp>0&&Math.hypot(p.x-m.x,p.y-m.y)<=p.r+m.r)
     if(m)contact(m,p,p.key)
     if(!m&&p.age<p.life)return true
     clouds.push({x:p.x,y:p.y,key:p.key,dir:p.dir,start:n+1})
     return false
   })
   clouds=clouds.filter(c=>n-c.start<15)
   f.charmPuffs=clouds.filter(c=>n>=c.start).map(c=>({...c,age:n-c.start}))
 }
}

// A frame is 1/30 second. The film, sandbox and patrol test all call createWeapon.
const order=[1,5,2,6,3,7,4,8]
const arena={w:1080,h:610,x:0,y:0}
function preset(id,lv){
 const v=lv-1,ev=lv===7
 const row=(...xs)=>xs[v]
 switch(id){
 case 0: return {rate:row(4,4,4.5,5,5.5,6,10),dmg:row(8,10,12,14,16,18,20)}
 case 5: return {gap:row(12,11,9,8,7,6,6),life:row(15,19,22,27,32,36,39),core:ev?90:0,small:row(32,33,34,35,36,38,42),
   size:ev?116:0,dmg:row(10,11,12,13,14,15,16),lock:15}
 case 1: return {...(ev?{emberLife:45,emberGap:6,emberLock:12,emberDmg:3,emberSize:8}:{}),count:row(2,2,3,3,4,5,6),speed:row(1.9,2.1,2.2,2.6,3.35,3.4,3.45),
   reach:row(64,64,71,71,77,77,85),size:15,dmg:row(9,11,12,13,14,15,16),lock:row(10,10,10,10,9,9,9),push:row(0,0,0,6,18,18,18),chill:row(0,0,0,.14,.4,.4,.4)}
 case 4: return {count:ev?3:lv>=3?2:1,dmg:row(18,21,23,26,28,30,58),second:54,volley:ev?3:0,size:row(6,8,8,11,13,15,0),guide:true}
 case 19: return {count:ev?3:1,dmg:row(15,18,21,24,27,30,84),length:ev?72:row(15,16,17,18,19,20),
   ...(ev?{walk:60}:{gap:row(72,66,60,55,50,45)}),size:row(4,6,8,10,11,12,12),once:false,rest:12}
 }
}
// Base: adjacent small octagons meet at their vertices (chord = 2r).
// Evolved: each satellite meets a flat side of the new central octagon.
function slotAt(x,y,q,j){
 const slot=j<0?0:order[j%8],a=(slot-1)*pi/4
 const outer=slot?q.small:q.size
 const offset=!slot?0:q.size?(q.size+outer)*cos(pi/8):outer/sin(pi/8)
 return {x:x+offset*sin(a),y:y-offset*cos(a),slot,outer,kind:5}
}
function touches(p,m){
 const x=abs(m.x-p.x),y=abs(m.y-p.y),u=max(x,y),v=min(x,y)
 const a=p.outer*cos(pi/8),b=p.outer*sin(pi/8)
 if(u>a+m.r||u+v>(a+m.r)*Math.SQRT2)return false
 return v<=b||u-v<=a-b||(u-a)**2+(v-b)**2<=m.r*m.r
}
function cutTiming(q){
 const period=8*q.gap,life=min(q.life,period)
 return {period,life,rise:min(7,Math.floor(life*.4)),fall:min(10,Math.floor(life*.45))}
}
function windowPieces(q){
 const {rise,fall,period,life}=cutTiming(q)
 const cells=Array.from({length:9},(_,i)=>slotAt(0,0,q,i-1))
 // At a steady walking speed the shared centre trails by five simulation ticks.
 // Integrate here so replay, rendering and contact use the same world position.
 const follow=1/(1+fps/6)
 let cx,cy
 return (n,x,y,f,enemies,contact)=>{
   if(cx===undefined||n===0){cx=x;cy=y}
   else{
     cx+=(x-cx)*follow
     cy+=(y-cy)*follow
     if(Math.hypot(x-cx,y-cy)<.05){cx=x;cy=y}
   }
   f.anchor={x:cx,y:cy}
   f.fired=n%q.gap===0
   f.beat=Math.floor(n/q.gap)%8
   // At a shared edge let the stronger satellite resolve first.
   for(let k=1;k<cells.length+(q.size?1:0);k++){
     const i=k%cells.length
     const start=(i-1)*q.gap,shape=cells[i]
     if(i&&(!q.small||n<start))continue
     const age=i?(n-start)%period:n
     const opacity=i?amp(age+1,0,rise)*(1-amp(age,life-fall-1,life-1)):1
     if(opacity<=0)continue
     const p={...shape,x:cx+shape.x,y:cy+shape.y,opacity,age:age/fps,born:n-age}
     f.shots.push(p)
     // No double hit where two complete prints share an edge.
     if(opacity>=.5)for(const m of enemies)if(touches(p,m))contact(m,p,p.slot,false,i?q.dmg:Math.round(q.dmg*q.core/100))
   }
 }
}
// The magpie still has to touch a target. Bend the downstroke towards a
// nearby foe, then rejoin the original figure-eight after pulling up.
function guidedPose(sim,n,j,x,y){
 const count=sim.birdCount,b=wingPose(n,j,count,x,y)
 if(count===3||!sim.guide)return b
 const phase=b.step%54
 const memory=sim.lean??=[]
 if(phase===23){
   const ahead=wingPose(n+15,j,count,x,y).tip
   let mark,closest=Infinity
   for(const m of sim.enemies)if(m.hp>0){
     const d=Math.hypot(m.x-ahead.x,m.y-7-ahead.y)
     if(d<closest){closest=d;mark=m}
   }
   memory[j]={mark,dx:0,dy:0}
 }
 const track=memory[j]
 if(!track||phase<23)return b
 if(phase<=38&&track.mark?.hp>0){
   const ahead=wingPose(n+38-phase,j,count,x,y).tip
   const m=track.mark
   track.dx=max(-108,min(108,m.x-ahead.x))
   track.dy=max(-94,min(94,m.y-7-ahead.y))
 }
 const u=amp(phase,23,38)*(1-amp(phase,38,53))
 b.x+=track.dx*u;b.tip.x+=track.dx*u
 b.y+=track.dy*u;b.tip.y+=track.dy*u
 return b
}
export function createWeapon(id,lv,override={},space=arena){
 const q={...preset(id,lv),...override},ev=lv===7
 // Walking has its own clock. Length buffs extend a charge without eating the next walk.
 if(id===19&&ev)q.gap=q.length+7+q.walk+9
 if(id===5&&!ev){q.size=0;q.core=0}
 let beams=[],runners=[],angle=0
 const trail=id===1&&ev&&q.emberDmg>0?emberTrail(q):null
 const charmTick=id===0?charmVolley(q,ev):null
 const lock=new WeakMap(),windowTick=id===5?windowPieces(q):null
 const flock={volley:q.volley,pad:q.size,guide:q.guide,birdCount:q.count,deck:{evolved:new Set(ev?[4]:[])}}
 // World coordinates for hits, viewport coordinates for the walking sprites.
 function tick(n,x,y,enemies,deal){
   const f={n,x,y,t:n/fps,shots:[],pairs:[],birds:[],rays:[],flames:[],herons:[],fired:false}
   function contact(m,origin,key,slow=false,damage=q.dmg){
     if(m.hp<=0||(lock.get(m)??0)>n)return
     if(q.lock)lock.set(m,n+q.lock)
     const repel=q.push&&!m.elite&&!m.boss?q.push:0
     deal(m,damage,repel?{x,y}:origin,key,repel)
     if(slow&&m.hp>0)m.slow=max(m.slow||0,slow)
   }
   if(id===0){
     charmTick(n,x,y,f,enemies,contact)
   }else if(id===5){
     windowTick(n,x,y,f,enemies,contact)
   }else if(id===1){
     for(let j=0;j<q.count;j++){
       const a=angle+tau*j/q.count
       const p={x:x+q.reach*cos(a),y:y+q.reach*sin(a),a,j}
       f.flames.push(p)
       for(const m of enemies)if((m.x-p.x)**2+(m.y-p.y)**2<=(q.size+m.r)**2)contact(m,p,j,ev||(!m.elite&&!m.boss)?q.chill:0)
     }
     angle=(angle+q.speed/fps)%tau
     if(trail)trail(n,f,enemies,deal)
   }else if(id===4){
     flock.enemies=enemies
     flock.testRay=(m,p,echo)=>contact(m,p,echo?'echo':'beak',false,echo?q.second:q.dmg)
     beams=beams.filter(b=>n-b.start<=8&&!b.lost)
     const wing=fly(flock,n,x,y,beams)
     f.birds=wing.birds;f.rays=wing.rays;f.fired=wing.launched
   }else if(id===19){
     const {w:W,h:H}=space
     for(let j=0;j<q.count;j++){
       const b=runners[j]??={x:W*[.18,.8,.62][j],y:H*[.58,.35,.69][j],face:j===1?-1:1,
           tilt:0,step:2*j,hit:new Map(),speed:0,heading:0}
       const turn=(ev?q.walk+9:29)+15*j,elapsed=n-turn,age=elapsed<0?elapsed:elapsed%q.gap
       const dt=age>=q.gap-9?age-q.gap:age,active=dt>=0&&dt<q.length
       const walk=dt< -9||dt>q.length+6
       if(ev&&walk){
         // Hold a heading for a whole stroll. A bird that wrapped near the
         // edge walks back in under its own power instead of snapping inward.
         if(!n||dt===q.length+7){
           const goal=x-space.x
           b.face=b.x<95?1:b.x>W-95?-1:abs(goal-b.x)>68?Math.sign(goal-b.x):b.face
           const lane=y-space.y+[-42,0,42][j]
           const dy=lane-b.y
           b.vy=abs(dy)<22?0:max(-.84,min(.84,dy/q.walk))
         }
         if(b.x<20||b.x>W-20)b.face=b.x<W/2?1:-1
         const vx=1.14*b.face,vy=b.vy
         b.x+=vx;b.y+=vy
         b.step+=Math.hypot(vx,vy)*pi/17
       }else if(walk||dt===-9){
         // Steer during the approach. Lock direction before the crouch.
         const candidates=enemies.filter(m=>m.hp>0)
         let best=Infinity,tgt
         for(const m of candidates){
           const dx=m.x-space.x-b.x,dy=m.y-space.y-b.y-7
           const cost=abs(abs(dx)-175)*.18+Math.max(0,abs(dy)-abs(dx)*.25)*2.3+abs(dy)*.46+(dx*b.face<0?22:0)+Math.hypot(m.x-x,m.y-y)*.41
           if(cost<best){best=cost;tgt=m}
         }
         let dx=(tgt?.x??x)-space.x-b.x,dy=(tgt?.y??y)-space.y-b.y-7
         if(!ev&&b.x<60)dx=abs(dx)+9
         if(!ev&&b.x>W-60)dx=-abs(dx)-9
         if(abs(dx)>8&&(dt===-9||n%12===0))b.face=dx<0?-1:1
         if(walk){
           const vx=abs(dx)>50?1.2*b.face:0,vy=max(-1.45,min(1.45,dy/15))
           b.x=max(28,min(W-28,b.x+vx));b.y=max(31,min(H-31,b.y+vy))
           b.step+=Math.hypot(vx,vy)*pi/17
         }else{
           b.hit.clear()
           b.tilt=max(-pi/9,min(pi/9,Math.atan2(dy,abs(dx))))
           // Pick the densest visible line within the permitted beak angle.
           // On a wrapping run, a target near the other edge is also reachable.
           let bestLine=-Infinity;b.aim=0
           const front=b.face===1?W-21-b.x:b.x-21
           for(let deg=-20;deg<=20;deg+=2){
             const a=deg*pi/180
             if(!ev&&(b.y+sin(a)*min(front,20.5*q.length)<24||b.y+sin(a)*min(front,20.5*q.length)>H-30))continue
             let score=-.01*Math.abs(a-b.tilt)
             for(const m of candidates){
               const past=(m.x-space.x-b.x)*b.face-48
               const ahead=ev?wrapBird(past,W):past
               if(ahead<0||ahead>(ev?19.5:20.5)*q.length)continue
               const up=m.y-7-space.y-b.y-3
               const miss=up-(ahead+20)*Math.tan(a)
               const d=ev?abs(miss-H*Math.round(miss/H)):abs(miss)
               if(d<m.r+q.size)score+=(1-.42*d/(m.r+q.size))*(m.elite?2:1)
             }
             if(score>bestLine){bestLine=score;b.aim=a}
           }
           b.tilt=b.aim??0
           b.speed=ev?19.5:min(20.5,max(0,front/q.length))
           b.heading=Math.atan2(sin(b.tilt),b.face*cos(b.tilt))
         }
       }
       const rush=amp(dt,-3,-1)*(1-amp(dt,q.length-1,q.length+6))
       const load=amp(dt,-9,-3)*(1-amp(dt,-3,-1))
       if(active){
         if(!dt)f.fired=true
         b.x+=b.face*b.speed*cos(b.tilt);b.y+=b.speed*sin(b.tilt)
         if(!ev)b.y=max(24,min(H-30,b.y))
         b.step+=pi/(3.45+.09*j)
       }
       const p=heronPose(b.x,b.y,b.face,b.step,load,rush,b.tilt,n)
       const fade=1-amp(dt,q.length-1,q.length+6)
       Object.assign(p,{active,walk,fade,bird:j,angle:b.tilt,heading:b.heading,
        trail:min(ev?206:117,b.speed*max(0,dt+1))*fade})
       f.herons.push(p)
       if(active){
         const a=b.prev,vx=p.tip.x-a.x,vy=p.tip.y-a.y
         for(const m of enemies){
           if(m.hp<=0||n<(b.hit.get(m.id)??0))continue
           let dx=m.x-space.x-a.x,dy=m.y-7-2*cos(5*f.t+m.id)-space.y-a.y
           if(ev){
             dx-=W*Math.round((dx-vx/2)/W)
             dy-=H*Math.round((dy-vy/2)/H)
           }
           const t=sat((dx*vx+dy*vy)/max(.00001,vx*vx+vy*vy))
           if((dx-vx*t)**2+(dy-vy*t)**2>(m.r+q.size)**2)continue
           b.hit.set(m.id,q.once?Infinity:n+q.rest)
           contact(m,{x:m.x-vx,y:m.y-vy},j)
         }
       }
       b.prev=p.tip
       if(ev){
         b.x=wrapBird(b.x,W);b.y=wrapBird(b.y,H)
         b.prev={x:p.tip.x+b.x-p.x,y:p.tip.y+b.y-p.y}
       }
     }
   }
   return f
 }
 return {tick,q}
}

// One simulation clock per equipped weapon. Retain only the history needed
// by the ribbons and bell, with no live enemy objects stored in old frames.
export function advance(states,run,rate,deal){
 const {x,y}=run.pos,scale=1+.08*run.levels[9]
 let casting=false
 for(const id of run.deck.owned(0)){
   const evolved=run.deck.evolved.has(id),lv=evolved?7:run.levels[id]
   let s=states.get(id)
   const procedural=[0,1,4,5,19].includes(id)
   if(!s||s.lv!==lv||s.scale!==scale||id===19&&s.duration!==run.levels[7]){
     const tuning=preset(id,lv)
     if(id===19&&evolved)tuning.length+=6*run.levels[7]
     if(id===1)tuning.reach*=scale
     if(id===5){tuning.small*=scale;tuning.size*=scale}
     if(id===4||id===19)tuning.size*=scale
     const w=procedural?createWeapon(id,lv,tuning):null
     s={id,lv,evolved,scale,duration:run.levels[7],w,q:w?.q,base:tuning,n:-1,
       d:{x:arena.w/2,y:arena.h/2,w:arena.w,h:arena.h},frames:{},hits:[],casts:[],clouds:[]}
     states.set(id,s)
   }
   const n=++s.n
   delete s.frames[n-120]
   if(procedural){
     if(id===0)s.q.rate=s.base.rate/rate
     if(id===1)s.q.speed=s.base.speed/rate
     s.hits=s.hits.filter(h=>n-h.n<10)
     const f=s.w.tick(n,x,y,run.enemies,(m,dmg,p,key,push=0)=>{
       if(id===1)s.hits.push({n,key,born:p.born})
       deal(m,dmg,p,push,id)
     })
     f.foes={length:run.enemies.length}
     s.frames[n]=f
     if(id!==5&&f.fired)casting=true
   }else{
     const shots=run.shots.filter(p=>p.kind===id&&p.age>=0).map(({hit,...shot})=>shot)
     const f=s.frames[n]={n,t:n/fps,x,y,shots,pairs:id===2?run.tosses:[]}
     if(id===16){
       s.casts=s.casts.filter(first=>n-first<82)
       if(shots.some(p=>p.first&&p.age<=1/fps))s.casts.push(n)
     }
     if(id===15){
       for(const p of s.frames[n-1]?.shots||[]){
         if(!shots.some(a=>a.key===p.key))s.clouds.push({...p,start:n})
       }
       s.clouds=s.clouds.filter(p=>n-p.start<15)
       f.kitePuffs=s.clouds.map(p=>({...p,age:n-p.start}))
     }
   }
 }
 return casting
}
