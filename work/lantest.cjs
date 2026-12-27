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
 addEventListener('blur',e=>e.stopImmediatePropagation(),true)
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
 const keyboard=(p,type,code)=>p.evaluate(([event,physical])=>{
 const key=physical==='ShiftLeft'?'Shift':physical.startsWith('Arrow')?physical.slice(5):physical.startsWith('Key')?physical.slice(3).toLowerCase():physical
 dispatchEvent(new KeyboardEvent(event,{code:physical,key,bubbles:true,cancelable:true}))
 },[type,code])
 await click(a,'cannonRule');await b.waitForFunction(()=>document.getElementById('cannonRule').getAttribute('aria-pressed')==='true')
 await click(b,'next');await click(b,'play');await a.waitForTimeout(310)
 await a.screenshot({path:'room-lobby.jpg',quality:94})
 await click(a,'play')
 for(const p of [a,b])await p.waitForFunction(()=>window.s?.time>.05)
 console.log('Two clients started')
 await keyboard(a,'keydown','ShiftLeft');await keyboard(a,'keydown','KeyR');await keyboard(a,'keydown','KeyJ');await keyboard(a,'keydown','KeyK')
 await keyboard(b,'keydown','KeyR')
 await b.waitForFunction(()=>window.s.units[0].speed>240&&window.s.shots.some(q=>q.source===0))
 await a.waitForFunction(()=>words.some(t=>/^加力中  [1-9][0-9]%/.test(t)))
 for(const [i,p] of [a,b].entries()){
 const check=await p.evaluate(()=>[s.self.id,s.units.map(u=>u.life),s.units.map(u=>u.maxLife),s.units.length,s.unlimited,words.slice(-6)])
 console.log('seat',check)
 assert.equal(check[0],i);assert.deepEqual(check[2],[150,114]);assert.equal(check[3],2);assert.equal(check[4],true)
 await p.screenshot({path:'room-'+i+'.jpg',quality:94})
 }
 await keyboard(a,'keyup','ShiftLeft')
 await keyboard(a,'keydown','Escape');await keyboard(a,'keyup','Escape');await b.waitForFunction(()=>document.getElementById('resume').disabled)
 await b.waitForTimeout(180)
 let frozen=await b.evaluate(()=>s.tick);await b.waitForTimeout(350);assert.equal(await b.evaluate(()=>s.tick),frozen)
 await click(a,'resume');await b.waitForFunction(n=>s.tick>n+3,frozen)
 console.log('Pause and resume OK')
 await keyboard(a,'keyup','KeyJ');await keyboard(a,'keyup','KeyK');await keyboard(a,'keyup','KeyR');await keyboard(b,'keyup','KeyR')
 await b.close();await a.waitForFunction(()=>document.getElementById('desc').textContent.includes('离线'))
 await a.context().setOffline(true)
 await a.waitForFunction(()=>!navigator.onLine&&document.getElementById('duelLAN').disabled&&document.getElementById('duelLAN').title.includes('仅支持单机'))
 await a.context().setOffline(false)
 await a.waitForFunction(()=>navigator.onLine&&!document.getElementById('duelLAN').disabled)
 console.log('Offline state disables LAN and restores it when online')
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
 await Promise.all(clients.map(s=>new Promise(resolve=>{s.once('close',resolve);s.terminate()})))
 clients=[]
 const message=(socket,predicate,timeout=12000)=>new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{socket.off('message',on);reject(new Error('Timed out waiting for room message'))},timeout)
  const on=raw=>{const msg=JSON.parse(raw);if(predicate(msg)){clearTimeout(timer);socket.off('message',on);resolve(msg)}}
  socket.on('message',on)
 })
 const modern=[]
 async function joinV2(host=false){
  const ws=new WS(invite.replace('http:','ws:'),{origin});clients.push(ws)
  await once(ws,'open')
  const seat=message(ws,m=>m.type==='seat')
  ws.send(JSON.stringify({type:'hello',protocol:2,host:host?new URL(admin).hash.slice(1):''}))
  const assigned=await seat
  modern.push({ws,seat:assigned.seat})
  return assigned.seat
 }
 for(let i=0;i<8;i++)assert.equal(await joinV2(i===0),i)
 console.log('All eight seats assigned')
 async function roomUpdates(predicate){
  const waits=modern.map(({ws})=>message(ws,m=>m.type==='room'&&predicate(m)))
  return Promise.all(waits)
 }
 const soloRooms=roomUpdates(m=>m.mode==='solo');modern[0].ws.send(JSON.stringify({type:'settings',mode:'solo'}));await soloRooms
 const partial=message(modern[0].ws,m=>m.type==='room'&&m.ready[0])
 modern[0].ws.send(JSON.stringify({type:'ready',plane:0,ready:true}));await partial
 const teamRooms=roomUpdates(m=>m.mode==='team'&&!m.ready.some(Boolean))
 modern[0].ws.send(JSON.stringify({type:'settings',mode:'team'}))
 const teamState=await teamRooms;assert.ok(teamState.every(m=>m.ready.every(v=>!v)))
 console.log('Mode selection and readiness reset OK')
 const selectedTeams=modern.map(({ws},i)=>message(ws,m=>m.type==='room'&&m.mode==='team'&&m.teams[i]===i%2))
 for(let i=0;i<8;i++)modern[i].ws.send(JSON.stringify({type:'team',team:i%2}))
 await Promise.all(selectedTeams)
 const routeRooms=roomUpdates(m=>m.mode==='team'&&m.route===1)
 modern[0].ws.send(JSON.stringify({type:'settings',route:1}));await routeRooms
 const teamStarts=modern.map(({ws})=>message(ws,m=>m.type==='start'&&m.mode==='team'))
 modern.forEach(({ws},i)=>ws.send(JSON.stringify({type:'ready',plane:i%3,ready:true})))
 const starts=await Promise.all(teamStarts)
 assert.ok(starts.every(m=>m.playerCount===8&&m.capacity===8&&m.teams.length===8))
 const teamViews=modern.map(({ws})=>message(ws,m=>m.type==='view'&&m.snap.mode==='team'))
 console.log('All eight players prepared')
 const views=await Promise.all(teamViews)
 assert.ok(views.every(m=>m.snap.units.length===8&&m.snap.units.filter(u=>u.team===0).length===4))
 console.log('Eight-player team lobby, team selection, settings reset and snapshots OK')
 const backToLobby=roomUpdates(m=>m.reason==='本局已结束，可以重新准备')
 modern[0].ws.send(JSON.stringify({type:'leave',gameId:starts[0].gameId}));await backToLobby
 for(let i=7;i>=2;i--){modern[i].ws.terminate();await once(modern[i].ws,'close')}
 const twoRooms=modern.slice(0,2)
 const soloSettings=twoRooms.map(({ws})=>message(ws,m=>m.type==='room'&&m.mode==='solo'))
 twoRooms[0].ws.send(JSON.stringify({type:'settings',mode:'solo'}));await Promise.all(soloSettings)
 const soloStarts=twoRooms.map(({ws})=>message(ws,m=>m.type==='start'&&m.mode==='solo'))
 twoRooms.forEach(({ws},i)=>ws.send(JSON.stringify({type:'ready',plane:i,ready:true})))
 const twoStarts=await Promise.all(soloStarts)
 const aiViews=twoRooms.map(({ws})=>message(ws,m=>m.type==='view'&&m.snap.mode==='solo'))
 const aiSnapshots=await Promise.all(aiViews)
 assert.ok(aiSnapshots.every(m=>m.snap.units.length===8&&m.snap.units.filter(u=>u.plane===null).length===6))
 console.log('Two-player free-for-all fills six seats with AI')
 const soloLobby=twoRooms.map(({ws})=>message(ws,m=>m.type==='room'&&m.reason==='本局已结束，可以重新准备'))
 twoRooms[0].ws.send(JSON.stringify({type:'leave',gameId:twoStarts[0].gameId}));await Promise.all(soloLobby)
 const raceLobby=twoRooms.map(({ws})=>message(ws,m=>m.type==='room'&&m.mode==='race'&&m.route===1))
 twoRooms[0].ws.send(JSON.stringify({type:'settings',mode:'race'}));await Promise.all(raceLobby)
 const raceStartWait=twoRooms.map(({ws})=>message(ws,m=>m.type==='start'&&m.mode==='race'))
 twoRooms.forEach(({ws},i)=>ws.send(JSON.stringify({type:'ready',plane:i,ready:true})))
 const raceStartMsgs=await Promise.all(raceStartWait)
 const initialRaceViews=twoRooms.map(({ws})=>message(ws,m=>m.type==='view'&&m.racers?.length===2))
 const firstRace=await Promise.all(initialRaceViews)
 assert.ok(firstRace.every(m=>m.snap.units.length===1&&m.race.gates===19&&m.racers.every(r=>Number.isFinite(r.elapsed))))
 const flightViews=twoRooms.map(({ws})=>message(ws,m=>m.type==='view'&&m.race?.count===0))
 await Promise.all(flightViews)
 const raceId=raceStartMsgs[0].gameId,seq=[0,0]
 const raceDrive=setInterval(()=>twoRooms.forEach(({ws},i)=>ws.send(JSON.stringify({
  type:'input',gameId:raceId,frame:{v:1,seq:++seq[i],keys:{follow:true}}
 }))),33)
 const live=twoRooms.map(({ws})=>message(ws,m=>m.type==='view'&&m.race?.elapsed>0))
 const liveViews=await Promise.all(live);clearInterval(raceDrive)
 assert.ok(liveViews.every(m=>m.racers.length===2&&m.racers.every(r=>r.gates===19)))
 console.log('Two-player race synchronizes route progress and elapsed results')
 }finally{clearTimeout(timer);for(const s of clients)s.terminate();if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e.message.slice(0,260));process.exit(1)})
