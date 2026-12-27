import {V,aim,face,rng,tau,wrap,clamp,mix} from './common.js'
import {surface as land,solid as crash,shadowed,mist,bridge} from './airspace.js'
import {fleet} from './fleet.js'
import {Race} from './race.js'
export const names=['白羽 07','流星','山岚','灰鸥','潮汐','飞鱼','云雀','烈日']
const turn=(v,s)=>Math.sign(v)*Math.min(Math.abs(v),s)
// Predict the position of a straight-flying target during a cannon round's lifetime.
export function gunLead(u,t){
 const delta=t.pos.clone().sub(u.pos),axial=delta.dot(t.d)*t.speed
 const k=940*940-t.speed*t.speed
 const flight=(axial+Math.sqrt(axial*axial+k*delta.lengthSq()))/k
 return flight<=1.45?t.pos.clone().addScaledVector(t.d,t.speed*flight):null
}
// Per-seat state: targeting, cooldown feedback and match stats never cross seats.
function newPilot(plane){
 return {plane,spec:fleet[plane],released:true,shotCount:0,hits:0,bestCombo:0,evades:0,
 clutch:0,counter:0,closest:Infinity,bearing:0,flash:0,hit:0,incoming:false,
 tracking:false,award:0,threat:null,warning:0,spoof:0,followHeld:false}
}
export function buildTeamSides(teamSizes){
 const [b,r]=teamSizes
 const sides=[],pairs=Math.min(b,r)
 for(let i=0;i<pairs;i++)sides.push(0,1)
 for(let i=pairs;i<b;i++)sides.push(0)
 for(let i=pairs;i<r;i++)sides.push(1)
 return sides
}
export class Battle{
 constructor(mode,fx,seed=407,level=1,plane=0,route=0,planes=[plane],capacity=8,unlimited=false,teamSizes=null){
 this.mode=mode;this.free=mode==='free'||mode==='race';this.team=mode==='team';this.fx=fx
 this.unlimited=!this.free&&unlimited===true
 this.level=level;this.helpTime=[Infinity,3.8,1.9][level]
 this.time=0;this.r=rng(seed);this.units=[];this.shots=[];this.nextShot=1
 this.winner=null;this.over='';this.feed=[]
 this.duel=mode==='duel'
 const customTeam=this.team&&Array.isArray(teamSizes)&&teamSizes.length===2
 this.teamSizes=this.team?(customTeam?[teamSizes[0],teamSizes[1]]:[4,4]):null
 const sides=this.team?buildTeamSides(this.teamSizes):null
 this.capacity=this.duel?2:this.free?1:customTeam?this.teamSizes[0]+this.teamSizes[1]:capacity
 this.multiseat=planes.length>1
 if(this.duel&&!this.multiseat)this.flank=this.r()<.5?-1:1
 for(let i=0;i<this.capacity;i++){
 const pilot=i<planes.length?newPilot(planes[i]):null
 const name=pilot?pilot.spec.name+' '+pilot.spec.id+(this.multiseat?' · P'+(i+1):''):names[i]
 const u={id:i,pilot,name,score:0,deaths:0,pos:V(),d:V(),side:this.team?sides[i]:i}
 this.units.push(u);this.spawn(u,true)
 }
 this.me=this.units[0];this.local=this.me.pilot
 this.plane=this.local.plane;this.spec=this.local.spec
 if(!this.multiseat)this.local.target=this.units[1]
 if(mode==='race')this.race=new Race(this,route)
 }
 setUnlimited(value){
 const next=!this.free&&value===true
 if(this.unlimited===next)return
 this.unlimited=next
 for(const u of this.units){
 const maximum=this.capacityHP(u)
 // Keep damage proportional, including across repeated changes while paused.
 const ratio=u.life/u.maxLife
 u.life=u.dead?0:Math.max(1,Math.round(maximum*ratio))
 u.maxLife=maximum
 u.hot=u.cool=0
 }
 }
 capacityHP(u){return Math.round((u.pilot?.spec.hp??100)*(this.unlimited?1.5:1))}
 spawn(u,start=false){
 let i=u.id,a=start?(this.multiseat?i*tau/this.capacity:(i-1)*tau/7):this.r()*tau
 const intro=start&&!this.multiseat
 let p=intro&&!i?V(0,132,1030):intro&&i===1?V(40,162,430):V(Math.sin(a)*1640,300+this.r()*200,Math.cos(a)*1640)
 if(this.duel&&start)p.set(0,340,i?-1120:1120)
 p.y=Math.max(p.y,land(p.x,p.z)+125)
 let h=this.duel&&start?(i?Math.PI:0):intro&&i<=1?0:wrap(-a)
 Object.assign(u,{yaw:h,pitch:0,roll:0,bank:0,speed:170,maxLife:this.capacityHP(u),life:this.capacityHP(u),thrust:false,boostBlock:'',dead:0,loss:null,attacker:null,escape:0,lastThreat:null,rethink:0,breakTime:0,seek:0,heatLock:false,streak:0,turnSpeed:0,climbSpeed:0,immune:start?0:2,highG:false,gBurst:0,gRest:0,salvoCD:0,energy:1,hot:0,cool:0,gun:0,ms:start&&!u.pilot?4:0,flare:0,boost:0,enemy:null,think:0})
 u.pos.copy(p);u.d.copy(face(h,0))
 if(u.pilot)Object.assign(u.pilot,{assist:1,dry:false,lock:0,target:null,combo:0,manual:0,
 blocked:false,reacquire:0,sight:0,tracking:false,released:true,threat:null,warning:0,pullUp:false})
 }
 rivals(u){return this.units.filter(v=>v.side!==u.side&&!v.dead)}
 distance(a,b){return a.pos.distanceTo(b.pos)}
 select(u,next=false){
 const p=u.pilot,L=this.rivals(u).sort((a,b)=>this.distance(u,a)-this.distance(u,b))
 let t=L[(L.indexOf(p.target)+1)%L.length]
 if(!next){
 let best=-Infinity
 for(let v of L){
 let diff=v.pos.clone().sub(u.pos),d=diff.length()
 let score=diff.normalize().dot(u.d)-d/5000+(p.target===v?(p.blocked?.02:.14):0)-(v.immune>.1?.33:0)
 if(score>best){best=score;t=v}
 }}
 if(p.target!==t){p.target=t;p.lock=0;p.sight=0;p.blocked=false}
 p.manual=next?3:0
 }
 damage(u,n,src,cause='land'){
 if(u.dead||u.immune>0||this.over)return
 const dealt=Math.min(u.life,n)
 u.life=Math.max(0,u.life-n)
 const victim=u.pilot,attacker=src?.pilot
 if(victim){victim.flash=.42;victim.threat=src;victim.warning=.96;this.fx('impact',u.pos,u.id)}
 if(attacker){
 const last=attacker.damageMark
 const stack=last&&last.id===u.id&&this.time-last.t<.34
 attacker.damageMark={id:u.id,t:this.time,pos:u.pos.clone(),amount:dealt+(stack?last.amount:0),kill:u.life===0}
 attacker.hit=u.life===0?.32:.18;this.fx('confirm',u.pos,src.id);u.lastThreat=src;u.escape=Math.max(u.escape,.58)}
 if(u.life>0)return
 u.dead=2.7;u.deaths++
 u.loss=src?'hit':cause;u.attacker=src?.name??null
 this.fx(u.loss==='sea'?'splash':'explosion',u.pos)
 if(src){src.score++;src.streak++}
 this.feed.unshift({source:src?.id??null,victim:u.id,text:(src?src.name+'   ▸   '+u.name:u.name+'   /   '+(cause==='sea'?'坠海':cause==='bridge'?'撞桥':'坠毁')),t:this.time,focus:src===this.me||u===this.me});this.feed.length=Math.min(this.feed.length,4)
 if(attacker){
 this.fx('kill',u.pos,src.id);attacker.award=1.85;attacker.victim=u.name
 attacker.combo=src.streak;attacker.bestCombo=Math.max(attacker.bestCombo,attacker.combo)
 }
 for(let b of this.shots)if(b.t===u)b.t=null
 if(this.duel){
 // A crash counts as a loss, but is not recorded as a weapon kill.
 this.winner=1-u.id
 this.over=this.winner===0?'狗斗胜利':'狗斗落败'
 return
 }
 if(src&&this.total(src)>=(this.limit??(this.team?20:10))){
 this.winner=src.side;this.over=src.side===0?'制霸晴海湾':this.team?'对方小队获胜':src.name+' 获胜'
 }
 }
 total(u){return this.units.reduce((a,b)=>a+(b.side===u.side?b.score:0),0)}
 salvoTargets(u){
 if(this.free||u.dead||u.salvoCD>0||mist(u.pos)>.4)return []
 return this.rivals(u).filter(v=>!v.immune&&this.distance(u,v)<1990&&
 v.pos.clone().sub(u.pos).normalize().dot(u.d)>.91&&mist(v.pos)<=.4&&!shadowed(u.pos,v.pos))
 .sort((a,b)=>this.distance(u,a)-this.distance(u,b)||a.id-b.id).slice(0,4)
 }
 fire(u,t,missile,salvo=false){
 let v=u.d.clone(),bot=!u.pilot;if(u.immune>0)u.immune=0
 if(!bot&&!missile)u.pilot.shotCount++
 if(salvo)v.lerp(t.pos.clone().sub(u.pos).normalize(),.55).normalize()
 else if(missile){u.ms=bot?11+this.r()*5-this.level*1.74:u.pilot.spec.cd;if(!bot)this.fx('launch',u.pos,u.id)}
 else{
 u.gun=bot?(.221-.027*this.level):.075;if(!this.unlimited){u.hot+=bot?.065:[.065,.084,.099][this.level];if(u.hot>=1)u.cool=1.55}
 if(t&&!t.dead){
 let to=t.pos.clone().sub(u.pos),dist=to.length(),dot=to.clone().normalize().dot(u.d)
 if(dot>(bot?.98:[.974,.987,.994][this.level])&&dist<(bot?1550:[1550,1040,805][this.level])){
 const ahead=gunLead(u,t)
 if(ahead)v=ahead.sub(u.pos).normalize()
 }}
 let s=bot?.035-.008*this.level:.004;v.x+=(this.r()-.5)*s;v.y+=(this.r()-.5)*s;v.normalize()
 if(!bot)this.fx('gun',u.pos,u.id)
 }
 this.shots.push({id:this.nextShot++,src:u,t:missile?t:null,pos:u.pos.clone().addScaledVector(u.d,10),d:v,m:missile,salvo,ttl:missile?5:1.45,speed:missile?365:940})
 }
 decoy(u){
 u.flare=u.pilot?5:14;this.fx('flare',u.pos)
 if(u.pilot&&this.shots.some(m=>m.t===u&&m.pos.distanceTo(u.pos)<=235)){
 u.pilot.clutch++;u.pilot.counter=1.65;u.flare=2.5
 u.energy=clamp(u.energy+.45,0,1)
 this.fx('clutch',u.pos,u.id)
 }
 for(let k of this.shots)if(k.t===u){
 k.t=null;k.ttl=.45;k.spoofed=u;k.d.y-=.36;k.d.normalize()
 if(u.pilot){u.pilot.evades++;u.pilot.spoof=.95;this.fx('evade',u.pos,u.id)}
 }
 }
 player(u,dt,k){
 const pilot=u.pilot
 if(k.q)this.select(u,true)
 pilot.manual-=dt;pilot.reacquire-=dt
 if(!k.follow)pilot.released=true
 if(pilot.dry&&pilot.assist>=.4&&pilot.released)pilot.dry=false
 const sticking=k.follow&&!pilot.dry&&pilot.target&&!pilot.target.dead
 if(!pilot.target||pilot.target.dead||(!sticking&&!k.q&&pilot.manual<=0&&pilot.reacquire<=0)){this.select(u);pilot.reacquire=.08}
 let t=pilot.target
 let brake=k.s
 if(u.energy<.01)u.heatLock=true
 else if(u.energy>.26||!k.shift)u.heatLock=false
 let cruise=this.race&&k.follow
 const boost=!!k.shift&&!cruise&&!u.heatLock&&!brake
 u.thrust=boost
 u.boostBlock=!k.shift?'':cruise?'guide':brake?'brake':u.heatLock?'empty':''
 u.boost=mix(u.boost,boost?1:0,dt*5.6);u.energy=clamp(u.energy+dt*(boost?-.235*pilot.spec.boost:.117),0,1)
 u.speed=mix(u.speed,cruise?136:(brake?92:boost?335:k.w?223:173)*pilot.spec.speed,dt*(brake?2.8:1.9))
 let x=clamp((k.x||0)+(k.right?1:0)-(k.left?1:0),-1,1)
 let y=clamp((k.y||0)+(k.up?1:0)-(k.down?1:0),-1,1)
 let twist=(k.d?1:0)-(k.a?1:0)
 if(twist)u.roll=wrap(u.roll-twist*4.85*dt);else u.roll*=Math.exp(-5.8*dt)
 const hardTurn=brake&&!k.follow&&Math.max(Math.abs(x),Math.abs(y))>=.75
 if(hardTurn&&!u.gRest&&u.energy>=.22){
 u.gBurst=.65;u.gRest=2.4;u.energy-=.2
 }
 if(!hardTurn)u.gBurst=0
 u.highG=u.gBurst>0
 let speed=(u.highG?1.62:1)*clamp(1.56+(173-u.speed)*.0045,1,1.98)*pilot.spec.turn
 pilot.tracking=!!(t&&k.follow&&!pilot.dry)
 if(pilot.tracking){
 pilot.assist=Math.max(0,pilot.assist-dt/this.helpTime)
 if(pilot.assist<=0){pilot.dry=true;pilot.released=false}
 }else pilot.assist=Math.min(1,pilot.assist+dt*.22)
 pilot.followHeld=k.follow
 if(pilot.tracking){
 const delta=t.pos.clone().sub(u.pos),D=delta.length()
 let [a,p]=aim(delta.addScaledVector(t.d,Math.min(.38,D*.00051)*t.speed))
 let dh=wrap(a-u.yaw)
 if(Math.abs(dh)>2.8&&Math.abs(u.turnSpeed)>.63)dh=Math.sign(u.turnSpeed)*Math.abs(dh)
 x=clamp(dh*1.94,-1,1)
 y=clamp((p-u.pitch)*2.44,-1,1)
 if(D<160&&Math.abs(dh)>.7)y=Math.max(y,.22)
 }
 if(cruise)[x,y]=this.race.steer(u)
 if(!cruise&&!pilot.tracking&&Math.abs(y)<.02)y=-u.pitch*.49
 const warning=this.lookAhead(u)
 pilot.pullUp=!this.race&&warning>3&&u.d.y<.08
 if(warning>0&&!cruise&&(pilot.tracking||y>=-.035)){
 y=Math.max(y,clamp(warning/48-u.pitch*.87,0,1))
 }
 // A spring-damped rate input keeps small corrections precise.
 u.turnSpeed=mix(u.turnSpeed,x,1-Math.exp(-dt*13))
 u.climbSpeed=mix(u.climbSpeed,y,1-Math.exp(-dt*14))
 u.bank=mix(u.bank,-u.turnSpeed*1.13,dt*6.1)
 u.yaw=wrap(u.yaw+(u.turnSpeed*speed/Math.max(.58,Math.cos(u.pitch))-.62*Math.sin(u.roll))*dt)
 u.pitch=clamp(u.pitch+dt*u.climbSpeed*speed*.88,-1.46,1.46)
 if(u.pos.y>1750)u.pitch=Math.min(u.pitch,1.46-(u.pos.y-1750)*.008)
 u.d.copy(face(u.yaw,u.pitch))
 if(this.race)return
 if(k.salvo){
 const targets=this.salvoTargets(u)
 if(targets.length){
 for(const v of targets)this.fire(u,v,true,true)
 u.salvoCD=11;this.fx('launch',u.pos,u.id)
 }
 }
 let prev=pilot.lock
 pilot.sight-=dt
 if(t&&pilot.sight<=0){
 pilot.sight=.07;pilot.blocked=shadowed(u.pos,t.pos)||mist(t.pos)>.4||mist(u.pos)>.4
 }
 if(t&&!pilot.blocked&&t.immune<=0&&this.distance(u,t)<1990&&t.pos.clone().sub(u.pos).normalize().dot(u.d)>.948){
 pilot.lock=Math.min(1,pilot.lock+dt*1.47)
 }else pilot.lock=Math.max(0,pilot.lock-3*dt)
 if(prev<1&&pilot.lock>=1)this.fx('lock',u.pos,u.id)
 if((k.fire||k.tapFire)&&u.gun<=0&&u.cool<=0)this.fire(u,pilot.blocked?null:t,false)
 if((k.missile||k.tapMissile)&&t&&pilot.lock>=1&&u.ms<=0){this.fire(u,t,true);pilot.lock=0}
 if(k.flare&&u.flare<=0)this.decoy(u)
 }
 lookAhead(u){
 let danger=-Infinity
 for(let k of [.1,.34,.6,.93,1.26]){
 let d=k*u.speed,x=u.pos.x+d*u.d.x,z=u.pos.z+d*u.d.z
 let height=land(x,z)
 if(Math.abs(z+600)<39&&x>-970&&x<1300&&u.pos.y>53)height=Math.max(height,86)
 if(Math.abs(z+600)<55&&Math.abs(Math.abs(x)-360)<36)height=Math.max(height,255)
 danger=Math.max(danger,height+(u.pilot?(height?24:9):66)-u.pos.y-u.d.y*d)
 }
 return danger
 }
  brain(u,dt){
 u.think-=dt;u.rethink-=dt;u.escape-=dt;u.breakTime-=dt
 if(u.think<=0||!u.enemy||u.enemy.dead){
 let list=this.rivals(u),best=Infinity;u.enemy=null
 for(let v of list){
 let to=v.pos.clone().sub(u.pos),d=to.length()*(1.21-.42*to.normalize().dot(u.d))*(.8+.45*this.r())
 if(v.immune>0)d+=500
 if(shadowed(u.pos,v.pos))d+=600
 if(v.lastThreat===u)d*=1.15
 if(d<best){best=d;u.enemy=v}
 }
 u.think=2.8+this.r()*2;u.rethink=0
 }
 const t=u.enemy,to=t?t.pos.clone().sub(u.pos):u.pos.clone().negate(),len=to.length(),dot=to.clone().normalize().dot(u.d)
 if(t)to.addScaledVector(t.d,Math.min(1.6,len*.0009)*t.speed)
 if(u.rethink<=0){
 u.rethink=.14
 u.sees=t&&t.immune<=0&&!shadowed(u.pos,t.pos)
 const m=this.shots.find(b=>b.t===u&&this.distance(b,u)<380)
 if(m){
 u.escape=.68+this.level*.23;u.lastThreat=m.src
 if(u.flare<=0&&this.distance(m,u)<256&&this.r()<.16+this.level*.057)this.decoy(u)
 }
 }
 if(len<140&&u.breakTime<-1.8){u.breakTime=1.1+this.r()*.76;u.breakSign=this.r()>.5?1:-1}
 to.y+=Math.sin(this.time*.72+u.id)*54
 let [h,p]=aim(to)
 if(u.breakTime>0){
 h=u.yaw+.24*u.breakSign;p=.26*u.breakSign
 }else if(u.escape>0){
 let s=u.id%2?1:-1
 h=u.yaw+s*.88;p=Math.sin(this.time+u.id)*.63
 }
 // In a duel the harder pilots offset their opening pass instead of flying straight into the reticle.
 if(this.duel&&this.level&&this.time<3.4+this.level*.65&&u.escape<=0){
 h+=this.flank*(.62+.19*this.level)
 p+=.18+this.level*.05
 }
 let danger=this.lookAhead(u)
 if(danger>0)p=Math.max(.125+danger/112,p)
 if(u.pos.y>940)p=-.45
 let err=wrap(h-u.yaw)
 u.yaw=wrap(u.yaw+turn(err,dt*(.64+.044*u.id+.14*this.level)))
 u.pitch=clamp(u.pitch+turn(p-u.pitch,(.64+.13*this.level)*dt),-1,1)
 u.bank=mix(u.bank,clamp(-err*2,-1.15,1.15),dt*4)
 u.boost=mix(u.boost,u.breakTime>0||u.escape>0?1:0,dt*3)
 u.speed=mix(u.speed,u.boost>.2?245:len<450?127:163+u.id*6,dt*1.2);u.d.copy(face(u.yaw,u.pitch))
 if(!t||!u.sees||u.breakTime>0||u.escape>0)return
 if(dot>.971&&len<965&&u.gun<=0&&u.cool<=0)this.fire(u,t,false)
 if(dot>.944&&len>345&&len<1530&&u.ms<=0)this.fire(u,t,true)
 }
 step(dt,keys){
  return this.stepSeats(dt,[keys])
 }
 stepSeats(dt,seats){
 if(this.over)return
 if(this.race){
 const race=this.race
 if(race.count>0){
 const old=Math.ceil(race.count)
 race.count=Math.max(0,race.count-dt)
 if(old!==Math.ceil(race.count))this.fx(race.count?'pulse':'gate',this.me.pos)
 return
 }
 if(seats[0].reset){race.reset();return}
 }
 this.time+=dt
 for(let u of this.units){
 const p=u.pilot
 if(p){
 p.flash=Math.max(0,p.flash-dt);p.hit-=dt;p.award-=dt;p.warning-=dt;p.spoof-=dt;p.counter-=dt
 p.incoming=false;p.closest=Infinity
 }
 if(u.dead>0){u.dead-=dt;if(u.dead<=0)this.spawn(u);continue}
 for(let key of ['immune','flare','salvoCD','gRest','gBurst','ms','gun','cool'])u[key]=Math.max(0,u[key]-dt)
 u.hot=Math.max(0,u.hot-dt*(u.cool>0?.75:.29))
 if(u.pilot)this.player(u,dt,seats[u.id]||{});else this.brain(u,dt)
 let r=Math.hypot(u.pos.x,u.pos.z)
 if(r>3600){
 let h=Math.atan2(-u.pos.x,u.pos.z)
 u.yaw+=turn(wrap(h-u.yaw),dt*3.7);u.d.copy(face(u.yaw,u.pitch))
 }
 u.pos.addScaledVector(u.d,u.speed*dt)
 if(crash(u.pos)){
 if(this.race){this.race.reset();continue}
 if(this.free||u.immune>0){u.pos.y=Math.max(land(u.pos.x,u.pos.z)+35,u.pos.y+18);u.pitch=.28}
 else{
 const {x,y,z}=u.pos
 const cause=bridge(x,y,z)?'bridge':land(x,z)>0?'land':'sea'
 this.damage(u,u.life,null,cause)
 if(this.over)return
 }
 }}
 if(this.race){this.race.update();return}

 for(let b of this.shots){
 b.ttl-=dt
 if(b.t&&mist(b.t.pos)>.51&&!b.t.dead){if(b.t.pilot)b.t.pilot.spoof=1;b.t=null;b.ttl=.46}
 if(b.t&&!b.t.dead){

 let v=b.t.pos.clone().sub(b.pos);v.addScaledVector(b.t.d,b.t.speed*Math.min(.5,v.length()/b.speed*.67)).normalize()
 let da=v.angleTo(b.d);b.d.lerp(v,Math.min(1,dt*2.72/(da+.0001))).normalize()
 }
 let dst=b.speed*dt
 for(let u of this.units){
 if(u.dead||u===b.spoofed||u.side===b.src.side||u.immune>0)continue
 let v=u.pos.clone().sub(b.pos)
 if(v.lengthSq()>6400)continue
 let sep=v.addScaledVector(b.d,-clamp(v.dot(b.d),0,dst)).length()
 const shooter=b.src.pilot
 if(sep<(b.m?27:shooter?[17,14,12][this.level]:10)){
 if(shooter&&!b.m)shooter.hits++
 const damage=shooter?Math.round((b.m?(b.salvo?65*.65:65):[14,12,11][this.level])*shooter.spec.gun)
                      :(b.m?34+5*this.level:5+this.level)
 if(b.m&&shooter)this.fx('detonate',u.pos,b.src.id)
 this.damage(u,damage,b.src);this.fx('spark',u.pos);b.ttl=0;if(this.duel&&this.over)return;break
 }}
 b.pos.addScaledVector(b.d,dst);if(b.pos.y<1||crash(b.pos))b.ttl=0
 }
 this.shots=this.shots.filter(b=>b.ttl>0)
 for(const b of this.shots)if(b.t?.pilot){
 const p=b.t.pilot,v=b.pos.clone().sub(b.t.pos),distance=v.length()
 p.incoming=true
 if(distance<p.closest){p.closest=distance;p.bearing=wrap(Math.atan2(v.x,-v.z)-b.t.yaw)}
 }
 }
}
