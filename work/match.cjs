const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
;(async()=>{
const errs=[],requests=[]
const browser=await chromium.launch({executablePath:require('./browser.cjs'),args:['--enable-unsafe-swiftshader','--mute-audio'],headless:true})
try{
 const ctx=await browser.newContext({offline:true,viewport:{width:960,height:540}})
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
 p.setDefaultTimeout(16000)
 await p.goto(pathToFileURL(path.resolve('../outputs/晴海湾.html')).href)
 await p.locator('#msg').waitFor({state:'hidden'})
 let shot=name=>p.screenshot({path:name+'.jpg',quality:95})
 for(let i=1;i<5;i++){await p.locator('#skies').click();await p.waitForTimeout(430);await shot('sky'+i)}
 if(!process.argv.includes('--standard')){await p.locator('#level').click();await p.locator('#level').click()}
 if(process.argv.includes('--team'))await p.locator('[data-mode=team]').click()
 await p.locator('#play').click()
 console.log('Lock',await p.evaluate(()=>!!document.pointerLockElement))
 await p.keyboard.down('r');await p.keyboard.down('j');await p.keyboard.down('k')
 for(let i=0;i<80;i++){
 await p.waitForTimeout(4200)
 if(await p.locator('#modal').isVisible())break
 if(i%5===0){await shot('match'+i);console.log('time',i*4.2,errs)}
 if(process.argv.includes('--standard')&&i%2===0){await p.keyboard.up('r');await p.waitForTimeout(2300);await p.keyboard.down('r')}
 if(i%3===0)await p.keyboard.press('Space')
 if(i%8===7)await p.keyboard.press('q')
 }
 for(let a of ['r','j','k'])await p.keyboard.up(a)
 await p.locator('#modal').waitFor({state:'visible'})
 await shot('score')
 console.log('final',await p.locator('#modal').innerText())
 assert.equal(await p.locator('#resume').innerText(),'再飞一局')
 assert.equal(await p.locator('.row').count(),8)
 await p.locator('#resume').click();await p.waitForTimeout(640);await shot('restart')
 assert.equal(await p.locator('#modal').isVisible(),false)
 await p.keyboard.press('Escape');await p.locator('#back').click()
 assert.equal(await p.locator('#menu').isVisible(),true)
 assert.deepEqual(errs,[]);assert.deepEqual(requests,[])
 console.log('Offline match, end, replay, pause, menu OK. No HTTP requests, no page errors.')
}finally{console.log(errs);await browser.close()}
})()
