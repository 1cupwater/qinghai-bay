// Node checks for deterministic flight, AI and cooldown invariants, independent of rendering.
const assert=require('node:assert/strict'),{buildSync}=require('esbuild')
const code=buildSync({stdin:{contents:"export * from './airspace.js';export * from './sim.js';export * from './common.js'",resolveDir:__dirname},platform:'node',write:false,bundle:true}).outputFiles[0].text
let lib={};new Function('module',code)(lib)
const {Battle,shadowed,solid,V,mist,ground,addStructure,surface}=lib.exports
const idle={x:0,y:0}
function run(b,s,k=idle){for(let i=0;i<s*100;i++)b.step(.01,k)}
// Bridge deck, centre gap and towers.
assert(solid(V(30,75,-601)))
assert(!solid(V(30,37,-600)))
assert(solid(V(360,144,-614)))
assert(!solid(V(360,144,-600)))
assert(shadowed(V(-450,20,520),V(-450,20,-400)))
assert(!shadowed(V(-450,130,520),V(-450,130,-400)))
assert(mist(V(0,1160,-360))>.9)
assert(shadowed(V(0,1160,890),V(0,1160,-1540)))
assert(!shadowed(V(0,1160,890),V(0,1160,-1540),false))
addStructure(66,63,10,10,185);assert.equal(surface(62,69),185)
let b=new Battle('solo',()=>{}),u=b.me
run(b,.2,{x:1,y:1});assert(u.yaw>0&&u.pitch>0&&u.bank<0)
run(b,.9);assert(Math.abs(u.bank)<.1)
run(b,.15,{a:true});assert(u.roll>.5);run(b,.9);assert(Math.abs(u.roll)<.05)
b=new Battle('solo',()=>{});u=b.me
run(b,4.01,{follow:true});assert.ok(b.local.dry)
run(b,2.2);assert(!b.local.dry)
b=new Battle('solo',()=>{});u=b.me;run(b,.79);assert.equal(b.local.lock,1)
run(b,.01,{missile:true});assert(u.ms>0&&b.shots.some(p=>p.m&&p.src===u))
let t=b.units[1];b.fire(t,u,true);b.decoy(u);assert(!b.shots.some(p=>p.t===u));assert.equal(b.local.evades,1)
b.damage(u,105,t);assert(u.dead>0);run(b,2.9);assert(u.life===100&&u.immune>0)
b=new Battle('team',()=>{});u=b.me;run(b,.18,{fire:true});assert(b.local.shotCount>1)
for(let i of [1,3,5,7])b.units[i].dead=2
run(b,.12);assert(!b.local.target)
b=new Battle('solo',()=>{});b.units[7].score=9;b.damage(b.me,200,b.units[7]);assert(b.over.includes(b.units[7].name));const f=b.time;run(b,1);assert.equal(b.time,f)
for(let l of [0,1,2]){
 let b=new Battle('solo',()=>{},2813,l)
 for(let j=0;j<36000&&!b.over;j++){
 let k=j%850<440
 b.step(.01,{follow:k,fire:k,missile:true,flare:b.local.incoming,shift:!k,a:j%1400<60})
 for(let v of b.units)assert(Number.isFinite(v.pos.length())&&Math.abs(v.d.length()-1)<1e-5)
 }
 console.log(['easy','standard','ace'][l],Math.round(b.time),b.over,b.units.map(v=>v.score).join('/'))
 assert(b.over)
}
console.log('islands, cover, cloud banks, assist, fire, respawn, friendly filter, terminal state OK')

// A late flare breaks multiple locks but can only refund energy once.
{
 const b=new Battle('solo',()=>{}),u=b.me,t=b.local.target
 u.energy=.12
 b.fire(t,u,true);b.fire(t,u,true)
 for (const m of b.shots)m.pos.copy(u.pos).add(V(0,0,182))
 run(b,.01);assert.ok(b.local.incoming&&b.local.closest<235)
 run(b,.01,{flare:true})
 assert.equal(b.local.clutch,1);assert.equal(b.local.evades,2);assert.ok(!b.local.incoming)
 assert.ok(u.energy>.57&&u.energy<.58&&u.flare===2.5)
 const heavy=new Battle('solo',()=>{},4,1,2)
 heavy.me.pos.y=-1;run(heavy,.01);assert.ok(heavy.me.dead)
 console.log('close defense, cooldown, terrain impact OK')
}

// Regression checks for distinct collision outcomes, score, revival and lead marker.
for(const [cause,point] of [['sea',[0,1,870]],['bridge',[90,73,-599]],['land',[1260,200,350]]]){
 const logged=[],b=new Battle('solo',name=>logged.push(name)),p=b.me
 p.pos.set(...point)
 run(b,.01)
 assert.equal(p.loss,cause)
 assert.equal(p.deaths,1)
 assert.equal(p.score,0)
 assert(logged.includes(cause==='sea'?'splash':'explosion'))
 run(b,2.74);assert(!p.dead&&p.immune>0&&p.loss===null)
}
{
 const b=new Battle('solo',()=>{}),a=b.me,t=b.units[1]
 a.pos.set(0,150,0);t.pos.set(0,150,-520);t.d.set(1,0,0);t.speed=187
 const impact=lib.exports.gunLead(a,t)
 assert(Math.abs(impact.x/t.speed-impact.distanceTo(a.pos)/940)<1e-8)
 t.pos.z=-2800;assert.equal(lib.exports.gunLead(a,t),null)
 b.damage(a,100,t);assert.equal(a.loss,'hit');assert.equal(a.attacker,t.name);assert.equal(t.score,1)
 const free=new Battle('free',()=>{})
 free.me.pos.y=1;run(free,.01)
 assert(!free.me.dead&&free.me.pos.y>30)
 const race=new Battle('race',()=>{})
 race.race.count=0;race.me.pos.y=1;run(race,.01)
 assert.equal(race.race.penalty,2);assert(!race.me.dead)
}
console.log('Splash, bridge, land, attacker, free recovery, race penalty and lead checks OK')
