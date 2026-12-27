import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {networkInterfaces} from 'node:os'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {WebSocketServer} from 'ws'
import {FlightSession} from './session.js'

function address(){
 const ips=Object.entries(networkInterfaces()).flatMap(([name,nics])=>nics.map(n=>({...n,name})))
 const lan=ips.filter(n=>!n.internal&&n.family==='IPv4'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)&&!/vmware|vEthernet|virtual|vpn|tun|Tailscale/i.test(n.name))
 lan.sort((a,b)=>Number(/wi-fi|wlan|无线/i.test(b.name))-Number(/wi-fi|wlan|无线/i.test(a.name)))
 return lan[0]?.address
}
function startRoom(){
 const test=process.argv.includes('--local-test')
 const ip=test?'127.0.0.1':address()
 if(!ip)throw Error('找不到局域网地址，请连接宿舍 Wi-Fi 或电脑热点后重试。')
 const game=readFileSync(join(__dirname,'晴海湾.html'))
 const room='/room/'+randomBytes(9).toString('hex')
 const host=randomBytes(18).toString('hex')
 let origin='',gameId=0,session=null,paused=-1,begin=0,last=0,lastSend=0,unlimited=false,events=[]
 const clients=[null,null],planes=[0,0],ready=[false,false]
 const send=(ws,msg)=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))}
 function all(m){for(const c of clients)send(c,m)}
 function lobby(reason=''){
 all({type:'room',ready,planes,present:clients.map(Boolean),unlimited,reason})
 }
 function reset(reason){
 session=null;paused=-1;events=[];ready.fill(false);lobby(reason)
 }
 function start(){
 events=[];gameId++;paused=-1
 const seed=randomBytes(4).readUInt32LE()
 session=new FlightSession({mode:'duel',capacity:2,planes:[...planes],unlimited,level:1,seed},(kind,p,seat)=>{
 const target=session.battle.units.findIndex(u=>u.pos===p)
 events.push([kind,target,seat??null,p.toArray()])
 })
 begin=performance.now()+3000
 last=begin;lastSend=0
 all({type:'start',gameId,planes,unlimited,seed})
 broadcast()
 }
 function broadcast(){
 const b=session.battle
 for(let i=0;i<2;i++){
 const ws=clients[i];if(!ws||ws.bufferedAmount>131072&&!b.over)continue
 const snap=session.snapshot(i),p=b.units[i].pilot
 for(const u of snap.units){
 const src=b.units[u.id]
 for(const k of ['loss','attacker','turnSpeed','climbSpeed','thrust','boostBlock'])u[k]=src[k]
 }
 const status={}
 for(const [k,v] of Object.entries(p))if(['number','boolean','string'].includes(typeof v)&&v!==Infinity)status[k]=v
 if(p.damageMark)status.damageMark={...p.damageMark,pos:p.damageMark.pos.toArray()}
 send(ws,{type:'view',gameId,snap,status,events,count:Math.max(0,Math.ceil((begin-performance.now())/1000)),feed:b.feed})
 }
 events=[]
 }
 function receive(i,msg){
 if(!msg||typeof msg!=='object')return
 if(msg.type==='leave'){reset('本局已结束，可以重新准备');return}
 if(!session){
 if(msg.type==='rule'&&i===0&&typeof msg.unlimited==='boolean'){
 unlimited=msg.unlimited;ready.fill(false);lobby('房主修改了规则，请重新准备')
 }
 if(msg.type==='ready'&&Number.isInteger(msg.plane)&&msg.plane>=0&&msg.plane<=2){
 planes[i]=msg.plane;ready[i]=msg.ready===true
 if(ready.every(Boolean)&&clients.every(Boolean))start()
 else lobby()
 }
 return
 }
 if(msg.gameId!==gameId)return
 if(msg.type==='pause'&&paused===-1){
 paused=i;session.clear(0);session.clear(1);all({type:'pause',seat:i});return
 }
 if(msg.type==='resume'&&paused===i){
 paused=-1;begin=performance.now()+1400;last=begin
 all({type:'resume'});return
 }
 if(msg.type==='input'&&paused===-1&&performance.now()>=begin)session.submit(i,msg.frame)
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
 const guard=setTimeout(()=>{if(i<0)ws.close(4001)},5000)
 const heartbeat=setInterval(()=>{if(!alive){ws.terminate();return}alive=false;ws.ping()},6000)
 ws.on('pong',()=>{alive=true})
 ws.on('error',()=>ws.terminate())
 ws.on('close',()=>{
 clearTimeout(guard);clearInterval(heartbeat)
 if(i>=0&&clients[i]===ws){clients[i]=null;reset('对方已离线，等待重新加入')}
 })
 ws.on('message',raw=>{
 if(performance.now()-stamp>1000){rate=0;stamp=performance.now()}
 if(++rate>220){ws.close(4004);return}
 let msg;try{msg=JSON.parse(raw.toString())}catch{return}
 if(i<0){
 if(msg?.type!=='hello')return
 const slot=msg.host===host?0:1
 if(clients[slot]){ws.close(4003,'full');return}
 i=slot;clients[i]=ws;send(ws,{type:'seat',seat:i});lobby();return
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
 if(session.battle.over){session=null;ready.fill(false)}
 }
 },8)
 server.on('error',err=>{console.error('开房失败',err.message);process.exit(1)})
 server.listen(0,ip,()=>{
 origin='http://'+ip+':'+server.address().port
 const invite=origin+room,admin=invite+'#'+host
 if(test){console.log(JSON.stringify({invite,admin}));return}
 console.log('\n晴海湾    /    1 对 1 局域网狗斗\n\n发给朋友的地址：\n'+invite+'\n\n本机房主页：\n'+admin+'\n\n请保持此窗口开启，关闭即停止房间。')
 const browser=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
 if(browser){const cp=spawn(browser,[admin],{detached:true,stdio:'ignore'});cp.on('error',()=>console.log('请手动打开上方房主页'));cp.unref()}
 })
}
startRoom()
