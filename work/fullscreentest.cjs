const {chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:require('./browser.cjs'),args:['--enable-unsafe-swiftshader','--mute-audio'],headless:true})
 try{
 const errors=[],p=await browser.newPage({viewport:{width:1366,height:768},offline:true})
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>errors.push(e.message))
 const key=k=>p.keyboard.press(k),l=s=>p.locator(s),click=s=>l(s).click(),ready=()=>l('#msg').waitFor({state:'hidden'})
 const openSystem=async()=>{await click('#settings');await l('[data-tab]').nth(2).click()}
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('dusk.controls.v1')))
 const restore=async v=>{await p.evaluate(x=>localStorage.setItem('dusk.controls.v1',JSON.stringify(x)),v);await p.reload();await ready()}
 const fullscreen=k=>l('[data-bind=KeyF]').innerText().then(v=>assert.equal(v,k))
 await p.goto(pathToFileURL(path.resolve('../outputs/晴海湾.html')).href);await ready()
 await click('#guide');assert.match(await l('#info .row').last().innerText(),/全屏.*O$/s);await click('#resume')
 for(const [preset,mode] of [['0','solo'],['1','team']]){
 await click('#settings');await l('#layout').selectOption(preset);await l('[data-tab]').nth(2).click();await fullscreen('O');await click('#saveSetup')
 assert.ok(!Object.values((await saved()).map).flat().includes('KeyF'))
 await click('[data-mode='+mode+']');await click('#play');await l('#edgeKeys').waitFor()
 await p.keyboard.down('d');await key('f');await key('f');await p.keyboard.up('d')
 await p.waitForTimeout(300)
 assert.ok(!await l('#modal').isVisible());assert.equal(await p.evaluate(()=>!!document.fullscreenElement),false)
 await key('Escape');await l('#pauseSettings').waitFor();await click('#back')
 await key('o');await p.waitForFunction(()=>!!document.fullscreenElement)
 await key('f');assert.ok(await p.evaluate(()=>!!document.fullscreenElement))
 await key('o');await p.waitForFunction(()=>!document.fullscreenElement)
 console.log(mode,'F idle in flight, Esc pause, O toggles fullscreen OK')
 }
 const old=await saved();delete old.layoutVersion;old.map.KeyF=['KeyF'];old.volume=17
 await restore(old);await openSystem();await fullscreen('O');await click('#saveSetup')
 assert.deepEqual((await saved()).map,{...old.map,KeyF:['KeyO']});assert.equal((await saved()).volume,17)
 old.map.KeyR=['KeyO'];await restore(old);await openSystem();await fullscreen('Home');await click('#saveSetup')
 assert.deepEqual((await saved()).map,{...old.map,KeyF:['Home']})
 old.map.KeyF=['KeyY'];await restore(old);await openSystem();await fullscreen('Y')
 await click('[data-bind=KeyF]');await key('f');await click('#saveSetup');await p.reload();await ready();await openSystem();await fullscreen('F')
 assert.deepEqual(errors,[])
 console.log('Legacy, custom, O conflict, deliberate later F rebind OK')
 }finally{await browser.close()}
})()
