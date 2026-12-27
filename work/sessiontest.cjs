const {buildSync}=require('esbuild'),assert=require('node:assert/strict')
const bundle=buildSync({stdin:{contents:"export * from './session.js'; export * from './airspace.js'",resolveDir:__dirname},platform:'node',bundle:true,write:false}).outputFiles[0].text
const lib={};new Function('module',bundle)(lib)
const {FlightSession,inputFrame,houses,beacons,roof,ground}=lib.exports
const wire=data=>JSON.parse(JSON.stringify(data))
const duel={mode:'duel',capacity:2,planes:[0,2],level:0,seed:102}
assert(houses.length>100)
for(const h of houses)assert(roof(h.x,h.z)>=h.y+h.peak)
for(const [x,z] of beacons)assert(roof(x,z)>=ground(x,z)+50)
console.log('Headless map:',houses.length,'houses,',beacons.length,'beacons')
for(const options of [{planes:[]},{planes:[0,4]},{planes:[0,1,2],capacity:2},{planes:[0,1],mode:'race'},{capacity:2,mode:'team'},{mode:'bad'}])
 assert.throws(()=>new FlightSession(options))

{
 const room=new FlightSession(duel)
 assert.throws(()=>room.snapshot(2))
 assert(!room.submit(2,inputFrame(1,{})))
 assert(!room.submit(0,{v:3,seq:2,keys:{}}))
 const frame=inputFrame(3,{x:1000,y:NaN,fire:true,shift:true})
 assert.equal(frame.keys.x,1);assert.equal(frame.keys.y,0)
 frame.keys.score=99;frame.keys.life=20;frame.keys.pos=[0,0,0];frame.seat=1
 assert(room.submit(0,frame))
 frame.keys.fire=false
 assert(!room.submit(0,frame))
 assert(!room.submit(0,inputFrame(2,{})))
 assert(room.submit(1,inputFrame(1,{s:true,flare:true})))
 assert(room.submit(1,inputFrame(2,{s:true})))
 assert.equal(room.snapshot(1).self.ack,-1)
 room.advance(.2)
 const first=room.snapshot(0),other=room.snapshot(1)
 assert.deepEqual(first.units,other.units)
 assert.equal(other.self.ack,2);assert.equal(first.self.ack,3)
 assert.equal(first.units[0].life,100);assert.equal(other.units[1].life,138)
 assert.equal(first.units[0].score,0);assert(first.units[0].speed>first.units[1].speed)
 assert(first.self.shotCount>0);assert.equal(other.self.shotCount,0)
 assert(other.self.flare>4.7);assert.equal(first.self.flare,0)
 assert.equal(first.self.target,1);assert.equal(other.self.target,0)
 assert.deepEqual(wire(first),first)
 first.units[0].pos[0]=99999;assert.notEqual(room.snapshot(0).units[0].pos[0],99999)
 room.advance(.1)
 const shots=room.snapshot(0).self.shotCount
 room.advance(.25)
 assert.equal(room.snapshot(0).self.shotCount,shots)
}
{
 // Test all eight seats, with an identical command stream but different frame grouping.
 const options={mode:'team',planes:[0,1,2,1,0,2,1,2],seed:214}
 const a=new FlightSession(options),b=new FlightSession(options)
 for(let n=0;n<250;n++){
  for(let id=0;id<8;id++){
   const cmd=inputFrame(n,{x:Math.sin(n/10+id),fire:true,missile:true,follow:n%76<46,flare:n%47===1})
   a.submit(id,cmd);b.submit(id,wire(cmd))
  }
  a.advance(.05);b.advance(.007);b.advance(.043)
 }
 for(let i=0;i<8;i++){
  const f=a.snapshot(i)
  assert.equal(f.tick,1250)
  assert.deepEqual(f,wire(b.snapshot(i)))
  assert(f.self.shotCount>0)
  if(f.self.target!=null)assert.notEqual(f.units[f.self.target].team,f.units[i].team)
 }
 const mixed=new FlightSession({mode:'team',planes:[2,0]})
 assert.equal(mixed.snapshot(0).units.filter(u=>u.plane===null).length,6)
 assert(!mixed.submit(2,inputFrame(0,{fire:true})))
 console.log('8 seats, deterministic frames, input filtering, expiry and team selection OK')
}
{
 const room=new FlightSession(duel)
 // The second player must be able to win via controls alone.
 for(let seq=1;seq<9000&&room.battle.winner===null;seq++){
  room.submit(0,wire(inputFrame(seq,{w:true,x:.14})))
  room.submit(1,wire(inputFrame(seq,{follow:true,fire:true,missile:true})))
  room.advance(.05)
 }
 const result=room.snapshot(1)
 console.log('Duel:',result.winner,result.units.map(u=>u.score),Math.round(result.time),'seconds')
 assert.equal(result.winner,1)
 assert.equal(result.units[1].score,1)
 assert.equal(result.units[0].score,0)
 assert(result.self.hits>0)
 assert(!room.submit(1,inputFrame(10000,{fire:true})))
 room.advance(.1);assert.deepEqual(result,room.snapshot(1))
}

// Mouse press and release can both occur between fixed steps.
{
 const match=new FlightSession({mode:'solo'})
 match.submit(0,inputFrame(1,{tapFire:true}))
 match.advance(.003)
 match.submit(0,inputFrame(2,{}))
 match.advance(.12)
 assert.equal(match.snapshot(0).self.shotCount,1)
 const x=new FlightSession({mode:'solo'})
 for(let j=0;j<8;j++)x.advance(.10)
 assert.equal(x.snapshot(0).self.lock,1)
 x.submit(0,inputFrame(0,{tapMissile:true}))
 x.submit(0,inputFrame(1,{}))
 x.step()
 assert(x.snapshot(0).shots.some(m=>m.missile&&m.source===0))
 console.log('Fast mouse press/release and one-shot missile OK')
}
