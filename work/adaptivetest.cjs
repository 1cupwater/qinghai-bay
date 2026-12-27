const {chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:require('./browser.cjs'),args:['--mute-audio','--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
 let time,cb
 window.requestAnimationFrame=f=>{cb=f;return 1}
 window.framesAt=(count,ms)=>{
 if(!time)time=performance.now()
 for(let i=0;i<count;i++){time+=ms;cb(time)}
 return [document.getElementById('screen').width,document.getElementById('hud').width]}
 })
 const step=(count=1,ms=50)=>p.evaluate(([n,d])=>window.framesAt(n,d),[count,ms])
 const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
 await p.goto(pathToFileURL(path.resolve('../outputs/晴海湾.html')).href)
 await step();await click('play')
 const init=await step(),once=await step(19),slow=await step(19)
 assert.deepEqual(init,once);assert.ok(slow[0]<init[0]);assert.equal(init[1],slow[1])
 await p.keyboard.press('Escape');await click('back')
 await click('quality');await click('quality')
 await p.reload();await step()
 assert.match(await p.locator('#quality').textContent(),/均衡/)
 await click('play');const fixed=await step()
 assert.deepEqual(fixed,await step(40));assert.deepEqual(errors,[])
 console.log('Auto, sustained slow frames, fixed + reload, HUD',init,slow,fixed)
 }finally{await b.close()}
})()
