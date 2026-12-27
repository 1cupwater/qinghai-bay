import {Battle} from './sim.js'
import {fleet} from './fleet.js'
import {courses} from './race.js'

// This module intentionally has no transport, browser, clock or rendering dependency.
export const PROTOCOL=1, STEP=.01
const held=['w','s','shift','a','d','left','right','up','down','follow','fire','missile']
const edges=['q','flare','reset','tapFire','tapMissile','salvo']
const validIndex=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
const fields=[...held,...edges]
const empty=()=>({x:0,y:0})
const axis=v=>Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0

// The host assigns seats. A packet describes intentions only, never world state.
export function inputFrame(seq,controls){
 const keys={x:axis(controls.x),y:axis(controls.y)}
 for(const key of fields)if(controls[key]===true)keys[key]=true
 return {v:PROTOCOL,seq,keys}
}

export class FlightSession {
 constructor({mode='solo',planes=[0],capacity=mode==='duel'?2:8,level=1,seed=407,route=0,unlimited=false,teamSizes=null}={},effect=()=>{}){
  const single=mode==='free'||mode==='race'
  const validTeamSizes=mode==='team'&&teamSizes!=null?
   Array.isArray(teamSizes)&&teamSizes.length===2&&Number.isInteger(teamSizes[0])&&Number.isInteger(teamSizes[1])&&
   teamSizes[0]>=1&&teamSizes[1]>=1&&teamSizes[0]+teamSizes[1]<=8
   :teamSizes==null
  const resolvedCapacity=mode==='team'&&teamSizes!=null&&validTeamSizes?teamSizes[0]+teamSizes[1]:capacity
  if(!['solo','team','race','free','duel'].includes(mode)||!validIndex(level,3)||
     !validIndex(route,courses.length)||!Number.isSafeInteger(seed)||!validTeamSizes||
     !(mode==='duel'?resolvedCapacity===2:mode==='team'&&teamSizes!=null?(resolvedCapacity>=2&&resolvedCapacity<=8):(resolvedCapacity===8||resolvedCapacity===2&&mode==='solo'))||
     !Array.isArray(planes)||!planes.length||planes.length>(single?1:resolvedCapacity)||
     !Array.from(planes).every(p=>validIndex(p,fleet.length)))throw new TypeError('Invalid match settings')
  this.tick=0
  this.accumulator=0
  this.seed=seed
  this.seats=planes.map(()=>({received:-1,ack:-1,at:0,keys:empty()}))
  this.battle=new Battle(mode,effect,seed,level,planes[0],route,planes,resolvedCapacity,unlimited,teamSizes)
 }
 submit(seat,frame){
  if(!validIndex(seat,this.seats.length)||this.battle.over||frame?.v!==PROTOCOL||
     !Number.isSafeInteger(frame.seq)||frame.seq<0||!frame.keys||
     typeof frame.keys!=='object'||Array.isArray(frame.keys))return false
  const s=this.seats[seat]
  if(frame.seq<=s.received)return false
  const {keys}=inputFrame(frame.seq,frame.keys)
  // A quick tap must survive a newer frame arriving before the next simulation tick.
  for(const key of edges)if(s.keys[key])keys[key]=true
  s.received=frame.seq;s.at=this.tick;s.keys=keys
  return true
 }
 clear(seat){
  if(validIndex(seat,this.seats.length))this.seats[seat].keys=empty()
 }
 step(){
  if(this.battle.over)return false
  const inputs=this.seats.map(s=>{
   if(this.tick-s.at===25)s.keys=empty()
   s.ack=s.received
   return s.keys
  })
  this.battle.stepSeats(STEP,inputs)
  for(const k of inputs)for(const key of edges)k[key]=false
  this.tick++
  return true
 }
 advance(seconds){
  if(this.battle.over||!Number.isFinite(seconds)||seconds<=0)return
  this.accumulator+=Math.min(seconds,.25)
  while(this.accumulator+1e-10>=STEP&&this.step())this.accumulator-=STEP
 }
 // Explicit wire format: no circular references, live vectors, HTML or callbacks.
 snapshot(seat){
  if(!validIndex(seat,this.seats.length))throw new RangeError('Unknown seat')
  const b=this.battle,p=b.units[seat].pilot
  const units=b.units.map(u=>({
   id:u.id,team:u.side,plane:u.pilot?.plane??null,name:u.name,
   pos:u.pos.toArray(),yaw:u.yaw,pitch:u.pitch,bank:u.bank,roll:u.roll,
   highG:u.highG,salvoCD:u.salvoCD,speed:u.speed,boost:u.boost,life:u.life,maxLife:u.maxLife,dead:u.dead,immune:u.immune,
   score:u.score,deaths:u.deaths
  }))
  const shots=b.shots.map(m=>({id:m.id,source:m.src.id,target:m.t?.id??null,
   pos:m.pos.toArray(),dir:m.d.toArray(),missile:m.m,speed:m.speed,ttl:m.ttl}))
  const u=b.units[seat]
  const self={id:seat,ack:this.seats[seat].ack,target:p.target?.id??null,
   lock:p.lock,blocked:p.blocked,assist:p.assist,dry:p.dry,tracking:p.tracking,
   energy:u.energy,hot:u.hot,cool:u.cool,ms:u.ms,flare:u.flare,heatLock:u.heatLock,
   threat:p.threat?.id??null,incoming:p.incoming?{distance:p.closest,bearing:p.bearing}:null,
   hits:p.hits,shotCount:p.shotCount,evades:p.evades,clutch:p.clutch,bestCombo:p.bestCombo}
  return {v:PROTOCOL,tick:this.tick,time:b.time,mode:b.mode,level:b.level,unlimited:b.unlimited,
   seed:this.seed,winner:b.winner,teamSizes:b.teamSizes,units,shots,self,
   feed:b.feed.map(({source,victim,t})=>({source,victim,t}))}
 }
}
