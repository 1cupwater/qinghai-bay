// Offline check of user-facing resolution controls and draw workload.
// Counts submitted geometry on the same menu view. This is not an FPS benchmark.
const {chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:require('./browser.cjs'),headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']})
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},offline:true})
  p.setDefaultTimeout(20000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
  await p.addInitScript(()=>{
   window.metrics={calls:0,triangles:0,frames:0}
   const proto=WebGL2RenderingContext.prototype
   for(const fn of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const method=proto[fn]
    proto[fn]=function(...a){
     const m=window.metrics
     if(a[0]===this.TRIANGLES){
      const size=fn.includes('Arrays')?a[2]:a[1],copies=fn.endsWith('Instanced')?a[a.length-1]:1
      m.triangles+=size*copies/3
     }
     m.calls++
     return method.apply(this,a)
    }
   }
   const clear=proto.clear
   proto.clear=function(...a){window.metrics.frames++;return clear.apply(this,a)}
  })
  await p.goto(pathToFileURL(path.resolve(process.argv[2]||'../outputs/晴海湾.html')).href)
  await p.waitForSelector('#msg',{state:'hidden'})
  const read=()=>p.evaluate(()=>({...window.metrics,w:document.querySelector('#screen').width,h:document.querySelector('#screen').height,hud:document.querySelector('#hud').width}))
  const start=await read()
  await p.waitForFunction(n=>window.metrics.frames>=n+12,start.frames)
  const end=await read(),frames=end.frames-start.frames
  console.log('Menu geometry',Math.round((end.triangles-start.triangles)/frames),'triangles/frame,',Math.round((end.calls-start.calls)/frames),'draws/frame')
  if(process.argv[2])return
  const step=async()=>{await p.locator('#quality').click();await p.waitForTimeout(300);return read()}
  const high=await step(),medium=await step(),low=await step()
  await step();assert.match(await p.locator('#quality').innerText(),/自动/)
  console.log('WebGL widths',high.w,medium.w,low.w)
  assert(high.w>medium.w&&medium.w>low.w&&low.hud===high.hud)
  assert.equal(high.w,1366)
  await p.locator('[data-mode=free]').click();await p.locator('#play').click()
  await p.waitForTimeout(520);await p.keyboard.press('v')
  await p.waitForTimeout(580)
  const a=await read();await p.waitForTimeout(500);assert.equal((await read()).frames,a.frames)
  await p.keyboard.press('t');await p.waitForTimeout(430);assert((await read()).frames>a.frames)
  await p.keyboard.press('Escape');await p.locator('#back').click()
  await p.setViewportSize({width:1024,height:576});await p.waitForTimeout(400)
  await p.screenshot({path:'compact.jpg',quality:94})
  assert.deepEqual(errors,[])
  console.log('Render scale, HUD, idle camera and sky refresh OK')
 }finally{await browser.close()}
})()
