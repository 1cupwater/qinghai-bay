const path=require('node:path'),{spawn}=require('node:child_process'),assert=require('node:assert/strict'),{once}=require('node:events'),WS=require('ws')

async function connect(url,origin,hostToken=''){
 const ws=new WS(url,{origin})
 await once(ws,'open')
 const queue=[]
 let waiter=null
 ws.on('message',raw=>{
  const msg=JSON.parse(raw.toString())
  if(waiter){const fn=waiter;waiter=null;fn(msg)}
  else queue.push(msg)
 })
 ws.next=(pred,timeout=5000)=>new Promise((resolve,reject)=>{
  const t=setTimeout(()=>reject(new Error('Timed out waiting for message')),timeout)
  const check=msg=>{
   if(!pred||pred(msg)){clearTimeout(t);resolve(msg);return true}
   return false
  }
  while(queue.length){if(check(queue.shift()))return}
  const wait=()=>{waiter=m=>{if(!check(m))wait()}}
  wait()
 })
 ws.send(JSON.stringify({type:'hello',host:hostToken}))
 const seatMsg=await ws.next(m=>m.type==='seat')
 ws.seat=seatMsg.seat
 ws.isHost=seatMsg.host
 return ws
}

;(async()=>{
 const server=spawn(process.execPath,[path.resolve('../outputs/晴海湾-房间.cjs'),'--local-test'],{windowsHide:true,stdio:['ignore','pipe','inherit']})
 const sockets=[]
 const timer=setTimeout(()=>{server.kill();process.exit(1)},30000)
 try{
  const data=await once(server.stdout,'data')
  const {invite,admin}=JSON.parse(data[0].toString())
  const origin=new URL(invite).origin
  const wsUrl=invite.replace('http:','ws:')
  const hostToken=new URL(admin).hash.slice(1)

  // 1. Connect host + P2, switch to solo (free-for-all), connect P3 (3 humans + 5 AI)
  const host=await connect(wsUrl,origin,hostToken);sockets.push(host)
  const p2=await connect(wsUrl,origin);sockets.push(p2)
  assert.equal(host.seat,0);assert.equal(host.isHost,true)
  assert.equal(p2.seat,1);assert.equal(p2.isHost,false)

  host.send(JSON.stringify({type:'mode',mode:'solo'}))
  const soloRoom=await p2.next(m=>m.type==='room'&&m.mode==='solo')
  assert.equal(soloRoom.capacity,8)

  const p3=await connect(wsUrl,origin);sockets.push(p3)
  assert.equal(p3.seat,2)
  await host.next(m=>m.type==='room'&&m.present.filter(Boolean).length===3)

  host.send(JSON.stringify({type:'ready',plane:0,ready:true}))
  p2.send(JSON.stringify({type:'ready',plane:1,ready:true}))
  p3.send(JSON.stringify({type:'ready',plane:2,ready:true}))
  const [s1,s2,s3]=await Promise.all([
   host.next(m=>m.type==='start'),
   p2.next(m=>m.type==='start'),
   p3.next(m=>m.type==='start')
  ])
  assert.equal(s1.mode,'solo');assert.equal(s1.capacity,8)
  assert.equal(s1.simSeat,0);assert.equal(s2.simSeat,1);assert.equal(s3.simSeat,2)
  const v3=await p3.next(m=>m.type==='view')
  assert.equal(v3.snap.units.length,8)
  assert.equal(v3.snap.self.id,2)
  assert.equal(v3.snap.units.filter(u=>u.plane!==null).length,3)
  assert.equal(v3.snap.units.filter(u=>u.plane===null).length,5)
  console.log('Multiplayer solo (3 humans + 5 AI) OK')

  // Return to lobby and disconnect p3
  host.send(JSON.stringify({type:'leave'}))
  await host.next(m=>m.type==='room')
  p3.close()
  await host.next(m=>m.type==='room'&&m.present.filter(Boolean).length===2)

  // 2. Switch to team (4v4) and test side switching so both humans share Blue team (team 0)
  host.send(JSON.stringify({type:'mode',mode:'team'}))
  await p2.next(m=>m.type==='room'&&m.mode==='team')
  p2.send(JSON.stringify({type:'side'}))
  const p2NewSeat=await p2.next(m=>m.type==='seat')
  assert.equal(p2NewSeat.seat%2,0,'P2 should move to an even (blue) slot')
  await host.next(m=>m.type==='room'&&m.present[p2NewSeat.seat])

  host.send(JSON.stringify({type:'ready',plane:0,ready:true}))
  p2.send(JSON.stringify({type:'ready',plane:2,ready:true}))
  const [ts1,ts2]=await Promise.all([
   host.next(m=>m.type==='start'),
   p2.next(m=>m.type==='start')
  ])
  assert.equal(ts1.mode,'team')
  const [tv1,tv2]=await Promise.all([
   host.next(m=>m.type==='view'),
   p2.next(m=>m.type==='view')
  ])
  assert.equal(tv1.snap.units.length,8)
  assert.equal(tv1.snap.units[ts1.simSeat].team,0)
  assert.equal(tv2.snap.units[ts2.simSeat].team,0)
  console.log('Multiplayer team (both humans on Blue team + 6 AI) OK')

  // 3. Return to lobby, switch back to duel (p2 at slot 2 is trimmed), reconnect p2 at slot 1, verify 3rd player rejected with 4003
  host.send(JSON.stringify({type:'leave'}))
  await host.next(m=>m.type==='room')
  host.send(JSON.stringify({type:'mode',mode:'duel'}))
  await host.next(m=>m.type==='room'&&m.mode==='duel')
  const p2b=await connect(wsUrl,origin);sockets.push(p2b)
  assert.equal(p2b.seat,1)
  const extra=new WS(wsUrl,{origin});sockets.push(extra)
  await once(extra,'open')
  extra.send(JSON.stringify({type:'hello',host:''}))
  const [code]=await once(extra,'close')
  assert.equal(code,4003)
  console.log('Duel capacity limit (4003 for 3rd player) OK')
 }finally{
  clearTimeout(timer)
  for(const s of sockets)try{s.terminate()}catch{}
  server.kill()
 }
})().catch(e=>{console.error(e);process.exit(1)})
