const {chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:require('./browser.cjs'),args:['--enable-unsafe-swiftshader','--mute-audio'],headless:true})
 try{
 const errors=[],p=await browser.newPage({viewport:{width:1280,height:760},offline:true})
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
 const url=pathToFileURL(path.resolve('../outputs/晴海湾.html')).href
 const l=s=>p.locator(s),click=s=>l(s).click(),ready=()=>l('#msg').waitFor({state:'hidden'})
 for(const [tag,mode] of [['ambre','free'],['buckshot','solo']]){
 await p.goto('about:blank')
 await p.goto(url+'#'+tag);await ready()
 assert.equal(await l('#choices .on').getAttribute('data-mode'),mode)
 assert.match(await l('#music').innerText(),/关/)
 await click('#play');await p.waitForTimeout(310);assert.equal(await l('#score').evaluate(s=>s.paused),true)
 }
 await p.goto('about:blank');await p.goto(url);await ready()
 async function open(){await click('#settings');await p.locator('[data-tab]').nth(4).click()}
 async function save(){await click('#saveSetup');await l('#setup').waitFor({state:'hidden'})}
 async function select(id,name){
 await l('#'+id+'File').setInputFiles(name)
 await p.waitForFunction(({id,name})=>document.getElementById(id+'Name').title===name,{id,name})
 }
 await open()
 await l('#actionFile').setInputFiles({name:'broken.mp3',mimeType:'audio/mpeg',buffer:Buffer.from('broken')})
 await p.waitForFunction(()=>document.getElementById('hint').innerText.includes('无法播放'))
 await select('action','action.mp3');await select('calm','dusk.mp3')
 await click('#actionPlay');await p.waitForTimeout(200);assert.equal(await l('#actionPlay').textContent(),'停止')
 await click('#actionPlay');await click('#exchange');assert.equal(await l('#actionName').getAttribute('title'),'dusk.mp3')
 await click('#exchange')
 await l('#order').selectOption('both')
 await p.screenshot({path:'localmusic.jpg',quality:94})
 await save()
 await p.reload();await ready();await open()
 await p.waitForFunction(()=>document.querySelector('#actionName').title==='action.mp3')
 assert.equal(await l('#calmName').getAttribute('title'),'dusk.mp3')
 await click('#calmDrop');await click('#cancelSetup')
 await click('#play')
 await p.waitForFunction(()=>{const s=document.querySelector('#score');return !s.paused&&s.currentTime>0&&s.src.startsWith('blob:')&&!s.loop})
 const before=await l('#score').evaluate(s=>{s.currentTime=s.duration-.16;return s.src})
 await p.waitForFunction(prev=>{const s=document.querySelector('#score');return !s.paused&&s.currentTime>0&&s.src.startsWith('blob:')&&s.src!==prev},before)
 await p.keyboard.press('Escape');await click('#back');await open()
 await click('#actionDrop');await click('#calmDrop');await l('#order').selectOption('auto');await save()
 await p.reload();await ready();await click('#play');await p.waitForTimeout(400)
 assert.ok(await l('#score').evaluate(s=>s.src.startsWith('data:')&&!s.paused&&s.loop))
 assert.deepEqual(errors,[])
 console.log('Offline external modes, file validation, preview, swap, local reload, cancel, playlist transition and removal OK')
 }finally{await browser.close()}
})()
