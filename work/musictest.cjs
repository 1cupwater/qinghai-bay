const {chromium,firefox}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const fs=require('fs')
const personal=!!process.env.COMBAT_AUDIO
async function run(ff,embedded){
 const b=await (ff?firefox:chromium).launch(ff?{firefoxUserPrefs:{'webgl.force-enabled':true,'media.volume_scale':'0.0'}}:{executablePath:require('./browser.cjs'),args:['--mute-audio','--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1366,height:768},offline:true}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
 p.setDefaultTimeout(10000)
 const click=s=>p.locator('#'+s).click(),key=k=>p.keyboard.press(k),l=s=>p.locator('#'+s)
 const open=async()=>{await click('settings');await p.locator('[data-tab]').last().click()}
 const save=async()=>{await click('saveSetup');await l('setup').waitFor({state:'hidden'})}
 const ready=()=>l('msg').waitFor({state:'hidden'})
 const check=async d=>{await p.waitForFunction(d=>{const s=document.getElementById('score');return !s.paused&&s.currentTime>.05&&Math.abs(s.duration-d)<1},d)}
 const music=l('score')
 const combat=personal?135.72:57.14,calm=personal?240.62:60
 const url=pathToFileURL(path.resolve(embedded?process.env.LOCAL_HTML:'../outputs/晴海湾.html')).href
 console.log(ff?'Firefox':'Chrome',embedded?'local':'public')
 await p.goto(url);await ready();await click('duel');await click('closeDog')
 if(!embedded){
 await check(calm)
 assert.ok(await music.evaluate(s=>s.src.startsWith('data:')))
 await open()
 assert.equal(await l('actionName').inputValue(),'action')
 assert.equal(await l('calmName').inputValue(),'calm')
 assert.ok(await music.evaluate(e=>e.paused))
 const a={name:'Elliot Malik - Buckshot Roulette_001.mp3',mimeType:'audio/mpeg',buffer:fs.readFileSync(process.env.COMBAT_AUDIO||'action.mp3')}
 const c={name:'Else - Ambre_002.mp3',mimeType:'audio/mpeg',buffer:fs.readFileSync(process.env.CALM_AUDIO||'dusk.mp3')}
 await l('pairFiles').setInputFiles([c,a])
 await p.waitForFunction(()=>document.querySelector('#actionName').value==='local')
 assert.match(await l('actionName').getAttribute('title'),/Buckshot/)
 assert.match(await l('calmName').getAttribute('title'),/Ambre/)
 await l('sourceNote').waitFor()
 await l('pairFiles').setInputFiles([c,{name:'bad.mp3',mimeType:'audio/mpeg',buffer:Buffer.from('bad')}])
 await p.waitForFunction(()=>document.querySelector('#hint').innerText.includes('保留'))
 assert.match(await l('actionName').getAttribute('title'),/Buckshot/)
 await save()
 }
 await check(calm);console.log('lobby',await music.evaluate(s=>s.duration))
 await open();await p.screenshot({path:embedded?'embedded-ui.jpg':'public-ui.jpg',quality:92})
 await click('actionPlay');await p.waitForTimeout(310);assert.equal(await l('actionPlay').innerText(),'停止')
 assert.ok(await music.evaluate(s=>s.paused))
 await click('cancelSetup');await check(calm)
 await click('music');assert.ok(await music.evaluate(s=>s.paused));await click('music');await check(calm)
 for(const m of ['solo','team','race','duel','free']){
 if(m==='duel'){await click('duel');await click('duelAI')}else await p.locator('[data-mode='+m+']').click()
 await click('play');await check(m==='free'?calm:combat)
 await key('Escape');await click('back');await check(calm)
 }
 console.log('5 modes, preview, lobby, toggle OK')
 await open();await click('exchange');await save();await check(calm)
 await p.reload();await ready();await click('duel');await click('closeDog');await check(calm)
 await click('play');await check(calm);await key('Escape');await click('back');await check(calm)
 await open();await click('defaults');await save()
 assert.deepEqual(errors,[])
 console.log('Swapped + persisted + reset OK')
 }finally{await b.close()}
}
;(async()=>{for(const ff of (process.argv.includes('--firefox')?[false,true]:[false])){await run(ff,false);if(process.env.LOCAL_HTML)await run(ff,true)}})()
