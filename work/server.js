import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {networkInterfaces} from 'node:os'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {WebSocketServer} from 'ws'
import {FlightSession} from './session.js'

const MODES=['duel','solo','team','race'],MAX=8
function address(){
 const ips=Object.entries(networkInterfaces()).flatMap(([name,nics])=>nics.map(n=>({...n,name})))
 const lan=ips.filter(n=>!n.internal&&n.family==='IPv4'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)&&!/vmware|vEthernet|virtual|vpn|tun|Tailscale/i.test(n.name))
 lan.sort((a,b)=>Number(/wi-fi|wlan|无线/i.test(b.name))-Number(/wi-fi|wlan|无线/i.test(a.name)))
 return lan[0]?.address
}
function startRoom(){
 const test=process.argv.includes('--local-test')
 const ip=test?'127.0.0.1':address()
 if(!ip)throw Error('找不到可用局域网地址，请连接 Wi-Fi 或电脑热点后重试。当前仅支持单机模式。')
 const game=readFileSync(join(__dirname,'晴海湾.html'))
 const room='/room/'+randomBytes(9).toString('hex')
 const host=randomBytes(18).toString('hex')
 let origin='',gameId=0,mode='duel',route=0,unlimited=false,session=null,races=[],players=[],paused=-1,begin=0,last=0,lastSend=0,events=[]
 const clients=Array(MAX).fill(null),protocols=Array(MAX).fill(2),planes=Array(MAX).fill(0),teams=Array(MAX).fill(null),ready=Array(MAX).fill(false)
 const send=(ws,msg)=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))}
 function all(msg){for(const ws of clients)send(ws,msg)}
 function present(){return clients.map(Boolean)}
 function connected(){return clients.map((ws,i)=>ws?i:-1).filter(i=>i>=0)}
 function lobby(reason=''){
 all({type:'room',protocol:2,mode,route,ready,planes,teams,present:present(),unlimited,reason})
 }
 function reset(reason){
 session=null;races=[];players=[];paused=-1;events=[];ready.fill(false);lobby(reason)
 }
 function teamSlots(ids){
  const sides=Array(MAX).fill(0),counts=[0,0]
  ids.forEach((slot,i)=>{
   const side=teams[slot]===0||teams[slot]===1?teams[slot]:counts[0]<=counts[1]?0:1
   sides[i]=side;counts[side]++
  })
  for(let i=ids.length;i<MAX;i++){
   const side=counts[0]<=counts[1]?0:1;sides[i]=side;counts[side]++
  }
  return sides
 }
 function start(){
  players=connected()
  if(players.length<2||players.some(i=>!ready[i]))return
  if(mode==='duel'&&players.length!==2)return
  events=[];gameId++;paused=-1
  const seed=randomBytes(4).readUInt32LE()
  if(mode==='race'){
   races=players.map(slot=>new FlightSession({mode:'race',planes:[planes[slot]],route,seed}))
   session=null
  }else{
   session=new FlightSession({mode,capacity:mode==='duel'?2:MAX,planes:players.map(i=>planes[i]),unlimited,level:1,seed},(kind,p,seat)=>{
    const target=session.battle.units.findIndex(u=>u.pos===p)
    events.push([kind,target,seat??null,p.toArray()])
   })
   if(mode==='team')teamSlots(players).forEach((side,i)=>{session.battle.units[i].side=side})
   races=[]
  }
  begin=performance.now()+3000;last=begin;lastSend=0
  for(let i=0;i<players.length;i++){
   const slot=players[i],orderedPlanes=players.map(s=>planes[s])
   const offset=mode==='race'?0:i
   const clientPlanes=mode==='race'?[planes[slot]]:orderedPlanes.map((_,j)=>orderedPlanes[(j+offset)%orderedPlanes.length])
   send(clients[slot],{type:'start',protocol:2,gameId,mode,player:i,playerCount:players.length,
    planes:clientPlanes,roster:mode==='race'?orderedPlanes:undefined,teams:mode==='team'?teamSlots(players):undefined,capacity:mode==='duel'?2:MAX,
    route,unlimited,seed})
  }
  broadcast()
 }
 function raceState(){
  const finished=races.length>0&&races.every(r=>!!r.battle.over)
  return races.map((r,i)=>{
   const race=r.battle.race,u=r.battle.me
   return {player:i,slot:players[i],name:r.battle.me.name,plane:r.battle.me.pilot.plane,
    pos:u.pos.toArray(),yaw:u.yaw,pitch:u.pitch,bank:u.bank,roll:u.roll,speed:u.speed,boost:u.boost,
    dead:u.dead,gate:race.current,gates:race.gates.length,elapsed:race.elapsed,penalty:race.penalty,
    perfect:race.perfect,finished:!!r.battle.over}
  }).map(p=>({...p,complete:finished}))
 }
 function broadcast(){
  if(mode==='race'){
   const shared=raceState(),complete=shared.length>0&&shared.every(p=>p.finished)
   players.forEach((slot,i)=>{
    const snap=races[i].snapshot(0),race=races[i].battle.race
    send(clients[slot],{type:'view',gameId,snap,race:{count:race.count,current:race.current,
     gates:race.gates.length,elapsed:race.elapsed,penalty:race.penalty,perfect:race.perfect,
     finished:!!races[i].battle.over,complete},racers:shared,count:Math.max(0,Math.ceil((begin-performance.now())/1000)),feed:[]})
   })
   return
  }
  const b=session.battle
  players.forEach((slot,i)=>{
   const ws=clients[slot]
   if(!ws||ws.bufferedAmount>131072&&!b.over)return
   const snap=session.snapshot(i),p=b.units[i].pilot
   for(const u of snap.units){
    const src=b.units[u.id]
    for(const k of ['loss','attacker','turnSpeed','climbSpeed','thrust','boostBlock'])u[k]=src[k]
   }
   const status={}
   for(const [k,v] of Object.entries(p))if(['number','boolean','string'].includes(typeof v)&&v!==Infinity)status[k]=v
   if(p.damageMark)status.damageMark={...p.damageMark,pos:p.damageMark.pos.toArray()}
   send(ws,{type:'view',protocol:2,gameId,player:i,snap,status,events,over:b.over,count:Math.max(0,Math.ceil((begin-performance.now())/1000)),feed:b.feed})
  })
  events=[]
 }
 function receive(i,msg){
  if(!msg||typeof msg!=='object')return
  if(msg.type==='leave'){reset('本局已结束，可以重新准备');return}
  if(!session&&!races.length){
   if(msg.type==='settings'&&i===0&&protocols[i]>=2&&MODES.includes(msg.mode)){
    if(msg.mode!=='duel'&&protocols.some((p,j)=>clients[j]&&p<2)){lobby('旧版客户端仅支持 1V1，请先断开后再切换多人模式');return}
    if(mode!==msg.mode){mode=msg.mode;ready.fill(false);lobby('房主切换了模式，请重新准备');return}
   }
   if(msg.type==='settings'&&i===0&&protocols[i]>=2&&Number.isInteger(msg.route)&&msg.route>=0&&msg.route<2){
    route=msg.route;ready.fill(false);lobby('房主更改了赛道，请重新准备');return
   }
   if(msg.type==='rule'&&i===0&&typeof msg.unlimited==='boolean'){
    unlimited=msg.unlimited;ready.fill(false);lobby('房主修改了规则，请重新准备')
   }
   if(msg.type==='team'&&mode==='team'&&Number.isInteger(msg.team)&&(msg.team===0||msg.team===1)){
    teams[i]=msg.team;ready.fill(false);lobby('队伍调整后请重新准备')
   }
   if(msg.type==='ready'&&Number.isInteger(msg.plane)&&msg.plane>=0&&msg.plane<=2){
    planes[i]=msg.plane;ready[i]=msg.ready===true
    const ids=connected(),minimum=mode==='duel'?2:2
    if(ids.length>=minimum&&ids.every(slot=>ready[slot])&&(mode!=='duel'||ids.length===2))start()
    else lobby()
   }
   return
  }
  if(msg.gameId!==gameId)return
  if(msg.type==='pause'&&mode!=='race'&&paused===-1){
   paused=i;session.clear(players.indexOf(i));all({type:'pause',seat:i});return
  }
  if(msg.type==='resume'&&mode!=='race'&&paused===i){
   paused=-1;begin=performance.now()+1400;last=begin
   all({type:'resume'});return
  }
  if(msg.type==='input'&&paused===-1&&performance.now()>=begin){
   const player=players.indexOf(i)
   if(player<0)return
   if(mode==='race')races[player].submit(0,msg.frame)
   else session.submit(player,msg.frame)
  }
 }
 const server=createServer((req,res)=>{
  if(req.method!=='GET'||req.url!==room||'http://'+req.headers.host!==origin){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'})
  res.end(game)
 })
 const wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false})
 server.on('upgrade',(req,socket,head)=>{
  if(!origin||req.headers.origin!==origin||req.url!==room||'http://'+req.headers.host!==origin){socket.destroy();return}
  wss.handleUpgrade(req,socket,head,ws=>{
   let i=-1,rate=0,stamp=performance.now(),alive=true,version=2
   const guard=setTimeout(()=>{if(i<0)ws.close(4001)},5000)
   const heartbeat=setInterval(()=>{if(!alive){ws.terminate();return}alive=false;ws.ping()},6000)
   ws.on('pong',()=>{alive=true})
   ws.on('error',()=>ws.terminate())
   ws.on('close',()=>{
    clearTimeout(guard);clearInterval(heartbeat)
    if(i>=0&&clients[i]===ws){clients[i]=null;reset('有玩家离线，本局已结束，可以重新加入')}
   })
   ws.on('message',raw=>{
    if(performance.now()-stamp>1000){rate=0;stamp=performance.now()}
    if(++rate>220){ws.close(4004);return}
    let msg;try{msg=JSON.parse(raw.toString())}catch{return}
    if(i<0){
     if(msg?.type!=='hello')return
     version=msg.protocol===2?2:1
     if(version===1){
      const slot=msg.host===host?0:1
      if(clients[slot]||mode!=='duel'){ws.close(4003,'full');return}
      i=slot
     }else{
      const slot=msg.host===host?0:clients.findIndex((c,j)=>j>0&&!c)
      if(slot<0||slot>=MAX||clients[slot]){ws.close(4003,'full');return}
      i=slot
     }
     if(version===1&&mode!=='duel'){ws.close(4005,'upgrade');return}
     protocols[i]=version;clients[i]=ws;send(ws,{type:'seat',protocol:2,seat:i});lobby();return
    }
    receive(i,msg)
   })
  })
 })
 setInterval(()=>{
  if(!players.length||paused!==-1)return
  const now=performance.now()
  if(now>=begin){
   if(mode==='race')for(const r of races)r.advance((now-last)/1000)
   else session?.advance((now-last)/1000)
   last=now
  }
  if(now-lastSend>=30||mode==='race'&&races.length&&races.every(r=>r.battle.over)||session?.battle.over){
   lastSend=now;broadcast()
  }
 },8)
 server.on('error',err=>{console.error('开房失败',err.message);process.exit(1)})
 server.listen(0,ip,()=>{
  origin='http://'+ip+':'+server.address().port
  const invite=origin+room,admin=invite+'#'+host
  if(test){console.log(JSON.stringify({invite,admin}));return}
  console.log('\n晴海湾　/　多人联机大厅\n\n发给朋友的地址：\n'+invite+'\n\n本机房主页：\n'+admin+'\n\n支持 1V1、自由混战、小队空战和多人竞速。请保持此窗口开启，关闭即停止房间。')
  const browser=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
  if(browser){const cp=spawn(browser,[admin],{detached:true,stdio:'ignore'});cp.on('error',()=>console.log('请手动打开上方房主页'));cp.unref()}
 })
}
startRoom()
