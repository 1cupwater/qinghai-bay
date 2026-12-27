import {V,face,mix,wrap,clamp} from './common.js'
import {fleet} from './fleet.js'
export const online=location.protocol==='http:'&&/^\/room\/[0-9a-f]{18}$/.test(location.pathname)
const $=id=>document.getElementById(id)
const MODE_DESC={
 duel:'1 对 1　·　一命定胜负',
 solo:'2~8 人混战　·　AI 自动补齐 8 机　·　先 10 杀获胜',
 team:'小队空战　·　支持自动/自由选队与自定义人数　·　先 20 杀获胜'
}
export function roomClient(api){
 let seat=-1,simSeat=0,myTeam=0,isHost=false,gameId=0,ws,active=false,ready=false,rule=false,roomMode='duel',roomLevel=1,teamSizes=[4,4],teamHumans=[0,0],paused=-1,count=0,lastSent=0,roundOver=false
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
 function syncRoomControls(){
  $('invite').hidden=!isHost
  $('cannonRule').disabled=!isHost
  $('level').disabled=!isHost
  $('level').hidden=roomMode==='duel'
  const bar=$('teamBar')
  if(bar){
   bar.hidden=roomMode!=='team'
   const [bMax,rMax]=teamSizes,[bNow,rNow]=teamHumans
   const pickBlue=$('pickBlue'),pickRed=$('pickRed'),pickAuto=$('pickAuto'),blueCap=$('blueCap'),redCap=$('redCap')
   if(pickBlue){
    pickBlue.textContent='蓝队 '+bNow+'/'+bMax
    pickBlue.classList.toggle('active',myTeam===0)
    pickBlue.disabled=ready||(myTeam!==0&&bNow>=bMax)
   }
   if(pickRed){
    pickRed.textContent='红队 '+rNow+'/'+rMax
    pickRed.classList.toggle('active',myTeam===1)
    pickRed.disabled=ready||(myTeam!==1&&rNow>=rMax)
   }
   if(pickAuto)pickAuto.disabled=ready
   if(blueCap){blueCap.hidden=!isHost;blueCap.textContent='蓝额 '+bMax+'人'}
   if(redCap){redCap.hidden=!isHost;redCap.textContent='红额 '+rMax+'人'}
  }
  for(const btn of $('choices').children){
   const m=btn.id==='duel'?'duel':btn.dataset.mode
   if(['duel','solo','team'].includes(m)){
    btn.classList.toggle('on',m===roomMode)
    btn.disabled=!isHost
   }
  }
 }
 function connect(){
  ws=new WebSocket('ws://'+location.host+location.pathname)
  ws.onopen=()=>send({type:'hello',host:location.hash.slice(1)})
  ws.onclose=e=>{
   seat=-1;isHost=false;showLobby()
   $('play').disabled=false;$('play').textContent='重新连接'
   $('desc').textContent=e.code===4003?'席位已满。请确认没有重复打开房间。':'连接已断开。请确认房间窗口仍在运行。'
  }
  ws.onmessage=e=>{
   const msg=JSON.parse(e.data)
   if(msg.type==='seat'){
    seat=msg.seat;isHost=msg.host??(seat===0)
    if(msg.team===0||msg.team===1)myTeam=msg.team
    syncRoomControls()
    return
   }
   if(msg.type==='room'){
    if(active||roundOver)showLobby()
    roomMode=msg.mode||'duel'
    roomLevel=msg.level??1
    if(Array.isArray(msg.teamSizes)&&msg.teamSizes.length===2)teamSizes=[msg.teamSizes[0],msg.teamSizes[1]]
    if(Array.isArray(msg.teams)&&(msg.teams[seat]===0||msg.teams[seat]===1))myTeam=msg.teams[seat]
    let bNow=0,rNow=0
    if(Array.isArray(msg.present)){
     for(let idx=0;idx<msg.present.length;idx++){
      if(!msg.present[idx])continue
      const t=Array.isArray(msg.teams)?msg.teams[idx]:(idx%2)
      if(t===0)bNow++;else rNow++
     }
    }
    teamHumans=[bNow,rNow]
    ready=Boolean(msg.ready[seat]);rule=Boolean(msg.unlimited)
    api.roomState?.({mode:roomMode,level:roomLevel,unlimited:rule,teamSizes})
    api.rule(rule)
    syncRoomControls()
    const total=msg.present.filter(Boolean).length
    const readyCount=msg.ready.filter((r,idx)=>r&&msg.present[idx]).length
    const cap=msg.capacity||msg.present.length
    let summary=''
    if(roomMode==='duel'){
     const peer=1-seat
     const other=!msg.present[peer]?'等待对方加入':msg.ready[peer]?fleet[msg.planes[peer]].name+' 已准备':'对方正在选机'
     summary=(isHost?'P1 · 房主':'P2 · 挑战者')+'　/　'+other
    }else if(roomMode==='team'){
     const role=(isHost?'房主':'玩家')+' P'+(seat+1)+(myTeam===0?' · 蓝队':' · 红队')
     summary=role+'　/　'+teamSizes[0]+'V'+teamSizes[1]+'（蓝 '+bNow+'/'+teamSizes[0]+' · 红 '+rNow+'/'+teamSizes[1]+'，已准备 '+readyCount+'/'+total+(total<2?'，至少 2 人可开局':'')+'）'
    }else{
     const role=(isHost?'房主':'玩家')+' P'+(seat+1)
     summary=role+'　/　房间 '+total+'/'+cap+' 人（已准备 '+readyCount+'/'+total+(total<2?'，至少 2 人可开局':'')+'）'
    }
    $('play').disabled=false;$('play').textContent=ready?'取消准备':'准备起飞'
    $('previous').disabled=$('next').disabled=ready
    $('desc').textContent=summary+'\n'+(msg.reason||MODE_DESC[roomMode]+'　·　'+(rule?'无限航炮，耐久 +50%':'标准航炮'))
    return
   }
   if(msg.type==='start'){
    gameId=msg.gameId;active=true;roundOver=false;ready=false;paused=-1
    simSeat=msg.simSeat??seat
    roomMode=msg.mode||'duel'
    roomLevel=msg.level??1
    previous=[];events=[];pending=null;lastSent=0;countdown(3)
    const swapped=[...msg.planes]
    if(simSeat>0&&simSeat<swapped.length){[swapped[0],swapped[simSeat]]=[swapped[simSeat],swapped[0]]}
    api.start({...msg,mode:roomMode,level:roomLevel,capacity:msg.capacity||(roomMode==='duel'?2:8),planes:swapped})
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
  const local=id=>id==null?null:id===simSeat?0:id===0?simSeat:id
  const factor=clamp((performance.now()-received)/31,0,1)
  b.time=s.time;b.duel=s.mode==='duel';b.team=s.mode==='team';b.feed=feed
  for(const src of s.units){
   const {id,team,plane,pos,...scalar}=src,u=b.units[local(id)],prev=previous[id]
   if(!u)continue
   Object.assign(u,scalar)
   u.side=team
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
   const own=actor===simSeat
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
  if(s.winner!=null){
   if(s.mode==='team'){
    b.winner=s.winner
    b.over=s.winner===b.me.side?'小队胜利':'小队落败'
   }else if(s.mode==='duel'){
    b.winner=local(s.winner)
    b.over=s.winner===simSeat?'狗斗胜利':'狗斗落败'
   }else{
    b.winner=local(s.winner)
    b.over=s.winner===simSeat?'制霸晴海湾':(b.units[b.winner]?.name||'对手')+' 获胜'
   }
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
  $('play').disabled=true;$('play').textContent='正在连接';connect()
 }
 return {
  get active(){return active},get ready(){return ready},get unlimited(){return rule},
  get mode(){return roomMode},get level(){return roomLevel},get host(){return isHost},
  get teamSizes(){return [...teamSizes]},
  get waiting(){return paused>=0&&paused!==seat},
  setRule(){if(isHost&&!active)send({type:'rule',unlimited:!rule})},
  setMode(next){if(isHost&&!active&&['duel','solo','team'].includes(next))send({type:'mode',mode:next})},
  setLevel(next){if(isHost&&!active)send({type:'level',level:next})},
  setTeam(target){if(!active&&roomMode==='team'&&!ready)send({type:'side',team:target})},
  setTeamSizes(blue,red){if(isHost&&!active&&roomMode==='team')send({type:'teamSizes',blue,red})},
  switchSide(){if(!active&&roomMode==='team'&&!ready)send({type:'side'})},
  prepare(plane){if(seat<0){$('play').disabled=true;connect()}else send({type:'ready',ready:!ready,plane})},
  pause(){if(active&&!roundOver&&paused<0)send({type:'pause'})},
  resume(){if(seat===paused)send({type:'resume'})},
  leave(){send({type:'leave'});showLobby()},
  input(frame){
   const now=performance.now()
   if(count||paused>=0||roundOver||ws.bufferedAmount>8192)return
   const k=frame.keys
   if(now-lastSent>13||k.tapFire||k.tapMissile||k.flare||k.q||k.salvo){send({type:'input',frame});lastSent=now}
  },
  apply
 }
}
