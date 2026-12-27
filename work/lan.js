import {V,face,mix,wrap,clamp} from './common.js'
import {fleet} from './fleet.js'
import {key} from './bindings.js'
export const online=location.protocol==='http:'&&/^\/room\/[0-9a-f]{18}$/.test(location.pathname)
const $=id=>document.getElementById(id)
export function roomClient(api){
 let seat=-1,gameId=0,ws,active=false,ready=false,rule=false,paused=-1,count=0,lastSent=0,roundOver=false
 let pending=null,events=[],previous=[],received=0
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
 ws.onopen=()=>send({type:'hello',host:location.hash.slice(1)})
 ws.onclose=e=>{
 seat=-1;showLobby()
 $('play').disabled=false;$('play').textContent='重新连接'
 $('desc').textContent=e.code===4003?'席位已满。请确认没有重复打开房间。':'连接已断开。请确认房间窗口仍在运行。'
 }
 ws.onmessage=e=>{
 const msg=JSON.parse(e.data)
 if(msg.type==='seat'){
 seat=msg.seat;$('invite').hidden=seat!==0;$('cannonRule').disabled=seat!==0
 return
 }
 if(msg.type==='room'){
 if(active||roundOver)showLobby()
 ready=msg.ready[seat];rule=msg.unlimited
 api.rule(rule)
 const peer=1-seat,other=!msg.present[peer]?'等待对方加入':msg.ready[peer]?fleet[msg.planes[peer]].name+' 已准备':'对方正在选机'
 $('play').disabled=false;$('play').textContent=ready?'取消准备':'准备起飞'
 $('previous').disabled=$('next').disabled=ready
 $('desc').textContent=(seat?'P2 · 挑战者':'P1 · 房主')+'　/　'+other+'\n'+(msg.reason||'1 对 1　·　一命定胜负　·　'+(rule?'无限航炮，耐久 +50%':'标准航炮'))
 return
 }
 if(msg.type==='start'){
 gameId=msg.gameId;active=true;roundOver=false;ready=false;paused=-1
 previous=[];events=[];pending=null;lastSent=0;countdown(3)
 api.start({...msg,planes:seat?[msg.planes[1],msg.planes[0]]:msg.planes})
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
 pending=msg;events.push(...msg.events)
 if(events.length>60)events=events.slice(-60)
 if(msg.snap.winner!=null){roundOver=true;api.finish()}
 }
 }
 function apply(b,fx){
 if(!pending)return
 const {snap:s,status,feed}=pending
 const local=id=>id==null?null:seat^id
 const factor=clamp((performance.now()-received)/31,0,1)
 b.time=s.time;b.duel=true;b.feed=feed
 for(const src of s.units){
 const {id,team,plane,pos,...scalar}=src,u=b.units[local(id)],prev=previous[id]
 Object.assign(u,scalar)
 const f=prev&&!src.dead&&!prev.dead&&Math.abs(prev.pos[0]-pos[0])+Math.abs(prev.pos[2]-pos[2])<115?factor:1
 u.pos.fromArray(pos)
 if(f<1){
 u.pos.lerp(V(...prev.pos),1-f);u.yaw=prev.yaw+wrap(src.yaw-prev.yaw)*f
 u.pitch=mix(prev.pitch,src.pitch,f);u.bank=mix(prev.bank,src.bank,f);u.roll=prev.roll+wrap(src.roll-prev.roll)*f
 }
 u.d.copy(face(u.yaw,u.pitch))
 }
 for(const k of ['energy','hot','cool','ms','flare','heatLock'])b.me[k]=s.self[k]
 const p=b.local,mark=status.damageMark
 Object.assign(p,status)
 p.damageMark=mark?{...mark,pos:V(...mark.pos),id:local(mark.id)}:null
 p.target=b.units[local(s.self.target)]||null;p.threat=b.units[local(s.self.threat)]||null
 p.closest=s.self.incoming?.distance??Infinity
 for(const [kind,target,actor,pos] of events){
 const unit=b.units[local(target)]
 const own=actor===seat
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
 if(s.winner!=null){b.winner=local(s.winner);b.over=s.winner===seat?'狗斗胜利':'狗斗落败'}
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
 $('play').disabled=true;$('play').textContent='正在连接';connect()
 }
 return {
 get active(){return active},get ready(){return ready},get unlimited(){return rule},
 get waiting(){return paused>=0&&paused!==seat},
 setRule(){if(seat===0&&!active)send({type:'rule',unlimited:!rule})},
 prepare(plane){if(seat<0){$('play').disabled=true;connect()}else send({type:'ready',ready:!ready,plane})},
 pause(){if(active&&!roundOver&&paused<0)send({type:'pause'})},
 resume(){if(seat===paused)send({type:'resume'})},
 leave(){send({type:'leave'});showLobby()},
 input(frame){
 const now=performance.now()
 if(count||paused>=0||roundOver||ws.bufferedAmount>8192)return
 const k=frame.keys
 if(now-lastSent>13||k.tapFire||k.tapMissile||k.flare||k.q){send({type:'input',frame});lastSent=now}
 },
 apply
 }
}
