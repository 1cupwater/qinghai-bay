const {chromium}=require('playwright-core'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:require('./browser.cjs'),headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']})
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
  p.setDefaultTimeout(15000)
  // Observe only the visible words drawn on the HUD. Never write to the simulation.
  await p.addInitScript(()=>{
    const draw=CanvasRenderingContext2D.prototype.fillText
    window.observed=[]
    CanvasRenderingContext2D.prototype.fillText=function(s,...rest){
     if(this.canvas.id==='hud'&&/坠入海面|重新出击|重生保护|立即拉升|^HP  /.test(s))window.observed.push(String(s))
     return draw.call(this,s,...rest)
    }
  })
  await p.goto(pathToFileURL(path.resolve('../outputs/晴海湾.html')).href)
  await p.waitForSelector('#msg',{state:'hidden'})
  const shot=n=>p.screenshot({path:n+'.jpg',quality:95})
  await p.locator('#play').click()
  await p.keyboard.down('ArrowDown')
  await p.waitForFunction(()=>window.observed.includes('坠入海面'))
  await p.keyboard.up('ArrowDown')
  await p.waitForTimeout(400);await shot('splash')
  await p.waitForTimeout(540);await shot('splash2')
  await p.waitForFunction(()=>window.observed.slice(window.observed.lastIndexOf('坠入海面')+1).includes('HP  100'))
  await shot('respawn')
  const text=await p.evaluate(()=>window.observed)
  assert(text.some(s=>s.includes('立即拉升')))
  assert(text.some(s=>s.includes('重新出击')))
  await p.keyboard.press('Escape');await p.locator('#retry').click()
  await p.waitForTimeout(380);await p.keyboard.press('Escape');await p.locator('#back').click()
  assert(await p.locator('#menu').isVisible());assert.deepEqual(errors,[])
  console.log('Dive, pull-up warning, water impact, countdown, HP restored, restart and menu OK')
 }finally{await browser.close()}
})()
