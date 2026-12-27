const {chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const lib={}
new Function('module',require('esbuild').buildSync({entryPoints:['session.js'],bundle:true,platform:'node',write:false}).outputFiles[0].text)(lib)
const {FlightSession,inputFrame}=lib.exports
for(const planes of [[0],[0,2]])for(const reason of ['sea','bridge','land','hit'])for(const loser of [0,1]){
 const room=new FlightSession({mode:'duel',planes}),b=room.battle
 assert.equal(b.units.length,2);assert.equal(!!b.units[1].pilot,planes.length===2)
 const u=b.units[loser],v=b.units[1-loser]
 b.damage(u,u.life,reason==='hit'?v:null,reason)
 assert.equal(b.winner,v.id);assert.equal(v.score,reason==='hit'?1:0)
 const end=room.snapshot(0);room.advance(.25);assert.deepEqual(room.snapshot(0),end)
}
for(let level=0;level<3;level++){
 const r=new FlightSession({mode:'duel',level,unlimited:level===1,planes:[level]})
 for(let i=0;i<2500&&r.battle.winner==null;i++){
 r.submit(0,inputFrame(i,{follow:true,fire:true,missile:true}));r.advance(.05)
 }
 const snap=r.snapshot(0)
 console.log('AI',level,snap.winner,snap.time,snap.units.map(u=>u.life))
 assert.notEqual(snap.winner,null);assert.equal(snap.units.filter(u=>u.life<=0).length,1)
}
;(async()=>{
 const b=await chromium.launch({executablePath:require('./browser.cjs'),args:['--mute-audio','--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1440,height:810},offline:true}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const click=id=>p.locator('#'+id).click(),key=k=>p.keyboard.press(k),shot=name=>p.screenshot({path:name+'.jpg',quality:94})
 await p.goto(pathToFileURL(path.resolve('../outputs/晴海湾.html')).href)
 await p.locator('#msg').waitFor({state:'hidden'});await p.waitForTimeout(500);await shot('home14')
 await click('duel');await shot('choice14');await click('duelLAN');await p.locator('#lanHelp').waitFor()
 await click('lanBack');await click('duelAI');assert.match(await p.locator('#desc').innerText(),/单挑/)
 await click('level');await click('level');await click('play');await p.locator('#edgeKeys').waitFor()
 for(const k of ['r','j','k'])await p.keyboard.down(k)
 await p.waitForTimeout(1100);await shot('ai14')
 await p.locator('#resume').waitFor({timeout:60000})
 for(const k of ['r','j','k'])await p.keyboard.up(k)
 await shot('end14');assert.match(await p.locator('#title').innerText(),/狗斗/)
 console.log(await p.locator('#info').innerText())
 await click('resume');await p.locator('#edgeKeys').waitFor();await key('Escape');await click('back')
 await p.locator('[data-mode=solo]').click();await click('play');await p.locator('#edgeKeys').waitFor()
 await p.keyboard.down('Shift');await p.waitForTimeout(490);await shot('sky14');await p.keyboard.up('Shift')
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
