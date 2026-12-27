const {chromium}=require('playwright-core'),path=require('node:path'),{spawn}=require('node:child_process'),assert=require('node:assert/strict'),{once}=require('node:events'),WS=require('ws')
;(async()=>{
 const server=spawn(process.execPath,[path.resolve('../outputs/晴海湾-房间.cjs'),'--local-test'],{windowsHide:true,stdio:['ignore','pipe','inherit']})
 let browser,clients=[]
 const timer=setTimeout(()=>{server.kill();process.exit(1)},150000)
 try{
 const data=await once(server.stdout,'data'),{invite,admin}=JSON.parse(data[0].toString())
 const origin=new URL(invite).origin
 assert.equal(new URL(invite).hostname,'127.0.0.1')
 assert.equal((await fetch(origin+'/')).status,404)
 browser=await chromium.launch({executablePath:require('./browser.cjs'),args:['--enable-unsafe-swiftshader','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'],headless:true})
 const errs=[]
 async function page(url,n){
 const p=await browser.newPage({viewport:{width:1152,height:648}});p.setDefaultTimeout(14000)
 p.on('pageerror',e=>{errs.push(e.message);console.log('error',n,e.message.slice(0,140))})
 await p.addInitScript(()=>{
 const native=window.WebSocket
 window.WebSocket=class extends native{constructor(...args){super(...args);this.addEventListener('message',e=>{
 const data=JSON.parse(e.data)
 if(data.type==='view'){window.s=data.snap;window.waiting=data.count}
 })}}
 window.words=[]
 const old=CanvasRenderingContext2D.prototype.fillText
 CanvasRenderingContext2D.prototype.fillText=function(t,...rest){
 if(this.canvas.id==='hud'&&/1V1|双人狗斗|HP  |加力中|无限航炮/.test(t))window.words.push(String(t))
 return old.call(this,t,...rest)
 }
 })
 await p.goto(url);await p.waitForFunction(()=>document.getElementById('play').innerText==='准备起飞')
 return p
 }
 const a=await page(admin,0),b=await page(invite,1)
 assert.equal(await a.locator('#inviteUrl').inputValue(),invite)
 assert.ok(await b.locator('#cannonRule').isDisabled())
 const click=(p,id)=>p.locator('#'+id).click()
 await click(a,'cannonRule');await b.waitForFunction(()=>document.getElementById('cannonRule').getAttribute('aria-pressed')==='true')
 await click(b,'next');await click(b,'play');await a.waitForTimeout(310)
 await a.screenshot({path:'room-lobby.jpg',quality:94})
 await click(a,'play')
 for(const p of [a,b])await p.waitForFunction(()=>window.s?.time>.05)
 console.log('Two clients started')
 await a.keyboard.down('Shift');await a.keyboard.down('r');await a.keyboard.down('j');await a.keyboard.down('k')
 await b.keyboard.down('r')
 await b.waitForFunction(()=>window.s.units[0].speed>240&&window.s.shots.some(q=>q.source===0))
 await a.waitForFunction(()=>words.some(t=>/^加力中  [1-9][0-9]%/.test(t)))
 for(const [i,p] of [a,b].entries()){
 const check=await p.evaluate(()=>[s.self.id,s.units.map(u=>u.life),s.units.map(u=>u.maxLife),s.units.length,s.unlimited,words.slice(-6)])
 console.log('seat',check)
 assert.equal(check[0],i);assert.deepEqual(check[2],[150,114]);assert.equal(check[3],2);assert.equal(check[4],true)
 await p.screenshot({path:'room-'+i+'.jpg',quality:94})
 }
 await a.keyboard.up('Shift')
 await a.keyboard.press('Escape');await b.waitForFunction(()=>document.getElementById('resume').disabled)
 await b.waitForTimeout(180)
 let frozen=await b.evaluate(()=>s.tick);await b.waitForTimeout(350);assert.equal(await b.evaluate(()=>s.tick),frozen)
 await click(a,'resume');await b.waitForFunction(n=>s.tick>n+3,frozen)
 console.log('Pause and resume OK')
 // Finish the match in both browsers and check the rematch lobby.
 await a.keyboard.up('j');await a.keyboard.up('k');await a.keyboard.up('r');await b.keyboard.up('r')
 await a.keyboard.down('ArrowDown')
 for(const p of [a,b])await p.waitForFunction(()=>document.querySelector('#title').innerText.startsWith('狗斗')&&document.querySelector('#info').innerText.includes('胜方耐久'),null,{timeout:35000})
 await a.keyboard.up('ArrowDown')
 const titles=await Promise.all([a,b].map(p=>p.locator('#title').innerText()))
 console.log('Results in both browsers',titles)
 assert.deepEqual(titles.sort(),['狗斗胜利','狗斗落败'].sort())
 await click(b,'resume')
 await a.waitForFunction(()=>document.getElementById('menu').hidden===false)
 await click(a,'play');await click(b,'play')
 await a.waitForFunction(()=>document.getElementById('countdown').hidden===false)
 await b.close();await a.waitForFunction(()=>document.getElementById('desc').textContent.includes('离线'))
 await a.close();assert.deepEqual(errs,[])
 console.log('Menu, disconnect and no page errors OK')
 await browser.close();browser=null
 await new Promise(resolve=>setTimeout(resolve,180))
 let done
 const finished=new Promise(resolve=>{done=resolve})
 for(let i=0;i<2;i++){
 const socket=new WS(invite.replace('http:','ws:'),{origin});clients.push(socket)
 await once(socket,'open')
 socket.on('message',raw=>{
 const m=JSON.parse(raw)
 if(m.type==='seat')socket.send(JSON.stringify({type:'ready',plane:i,ready:true}))
 if(m.type==='start'){socket.id=m.gameId;socket.seq=0}
 if(m.type==='view'&&m.snap.winner!==null){
 socket.winner=m.snap.winner;socket.scores=m.snap.units.map(x=>x.score)
 if(clients.length===2&&clients.every(c=>c.winner!=null))done()
 }
 })
 socket.send(JSON.stringify({type:'hello',host:i?'':new URL(admin).hash.slice(1)}))
 }
 const drive=setInterval(()=>{
 clients.forEach((s,i)=>{
 if(s.id&&s.readyState===1)s.send(JSON.stringify({type:'input',gameId:s.id,frame:{v:1,seq:++s.seq,keys:i?{follow:s.seq%155<105,fire:true,missile:true}:{}}}))
 })
 },33)
 await finished;clearInterval(drive)
 assert.deepEqual(clients[0].scores,clients[1].scores)
 assert.equal(clients[0].winner,1);assert.equal(clients[0].scores[1],1);assert.equal(clients[1].winner,1)
 console.log('Both clients confirmed final score',clients[0].scores)
 }finally{clearTimeout(timer);for(const s of clients)s.terminate();if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e.message.slice(0,260));process.exit(1)})
