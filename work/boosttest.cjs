const {buildSync}=require('esbuild'),assert=require('node:assert/strict'),{chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url')
const code=buildSync({entryPoints:['session.js'],bundle:true,platform:'node',write:false,loader:{'.png':'empty'}}).outputFiles[0].text
const lib={};new Function('module',code)(lib)
const {FlightSession}=lib.exports
for(const mode of ['solo','team'])for(const [plane,hp] of [150,114,207].entries()){
 const room=new FlightSession({mode,planes:[plane],unlimited:true})
 const b=room.battle,u=b.me
 assert.equal(u.life,hp);assert.ok(b.units.slice(1).every(v=>v.maxLife===150))
 assert.equal(room.snapshot(0).unlimited,true)
 b.damage(u,hp/3,b.units[1]);b.setUnlimited(false)
 assert.equal(u.life,Math.round(2*hp/4.5));b.setUnlimited(true);assert.ok(Math.abs(u.life-hp*2/3)<=1)
 b.damage(u,u.life,b.units[1]);b.setUnlimited(false);assert.equal(u.life,0);b.setUnlimited(true)
 b.spawn(u);assert.equal(u.life,hp)
}
for(const mode of ['free','race'])assert.equal(new FlightSession({mode,unlimited:true}).battle.unlimited,false)
for(const unlimited of [false,true]){
 const r=new FlightSession({mode:'solo',capacity:2,planes:[0,2],unlimited})
 let cooling=false
 for(let i=0;i<600;i++){
 r.submit(0,{v:1,seq:i,keys:{fire:true}});r.step()
 if(r.battle.me.cool>0)cooling=true
 }
 console.log(unlimited?'Unlimited':'Standard','6s shots',r.battle.local.shotCount,'cooldown',cooling)
 assert.equal(cooling,!unlimited)
 if(unlimited)assert.ok(r.battle.local.shotCount>=74)
}
const standard=new FlightSession({mode:'free'}).battle
for(let i=0;i<450;i++)standard.step(.01,{shift:true})
assert.equal(standard.me.boostBlock,'empty')
const race=new FlightSession({mode:'race'}).battle
race.race.count=0;race.step(.01,{shift:true,follow:true});assert.equal(race.me.boostBlock,'guide')
;(async()=>{
 const browser=await chromium.launch({executablePath:require('./browser.cjs'),args:['--enable-unsafe-swiftshader','--mute-audio'],headless:true})
 try{
 const p=await browser.newPage({viewport:{width:1366,height:768},offline:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
 let cb,time
 window.requestAnimationFrame=fn=>{cb=fn;return 1}
 window.step=()=>{if(time==null)time=performance.now();window.words=[];time+=1000/30;cb(time)}
 const fill=CanvasRenderingContext2D.prototype.fillText
 CanvasRenderingContext2D.prototype.fillText=function(t,...args){if(this.canvas.id==='hud'){window.words.push(String(t));if(this.font.includes('52px'))window.speed=Number(t)}return fill.call(this,t,...args)}
 })
 const url=pathToFileURL(path.resolve('../outputs/晴海湾.html')).href
 const step=(n=1)=>p.evaluate(n=>{for(let i=0;i<n;i++)window.step();return {speed:window.speed,words:window.words.join(' ')}},n)
 const click=s=>p.evaluate(s=>document.querySelector(s).click(),s),key=k=>p.keyboard.press(k),shot=name=>p.screenshot({path:name+'.jpg',quality:96})
 await p.goto(url);await step()
 await click('#cannonRule');await p.reload();await step()
 assert.equal(await p.locator('#cannonRule').getAttribute('aria-pressed'),'true')
 await shot('turbo-menu')
 await click('#play');let info=await step()
 assert.match(info.words,/HP  150/);assert.match(info.words,/无限航炮/)
 await p.keyboard.down('j');await step(60);info=await step(8)
 assert.doesNotMatch(info.words,/航炮冷却/);await shot('turbo-fire');await p.keyboard.up('j')
 await key('Escape');await click('#pauseSettings');await shot('turbo-options')
 await click('#unlimited');await click('#saveSetup');await click('#resume')
 info=await step();assert.doesNotMatch(info.words,/无限航炮/)
 await key('Escape');await click('#back');await click('[data-mode=free]');await click('#play')
 const slow=await step(12)
 await key('ShiftLeft');const fast=await step(12)
 assert.ok(fast.speed>slow.speed+235);assert.match(fast.words,/加力中/)
 await step(32);await p.keyboard.down('ArrowDown');await p.keyboard.down('ShiftRight')
 assert.match((await step(5)).words,/松开 ↓ 再加力/)
 await p.keyboard.up('ArrowDown');info=await step(18);assert.match(info.words,/加力中/);await shot('turbo-key')
 await p.keyboard.up('ShiftRight')
 assert.deepEqual(errors,[])
 console.log('Tap, both Shift keys, brake, assist, energy, HP, pause and persistence OK',slow.speed,fast.speed)
 }finally{await browser.close()}
})()
