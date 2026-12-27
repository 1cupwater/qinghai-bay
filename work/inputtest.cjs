const {chromium,firefox}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
async function test(ff){
 const b=await (ff?firefox:chromium).launch(ff?{firefoxUserPrefs:{'webgl.force-enabled':true,'media.volume_scale':'0.0'}}:{executablePath:require('./browser.cjs'),args:['--mute-audio','--enable-unsafe-swiftshader']})
 const name=ff?'Firefox':'Chrome'
 try{
 const errors=[],p=await b.newPage({viewport:{width:1366,height:768},offline:true})
 p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
 const draw=CanvasRenderingContext2D.prototype.fillText,clear=CanvasRenderingContext2D.prototype.clearRect
 window.statusHUD={}
 CanvasRenderingContext2D.prototype.clearRect=function(...a){if(this.canvas.id==='hud')window.statusHUD={};return clear.apply(this,a)}
 CanvasRenderingContext2D.prototype.fillText=function(text,...a){
 if(this.canvas.id==='hud'){
 if(this.font.includes('52px'))window.statusHUD.speed=Number(text)
 if(String(text).includes('加力中'))window.statusHUD.boost=true
 if(String(text).endsWith(' FPS'))window.statusHUD.fps=String(text)
 }
 return draw.call(this,text,...a)}
 })
 const click=s=>p.locator(s).click(),down=k=>p.keyboard.down(k),up=k=>p.keyboard.up(k),key=k=>p.keyboard.press(k)
 const ready=()=>p.locator('#msg').waitFor({state:'hidden'})
 const light=(v=true,k='ShiftLeft')=>p.locator('[data-code='+k+'].held').waitFor({state:v?'visible':'hidden'})
 const stats=()=>p.evaluate(()=>window.statusHUD)
 const pointer=v=>p.evaluate(v=>window.dispatchEvent(new MouseEvent('mousemove',{shiftKey:v,clientX:683,clientY:384})),v)
 const modifier=v=>p.evaluate(v=>window.dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{key:'Shift',code:'Unidentified',location:2,shiftKey:v,bubbles:true,cancelable:true})),v)
 const boost=()=>p.waitForFunction(()=>window.statusHUD.boost&&window.statusHUD.speed>880)
 await p.goto(pathToFileURL(path.resolve('../outputs/晴海湾.html')).href);await ready()
 await click('#settings');await key('ShiftLeft');assert.match(await p.locator('#hint').innerText(),/已收到 Shift.*加力/)
 await click('#saveSetup')
 for(const [mode,side] of [['solo','ShiftLeft'],['team','ShiftRight']]){
 await click('[data-mode='+mode+']');await click('#play');await p.locator('#edgeKeys').waitFor()
 const before=await stats()
 await down('ArrowUp');await down(side);await light();await boost();await p.waitForFunction(()=>!!window.statusHUD.fps)
 console.log(name,mode,side,before.speed,'->',await stats())
 if(ff&&mode==='solo')await p.screenshot({path:'foxboost.jpg',quality:94})
 await up(side);await up('ArrowUp');await light(false);await p.waitForFunction(()=>!window.statusHUD.boost)
 await modifier(true);await light();await p.waitForFunction(()=>window.statusHUD.boost)
 await modifier(false);await light(false)
 await pointer(true);await light();await p.waitForFunction(()=>window.statusHUD.boost)
 await pointer(false);await light(false)
 await down('z');await light(true,'KeyZ');await p.waitForFunction(()=>window.statusHUD.boost);await up('z');await light(false,'KeyZ')
 await key('Escape');await click('#back')
 }
 await p.evaluate(()=>{const k='dusk.controls.v1',v=JSON.parse(localStorage.getItem(k));v.map.ShiftLeft=['ShiftLeft'];v.map.KeyR=['KeyZ'];delete v.showFPS;localStorage.setItem(k,JSON.stringify(v))})
 await p.reload();await ready();await click('#settings')
 assert.equal(await p.locator('[data-bind=KeyR]').innerText(),'Z')
 const slots=p.locator('[data-bind=ShiftLeft]')
 assert.deepEqual(await slots.allTextContents(),['Shift','U'])
 await slots.first().click();await key('y')
 await p.locator('[data-tab]').nth(3).click();await click('#showFPS');await click('#saveSetup')
 await p.reload();await ready();await click('#play');await p.locator('#edgeKeys').waitFor()
 await pointer(true);await light(false,'KeyY');await pointer(false);await down('y');await light(true,'KeyY');await boost()
 await p.waitForTimeout(1000);assert.equal((await stats()).fps,undefined)
 await up('y');assert.deepEqual(errors,[])
 console.log(name,'Shift by name, lost modifier on pointer, Z, custom remap, FPS toggle OK')
 }finally{await b.close()}
}
;(async()=>{if(process.argv.includes('--firefox'))await test(true);await test(false)})()
