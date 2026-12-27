const {chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:require('./browser.cjs'),args:['--enable-unsafe-swiftshader','--mute-audio'],headless:true})
 try{
 const errors=[],p=await browser.newPage({viewport:{width:1366,height:768},offline:true})
 p.setDefaultTimeout(18000)
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const url=pathToFileURL(path.resolve('../outputs/晴海湾.html')).href
 const l=s=>p.locator(s),click=s=>l(s).click(),ready=()=>l('#msg').waitFor({state:'hidden'})
 const key=k=>p.keyboard.press(k),shot=name=>p.screenshot({path:name+'.jpg',quality:95}),down=k=>p.keyboard.down(k),up=k=>p.keyboard.up(k)
 await p.addInitScript(()=>{
 const gl=WebGL2RenderingContext.prototype,mat=gl.uniformMatrix4fv,ctx=CanvasRenderingContext2D.prototype
 const s=ctx.stroke,f=ctx.fillText
 window.testFov=0;window.rounds=0;window.rockets=0;window.hits=0
 gl.uniformMatrix4fv=function(loc,tr,v,...rest){
 if(v[11]===-1&&v[15]===0&&v[5]>0)window.testFov=2*Math.atan(1/v[5])*180/Math.PI
 return mat.call(this,loc,tr,v,...rest)
 }
 ctx.stroke=function(...a){
 if(this.canvas.id==='hud'){
 if(this.strokeStyle==='#ff7625')window.rounds++
 if(this.strokeStyle==='#ff692c')window.rockets++
 }
 return s.apply(this,a)
 }
 ctx.fillText=function(txt,...args){if(this.canvas.id==='hud'&&String(txt).startsWith('−'))window.hits++;return f.call(this,txt,...args)}
 })
 await p.goto(url);await ready();await click('[data-mode=free]');await click('#play')
 const fov=()=>p.evaluate(()=>Math.round(window.testFov*10)/10)
 await p.waitForFunction(()=>window.testFov>57.9);const base=await fov()
 await shot('cruise');await down('w')
 await p.waitForFunction(()=>window.testFov>61);const throttle=await fov()
 await shot('fast');await down('Shift');await p.waitForFunction(()=>window.testFov>73)
 const peak=await fov();await shot('rush')
 await up('w');await p.waitForTimeout(680);await shot('jetstream');const boost=await fov()
 await up('Shift');await p.waitForFunction(()=>window.testFov<59)
 console.log('FOV idle, W, afterburner, steady, recovered',base,throttle,peak,boost,await fov())
 await key('Escape');await click('#pauseSettings');await l('[data-tab]').nth(3).click()
 await l('#zoom').focus();await key('Home');await click('#saveSetup');await click('#resume')
 await down('Shift');await p.waitForTimeout(760);assert.ok((await fov())<59);await up('Shift')
 await key('Escape');await click('#back');await click('#settings');await click('#defaults');await click('#saveSetup')
 await click('[data-mode=solo]');await click('#level');await click('#level');await click('#play')
 await down('r');await down('j');await down('k')
 await p.waitForFunction(()=>window.rounds>1);await shot('cannon')
 await p.waitForFunction(()=>window.rockets>0);await shot('missile')
 await p.waitForFunction(()=>window.hits>0);await shot('strike')
 await up('r');await up('k');await up('j')
 await key('c');await key('c');await p.waitForTimeout(1700);await down('j');await p.waitForTimeout(220);await shot('nosefire')
 await up('j')
 assert.deepEqual(errors,[]);console.log('Zoom slider, cannon, missile, hit, nose view passed')
 }finally{await browser.close()}
})()
