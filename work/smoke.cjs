const {chromium}=require('playwright-core'),path=require('path'),{pathToFileURL}=require('url')
;(async()=>{
 const browser=await chromium.launch({executablePath:require('./browser.cjs'),headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--autoplay-policy=no-user-gesture-required']})
 try{
 const p=await browser.newPage({viewport:{width:1366,height:768}});p.on('console',m=>console.log(m.text().slice(0,350)));p.on('pageerror',e=>console.log('ERROR',e))
 p.setDefaultTimeout(7000)
 await p.goto(pathToFileURL(path.resolve('../outputs/晴海湾.html')).href);await p.waitForTimeout(1250)
 async function shot(n){await p.screenshot({path:n+'.jpg',quality:94,timeout:12000})}
 await shot('title')
 await p.keyboard.press('Enter');await p.waitForTimeout(550);await shot('fight')
 await p.mouse.move(743,343);await p.mouse.down();await p.waitForTimeout(1240);await p.mouse.up()
 await shot('turn')
 await p.keyboard.press('Escape');await p.locator('#back').click()
 await p.locator('[data-mode=free]').click();await p.locator('#play').click();await p.keyboard.press('KeyP');await p.waitForTimeout(510);await shot('free')
 }finally{await browser.close()}
})()
