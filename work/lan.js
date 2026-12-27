import {V,face,mix,wrap,clamp} from './common.js'
export const online=location.protocol==='http:'&&/^\/room\/[0-9a-f]{18}$/.test(location.pathname)
export let networkAvailable=navigator.onLine
const $=id=>document.getElementById(id)
const networkListeners=new Set()
function setNetwork(value){
 networkAvailable=value
 for(const listener of networkListeners)listener(value)
}
addEventListener('online',()=>setNetwork(true))
addEventListener('offline',()=>setNetwork(false))
export function onNetworkChange(listener){
 networkListeners.add(listener);listener(networkAvailable)
 return ()=>networkListeners.delete(listener)
}
export function roomClient(api){
 let seat=-1,gameId=0,ws,active=false,ready=false,rule=false,paused=-1,count=0,lastSent=0,roundOver=false
 let pending=null,events=[],previous=[],received=0,mode='duel',player=0,playerCount=2
 function send(m){if(ws?.readyState===1)ws.send(JSON.stringify({...m,gameId}))}
 function countdown(n){
 count=n;$('countdown').textContent=n?'起飞倒数　'+n:''
 $('countdown').hidden=!n||paused>=0
 }
 function showLobby(){
 active=false;paused=-1;roundOver=false;ready=false;pending=null;events=[];previous=[];countdown(0)
 api.menu()
 }
 function connect(){
 ws=new WebSocket('ws://'+location.host+location.pathname)
 ws.onopen=()=>send({type:'hello',protocol:2,host:location.hash.slice(1)})
 ws.onclose=e=>{
 seat=-1;showLobby()
 $('play').disabled=false;$('play').textContent='重新连接'
 $('desc').textContent=e.code===4003?'房间席位已满。':'连接已断开。请确认房间窗口仍在运行。'
 }
 ws.onmessage=e=>{
 const msg=JSON.parse(e.data)
 if(msg.type==='seat'){
 seat=msg.seat;$('invite').hidden=seat!==0;$('roomSettings').hidden=false
 $('roomMode').disabled=seat!==0;$('roomRoute').disabled=seat!==0
 $('roomTeam').disabled=false;$('cannonRule').disabled=seat!==0
 return
 }
 if(msg.type==='room'){
 if(active||roundOver)showLobby()
 ready=msg.ready[seat];rule=msg.unlimited;mode=msg.mode||'duel'
 $('roomMode').value=mode;$('roomRoute').value=String(msg.route||0)
 $('roomTeam').value=String(msg.teams?.[seat]??(seat%2))
 $('teamPicker').hidden=mode!=='team';$('routePicker').hidden=mode!=='race'
 $('cannonRule').hidden=!['duel','solo','team'].includes(mode)
 api.rule(rule)
 const present=msg.present||[true,true],readyList=msg.ready||[false,false]
 const countPresent=present.filter(Boolean).length
 const peerState=present.map((isHere,i)=>isHere?`${readyList[i]?'已准备':'选机中'} P${i+1}`:null).filter(Boolean).join('、')
 $('play').disabled=false;$('play').textContent=ready?'取消准备':'准备起飞'
 $('previous').disabled=$('next').disabled=ready
 $('desc').textContent=`${seat===0?'房主':'玩家 '+(seat+1)}　/　${countPresent} 人在房间：${peerState||'等待加入'}\n${msg.reason||({duel:'1V1 狗斗　·　一命定胜负',solo:'多人自由混战　·　先 10 杀获胜，空位由 AI 补齐',team:'4V4 小队空战　·　先 20 杀获胜，空位由 AI 补齐',race:'多人穿越竞速　·　实时同步过门进度与成绩'}[mode])}`
 return
 }
 if(msg.type==='start'){
 gameId=msg.gameId;mode=msg.mode||'duel';player=Number.isInteger(msg.player)?msg.player:seat
 playerCount=msg.playerCount||2;active=true;roundOver=false;ready=false;paused=-1
 previous=[];events=[];pending=null;lastSent=0;countdown(3)
 api.start({...msg,mode,player,playerCount})
 return
 }
 if(!active)return
 if(msg.type==='pause'){
 paused=msg.seat;countdown(count);api.pause(paused===seat);return
 }
 if(msg.type==='resume'){paused=-1;countdown(2);api.resume();return}
 if(msg.type!=='view'||msg.gameId!==gameId)return
 if(count!==msg.count)countdown(msg.count)
 previous=pending?.snap.units||[];received=performance.now()
 pending=msg;events.push(...(msg.events||[]))
 if(events.length>60)events=events.slice(-60)
 if(!roundOver&&(msg.snap.winner!=null||msg.race?.complete===true)){roundOver=true;api.finish()}
 }
 }
 function mapped(id,b){
 if(id==null)return null
 if(b.race)return 0
 return id<playerCount?(id-player+playerCount)%playerCount:id
 }
 function apply(b,fx){
 if(!pending)return
 const {snap:s,status,feed}=pending
 const local=id=>mapped(id,b),factor=clamp((performance.now()-received)/31,0,1)
 b.time=s.time;b.duel=mode==='duel';b.feed=feed||[]
 for(const src of s.units){
 const {id,team,plane,pos,...scalar}=src,u=b.units[local(id)],prev=previous[id]
 if(!u)continue
 Object.assign(u,scalar);u.side=team
 const f=prev&&!src.dead&&!prev.dead&&Math.abs(prev.pos[0]-pos[0])+Math.abs(prev.pos[2]-pos[2])<115?factor:1
 u.pos.fromArray(pos)
 if(f<1){
 u.pos.lerp(V(...prev.pos),1-f);u.yaw=prev.yaw+wrap(src.yaw-prev.yaw)*f
 u.pitch=mix(prev.pitch,src.pitch,f);u.bank=mix(prev.bank,src.bank,f);u.roll=prev.roll+wrap(src.roll-prev.roll)*f
 }
 u.d.copy(face(u.yaw,u.pitch))
 }
 for(const k of ['energy','hot','cool','ms','flare','heatLock'])if(s.self[k]!==undefined)b.me[k]=s.self[k]
 const p=b.local,mark=status?.damageMark
 if(status)Object.assign(p,status)
 p.damageMark=mark?{...mark,pos:V(...mark.pos),id:local(mark.id)}:null
 p.target=b.units[local(s.self.target)]||null;p.threat=b.units[local(s.self.threat)]||null
 p.closest=s.self.incoming?.distance??Infinity
 for(const [kind,target,actor,pos] of events){
 const unit=b.units[local(target)],own=actor===player
 if(actor!=null&&!own)continue
 fx(kind,unit?.pos||V(...pos),actor==null?undefined:0)
 }
 events=[]
 const shots=new Map(b.shots.map(o=>[o.id,o]))
 b.shots=s.shots.map(src=>{
 const o=shots.get(src.id)||{id:src.id,pos:V(),d:V(),src:b.units[local(src.source)],m:src.missile}
 o.pos.fromArray(src.pos);o.d.fromArray(src.dir);o.speed=src.speed;o.ttl=src.ttl
 o.t=b.units[local(src.target)]||null;return o
 })
 if(b.race&&pending.race){
 Object.assign(b.race,{count:pending.race.count,current:pending.race.current,penalty:pending.race.penalty,perfect:pending.race.perfect})
 b.over=pending.race.complete?'抵达终点':''
 const racers=pending.racers||[]
 for(const racer of racers){
  const index=(racer.player-player+playerCount)%playerCount
  let u=b.units[index]
  if(!u)u=b.units[index]={id:index,pos:V(),d:V(),pilot:null}
  u.name=racer.name;u.plane=racer.plane;u.side=racer.player;u.dead=racer.dead
  u.pos.fromArray(racer.pos);u.yaw=racer.yaw;u.pitch=racer.pitch;u.bank=racer.bank;u.roll=racer.roll;u.speed=racer.speed;u.boost=racer.boost
  u.d.copy(face(u.yaw,u.pitch))
 }
 api.raceState?.(racers,player)
 }
 if(s.winner!=null){
 b.winner=mode==='team'?s.winner:local(s.winner)
 b.over=mode==='duel'?(b.winner===0?'狗斗胜利':'狗斗落败'):pending.over||'本局结束'
 }
 }
 if(online){
 document.body.classList.add('inRoom')
 $('inviteUrl').value=location.origin+location.pathname
 $('copyInvite').onclick=async()=>{
 const field=$('inviteUrl');field.focus();field.select()
 let ok=false
 try{if(navigator.clipboard){await navigator.clipboard.writeText(field.value);ok=true}else ok=document.execCommand('copy')}catch{}
 $('copyInvite').textContent=ok?'已复制':'请按 Ctrl+C'
 setTimeout(()=>{$('copyInvite').textContent='复制邀请'},2000)
 }
 $('roomMode').onchange=()=>send({type:'settings',mode:$('roomMode').value})
 $('roomRoute').onchange=()=>send({type:'settings',route:Number($('roomRoute').value)})
 $('roomTeam').onchange=()=>send({type:'team',team:Number($('roomTeam').value)})
 $('play').disabled=true;$('play').textContent='正在连接';connect()
 }
 return {
 get active(){return active},get ready(){return ready},get unlimited(){return rule},
 get waiting(){return paused>=0&&paused!==seat},
 setRule(){if(seat===0&&!active)send({type:'rule',unlimited:!rule})},
 prepare(plane){if(seat<0){$('play').disabled=true;connect()}else send({type:'ready',ready:!ready,plane})},
 pause(){if(active&&!roundOver&&paused<0&&mode!=='race')send({type:'pause'})},
 resume(){if(seat===paused)send({type:'resume'})},
 leave(){send({type:'leave'});showLobby()},
 input(frame){
 const now=performance.now()
 if(count||paused>=0||roundOver||ws?.readyState!==1||ws.bufferedAmount>8192)return
 const k=frame.keys
 if(now-lastSent>13||k.tapFire||k.tapMissile||k.flare||k.q){send({type:'input',frame});lastSent=now}
 },
 apply
 }
}
