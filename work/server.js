import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {networkInterfaces} from 'node:os'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {WebSocketServer} from 'ws'
import {FlightSession} from './session.js'
import {buildTeamSides} from './sim.js'

const MODES=['duel','solo','team']
const MODE_LABEL={duel:'1V1 狗斗',solo:'多人混战',team:'小队空战'}

function address(){
 const ips=Object.entries(networkInterfaces()).flatMap(([name,nics])=>nics.map(n=>({...n,name})))
 const lan=ips.filter(n=>!n.internal&&n.family==='IPv4'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)&&!/vmware|vEthernet|virtual|vpn|tun|Tailscale/i.test(n.name))
 lan.sort((a,b)=>Number(/wi-fi|wlan|无线/i.test(b.name))-Number(/wi-fi|wlan|无线/i.test(a.name)))
 return lan[0]?.address
}
function startRoom(){
 const test=process.argv.includes('--local-test')
 const ip=test?'127.0.0.1':address()
 if(!ip)throw Error('找不到局域网地址，请连接 Wi-Fi 或电脑热点后重试。')
 const game=readFileSync(join(__dirname,'晴海湾.html'))
 const room='/room/'+randomBytes(9).toString('hex')
 const host=randomBytes(18).toString('hex')
 let origin='',gameId=0,session=null,paused=-1,begin=0,last=0,lastSend=0
 let mode='duel',level=1,unlimited=false,events=[],teamSizes=[4,4]
 const clients=Array(8).fill(null),planes=Array(8).fill(0),ready=Array(8).fill(false),teams=Array(8).fill(0)
 let seatOrder=[],slotToSim=new Map()
 const cap=()=>mode==='duel'?2:mode==='team'?teamSizes[0]+teamSizes[1]:8
 const send=(ws,msg)=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))}
 function all(m){for(const c of clients)send(c,m)}
 function activeCount(){return clients.filter(Boolean).length}
 function teamCount(side,exclude=-1){
  let c=0
  for(let k=0;k<8;k++)if(k!==exclude&&clients[k]&&teams[k]===side)c++
  return c
 }
 function pickAutoTeam(exclude=-1){
  const b=teamCount(0,exclude),r=teamCount(1,exclude)
  const bFree=teamSizes[0]-b,rFree=teamSizes[1]-r
  if(bFree<=0&&rFree>0)return 1
  if(rFree<=0&&bFree>0)return 0
  if(b!==r)return b<r?0:1
  return bFree>=rFree?0:1
 }
 function rebalanceTeams(){
  const n=cap()
  // Trim excess non-host players first if total capacity shrank.
  let active=activeCount()
  for(let k=7;k>=0&&active>n;k--){
   if(clients[k]&&!clients[k]._isHost){
    const ws=clients[k];clients[k]=null;ready[k]=false;active--;ws.close(4003,'mode')
   }
  }
  for(let k=n;k<8;k++){
   if(clients[k]){
    let dst=-1
    for(let j=0;j<n;j++)if(!clients[j]){dst=j;break}
    if(dst>=0){
     const ws=clients[k]
     clients[dst]=ws;planes[dst]=planes[k];teams[dst]=teams[k];ready[dst]=false
     clients[k]=null;ready[k]=false
     ws._setSeat(dst)
     send(ws,{type:'seat',seat:dst,host:ws._isHost,team:teams[dst]})
    }else{
     const ws=clients[k];clients[k]=null;ready[k]=false;ws.close(4003,'mode')
    }
   }
  }
  if(mode!=='team')return
  // Enforce per-team caps, moving non-host players first.
  for(const side of [0,1]){
   let excess=teamCount(side)-teamSizes[side]
   for(let pass=0;pass<2&&excess>0;pass++){
    for(let k=n-1;k>=0&&excess>0;k--){
     if(!clients[k]||teams[k]!==side)continue
     if(pass===0&&clients[k]._isHost)continue
     teams[k]=1-side;excess--
     send(clients[k],{type:'seat',seat:k,host:clients[k]._isHost,team:teams[k]})
    }
   }
  }
 }
 function lobby(reason=''){
  const n=cap()
  all({
   type:'room',mode,level,capacity:n,teamSizes:[...teamSizes],
   teams:teams.slice(0,n),
   ready:ready.slice(0,n),planes:planes.slice(0,n),
   present:clients.slice(0,n).map(Boolean),
   unlimited,reason
  })
 }
 function reset(reason){
  session=null;paused=-1;events=[];ready.fill(false);seatOrder=[];slotToSim.clear();lobby(reason)
 }
 function trimOverflow(){
  rebalanceTeams()
 }
 function start(){
  events=[];gameId++;paused=-1
  const seed=randomBytes(4).readUInt32LE()
  const n=cap()
  seatOrder=[];slotToSim.clear()
  let simPlanes=[]
  if(mode==='duel'){
   seatOrder=[0,1];slotToSim.set(0,0);slotToSim.set(1,1)
   simPlanes=[planes[0],planes[1]]
  }else if(mode==='team'){
   const sides=buildTeamSides(teamSizes)
   const blue=[],red=[]
   for(let k=0;k<n;k++)if(clients[k])(teams[k]===0?blue:red).push(k)
   const placed=Array(n).fill(-1)
   let bi=0,ri=0
   for(let idx=0;idx<n;idx++){
    if(sides[idx]===0&&bi<blue.length)placed[idx]=blue[bi++]
    else if(sides[idx]===1&&ri<red.length)placed[idx]=red[ri++]
   }
   const maxIdx=placed.reduce((m,v,idx)=>v>=0?idx:m,0)
   for(let idx=0;idx<=maxIdx;idx++){
    if(placed[idx]>=0){
     seatOrder[idx]=placed[idx];slotToSim.set(placed[idx],idx);simPlanes.push(planes[placed[idx]])
    }else{
     seatOrder[idx]=-1;simPlanes.push(0)
    }
   }
  }else{
   for(let k=0;k<n;k++)if(clients[k]){
    const idx=simPlanes.length
    seatOrder[idx]=k;slotToSim.set(k,idx);simPlanes.push(planes[k])
   }
  }
  const humanMask=seatOrder.map(s=>s>=0)
  session=new FlightSession({mode,capacity:n,planes:simPlanes,unlimited,level,seed,teamSizes:mode==='team'?[...teamSizes]:null},(kind,p,seat)=>{
   const target=session.battle.units.findIndex(u=>u.pos===p)
   events.push([kind,target,seat??null,p.toArray()])
  })
  // Any placeholder slot in team mode (when players stack one team) reverts to AI pilot.
  if(mode==='team'){
   for(let idx=0;idx<humanMask.length;idx++){
    if(!humanMask[idx]){
     const u=session.battle.units[idx]
     u.pilot=null;u.name=['白羽 07','流星','山岚','灰鸥','潮汐','飞鱼','云雀','烈日'][idx]
    }
   }
  }
  begin=performance.now()+3000
  last=begin;lastSend=0
  for(let k=0;k<n;k++){
   const ws=clients[k];if(!ws)continue
   const simSeat=slotToSim.get(k)
   send(ws,{type:'start',gameId,mode,level,capacity:n,teamSizes:mode==='team'?[...teamSizes]:null,simSeat,planes:simPlanes,unlimited,seed})
  }
  broadcast()
 }
 function broadcast(){
  const b=session.battle
  for(const [slot,simSeat] of slotToSim.entries()){
   const ws=clients[slot];if(!ws||ws.bufferedAmount>131072&&!b.over)continue
   const snap=session.snapshot(simSeat),p=b.units[simSeat].pilot
   for(const u of snap.units){
    const src=b.units[u.id]
    for(const k of ['loss','attacker','turnSpeed','climbSpeed','thrust','boostBlock'])u[k]=src[k]
   }
   const status={}
   if(p){
    for(const [k,v] of Object.entries(p))if(['number','boolean','string'].includes(typeof v)&&v!==Infinity)status[k]=v
    if(p.damageMark)status.damageMark={...p.damageMark,pos:p.damageMark.pos.toArray()}
   }
   send(ws,{type:'view',gameId,snap,status,events,count:Math.max(0,Math.ceil((begin-performance.now())/1000)),feed:b.feed})
  }
  events=[]
 }
 function canStart(){
  const n=cap()
  const occupied=[]
  for(let k=0;k<n;k++)if(clients[k])occupied.push(k)
  if(occupied.length<2)return false
  if(mode==='duel'&&occupied.length!==2)return false
  return occupied.every(k=>ready[k])
 }
 function receive(i,msg){
  if(!msg||typeof msg!=='object')return
  if(msg.type==='leave'){reset('本局已结束，可以重新准备');return}
  if(!session){
   if(msg.type==='rule'&&clients[i]?._isHost&&typeof msg.unlimited==='boolean'){
    unlimited=msg.unlimited;ready.fill(false);lobby('房主修改了规则，请重新准备')
   }
   if(msg.type==='mode'&&clients[i]?._isHost&&MODES.includes(msg.mode)){
    mode=msg.mode
    if(mode==='team'){
     // Auto-balance existing players into Blue/Red when entering team mode.
     const occupied=[]
     for(let k=0;k<8;k++)if(clients[k])occupied.push(k)
     for(const k of occupied)teams[k]=-1
     for(const k of occupied)teams[k]=pickAutoTeam(k)
    }
    trimOverflow();ready.fill(false);lobby('房主切换为「'+MODE_LABEL[mode]+'」，请重新准备')
   }
   if(msg.type==='teamSizes'&&clients[i]?._isHost&&mode==='team'){
    const b=msg.blue,r=msg.red
    if(Number.isInteger(b)&&Number.isInteger(r)&&b>=1&&r>=1&&b+r<=8){
     teamSizes=[b,r];rebalanceTeams();ready.fill(false)
     lobby('房主调整小队人数为 '+b+'V'+r+'，请重新准备')
    }
   }
   if(msg.type==='level'&&clients[i]?._isHost&&Number.isInteger(msg.level)&&msg.level>=0&&msg.level<=2){
    level=msg.level;ready.fill(false);lobby('房主调整了 AI 难度，请重新准备')
   }
   if(msg.type==='side'&&mode==='team'&&!ready[i]){
    const target=msg.team==='auto'?pickAutoTeam(i):(msg.team===0||msg.team===1)?msg.team:(1-teams[i])
    if(target===teams[i]||teamCount(target,i)<teamSizes[target]){
     teams[i]=target
     send(clients[i],{type:'seat',seat:i,host:clients[i]._isHost,team:teams[i]})
     lobby()
    }
   }
   if(msg.type==='ready'&&Number.isInteger(msg.plane)&&msg.plane>=0&&msg.plane<=2){
    planes[i]=msg.plane;ready[i]=msg.ready===true
    if(canStart())start()
    else lobby()
   }
   return
  }
  if(msg.gameId!==gameId)return
  if(msg.type==='pause'&&paused===-1){
   paused=i
   for(const simSeat of slotToSim.values())session.clear(simSeat)
   all({type:'pause',seat:i});return
  }
  if(msg.type==='resume'&&paused===i){
   paused=-1;begin=performance.now()+1400;last=begin
   all({type:'resume'});return
  }
  if(msg.type==='input'&&paused===-1&&performance.now()>=begin){
   const simSeat=slotToSim.get(i)
   if(simSeat!=null)session.submit(simSeat,msg.frame)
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
   let i=-1,rate=0,stamp=performance.now(),alive=true
   ws._setSeat=next=>{i=next}
   ws._isHost=false
   const guard=setTimeout(()=>{if(i<0)ws.close(4001)},5000)
   const heartbeat=setInterval(()=>{if(!alive){ws.terminate();return}alive=false;ws.ping()},6000)
   ws.on('pong',()=>{alive=true})
   ws.on('error',()=>ws.terminate())
   ws.on('close',()=>{
    clearTimeout(guard);clearInterval(heartbeat)
    if(i>=0&&clients[i]===ws){
     clients[i]=null;ready[i]=false
     if(session){
      if(mode==='duel'||activeCount()<2)reset('对方已离线，等待重新加入')
      else{
       const simSeat=slotToSim.get(i)
       if(simSeat!=null){
        session.clear(simSeat)
        const u=session.battle.units[simSeat]
        if(u)u.pilot=null
        slotToSim.delete(i)
       }
      }
     }else lobby('有玩家离开房间，等待重新加入')
    }
   })
   ws.on('message',raw=>{
    if(performance.now()-stamp>1000){rate=0;stamp=performance.now()}
    if(++rate>220){ws.close(4004);return}
    let msg;try{msg=JSON.parse(raw.toString())}catch{return}
    if(i<0){
     if(msg?.type!=='hello')return
     const isHost=msg.host===host
     let slot=-1
     if(isHost){
      if(!clients[0])slot=0
      else{
       const n=cap()
       for(let k=0;k<n;k++)if(!clients[k]){slot=k;break}
      }
     }else{
      const n=cap()
      for(let k=1;k<n;k++)if(!clients[k]){slot=k;break}
     }
     if(slot<0||clients[slot]){ws.close(4003,'full');return}
     i=slot;ws._isHost=isHost;clients[i]=ws
     teams[i]=pickAutoTeam(i)
     send(ws,{type:'seat',seat:i,host:isHost,team:teams[i]});lobby();return
    }
    receive(i,msg)
   })
  })
 })
 setInterval(()=>{
  if(!session||paused!==-1)return
  const now=performance.now()
  if(now>=begin){session.advance((now-last)/1000);last=now}
  if(now-lastSend>=30||session.battle.over){
   lastSend=now;broadcast()
   if(session.battle.over){session=null;ready.fill(false);slotToSim.clear()}
  }
 },8)
 server.on('error',err=>{console.error('开房失败',err.message);process.exit(1)})
 server.listen(0,ip,()=>{
  origin='http://'+ip+':'+server.address().port
  const invite=origin+room,admin=invite+'#'+host
  if(test){console.log(JSON.stringify({invite,admin}));return}
  console.log('\n晴海湾    /    局域网多人房间（支持 1V1 狗斗 · 多人混战 · 4V4 小队）\n\n发给朋友的地址：\n'+invite+'\n\n本机房主页：\n'+admin+'\n\n请保持此窗口开启，关闭即停止房间。')
  const browser=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
  if(browser){const cp=spawn(browser,[admin],{detached:true,stdio:'ignore'});cp.on('error',()=>console.log('请手动打开上方房主页'));cp.unref()}
 })
}
startRoom()
