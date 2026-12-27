const path=require('node:path'),url=require('node:url'),{chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:require('./browser.cjs'),headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']})
 const errs=[]
 try{
 const p=await browser.newPage({viewport:{width:1100,height:660},offline:true})
 p.on('pageerror',e=>{console.error(e.message);errs.push(e.message)});p.on('console',m=>{if(m.type()==='error'){errs.push(m.text());console.log(m.text())}})
 await p.addInitScript(()=>{
  const draw=CanvasRenderingContext2D.prototype.fillText
  window.raceCue=''
  CanvasRenderingContext2D.prototype.fillText=function(label,...args){
   if(this.canvas.id==='hud'&&/领航中|回到上一门/.test(label))window.raceCue=label
   return draw.call(this,label,...args)
  }
 })
 const file=url.pathToFileURL(path.resolve('../outputs/晴海湾.html')).href
 let click=s=>p.locator(s).click(),press=s=>p.keyboard.press(s),shot=async n=>{await p.waitForTimeout(370);await p.screenshot({path:n+'.jpg',quality:95})}
 p.setDefaultTimeout(12000)
 for(let j of [1,0]){
 await p.goto(file);await p.locator('#msg').waitFor({state:'hidden'})
 await click('[data-mode=race]')
 if(j)await click('#route')
 await click(j?'#next':'#previous')
 await shot('choose'+j);console.log('start',j,await p.locator('#pilot').innerText())
 await click('#play');await p.keyboard.down('r')
 await p.waitForTimeout(3090);await shot('track'+j)
 await p.waitForTimeout(7000);await shot('track'+j+'b')
 assert.match(await p.evaluate(()=>window.raceCue),/领航中/)
 for(let t=0;t<42&&!await p.locator('#modal').isVisible();t++){await p.waitForTimeout(4100);if(t%5===1){await shot('race'+j+'_'+t);console.log(j,t)}}
 await p.keyboard.up('r')
 console.log('result',await p.locator('#modal').innerText())
 await shot('record'+j)
 assert.equal(await p.locator('#title').innerText(),'个人新纪录')
 const result=await p.locator('#info').innerText()
 assert.match(result,j?/19 \/ 19/:/14 \/ 14/)
 assert.match(result,/\+0 秒/)
 await p.reload();await click('[data-mode=race]');if(j)await click('#route')
 assert.match(await p.locator('#desc').innerText(),/最佳/)
 await click('#play');await p.keyboard.down('Shift');await p.waitForTimeout(3500);await shot('ghost'+j);await p.keyboard.up('Shift')
 assert.match(await p.evaluate(()=>window.raceCue),/回到上一门/)
 await press('g');await press('b');await press('Escape');await click('#back')
 }
 console.log('errors',errs);assert.deepEqual(errs,[])
 }finally{await browser.close()}
})()
