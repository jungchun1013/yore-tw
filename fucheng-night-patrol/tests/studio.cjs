const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const url=process.env.STUDIO_URL || (process.argv[2]?pathToFileURL(process.argv[2]).href:'http://127.0.0.1:4525/studio.html')

function checkTakes(){
  const source=buildSync({entryPoints:['src/studio/film.ts'],bundle:true,write:false,format:'cjs',platform:'node'}).outputFiles[0].text
  const mod={exports:{}}
  new Function('module',source)(mod)
  const {Take,groups}=mod.exports
  assert.deepEqual(groups.map(list=>list.length),[9,16,9])
  for(const clip of groups.flat()){
    const weapon=clip.weapon!==undefined
    for(const night of (clip.map<3?[true,false]:[false])){
      for(const option of (weapon?[1,2,3,4,5,6,7]:[0,1])){
        const take=new Take(clip,!!option,option||1,night)
        for(let i=1;i<clip.length;i++)take.advance()
        const r=take.r
        assert.ok(!r.end&&!r.decision,clip.title+' interrupted')
        if(weapon)assert.ok(r.lastAttack,clip.title+' level '+option)
        else assert.equal(!!r.contactNotice,!option,clip.title+' dodge='+option+' night='+night)
      }
    }
  }
}
async function run(){
  checkTakes()
  const b=await chromium.launch({channel:process.env.STUDIO_BROWSER,args:['--disable-accelerated-2d-canvas']})
  try{
    const p=await b.newPage({viewport:{width:1300,height:930},offline:url.startsWith('file:')})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('requestfailed',r=>{if(r.failure().errorText!=='net::ERR_ABORTED')errors.push(r.url().slice(0,110))})
    await p.goto(url)
    await p.waitForSelector('#cuts button')
    const click=s=>p.locator(s).click()
    const time=()=>p.locator('#time').inputValue()
    await click('#cuts button:last-child')
    const n=Number(await time())
    await click('#action button:first-child')
    await click('#light button:last-child')
    assert.equal(Number(await time()),n)
    await p.keyboard.press('ArrowLeft')
    assert.equal(Number(await time()),n-1)
    await click('#forward')
    assert.equal(Number(await time()),n)
    await click('#film')
    await p.waitForFunction(()=>document.querySelector('video').readyState>=2||document.querySelector('video').error)
    const playback=await p.evaluate(()=>{
      const v=document.querySelector('video')
      return [v.error?.message,v.duration,v.videoWidth]
    })
    console.log('video',playback)
    assert.ok(Math.abs(playback[1]-52)<.05)
    await p.keyboard.press('Escape')
    await p.waitForSelector('#movie',{state:'hidden'})
    assert.equal(Number(await time()),n)
    for(let g=0;g<3;g++){
      await p.locator('#groups button').nth(g).click()
      const total=[9,16,9][g]
      if(g===2)await click('#menu button:last-child')
      const names=new Set()
      for(let i=0;i<total;i++){
        await click('#cuts button:nth-child(2)')
        names.add(await p.locator('h2').innerText())
        await click('#next')
      }
      assert.equal(names.size,total)
      console.log(g,names.size,'clips')
    }
    await click('#groups button:first-child')
    await p.locator('#time').evaluate(e=>{e.value=e.max;e.dispatchEvent(new Event('input'))})
    await click('#auto')
    await p.waitForFunction(()=>document.querySelector('h2').innerText==='九碑湧泉')
    await click('#auto')
    await click('#cuts button:first-child')
    for(const width of [320,390,760,780,881,1000,1300]){
      await p.setViewportSize({width,height:844})
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
    }
    assert.deepEqual(errors,[])
  }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
