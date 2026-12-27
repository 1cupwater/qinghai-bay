import assert from 'node:assert/strict'
import {FlightSession,inputFrame} from './session.js'
import {skyPhase,order} from './weather.js'

const s=new FlightSession(), b=s.battle, u=b.me
for(const v of b.units){
 v.pos.set(0,1400,-v.id*150)
 v.d.set(0,0,-1);v.pitch=v.yaw=0
}
b.units[1].side=u.side
b.units[2].immune=1
assert.deepEqual(b.salvoTargets(u).map(v=>v.id),[3,4,5,6])
s.submit(0,inputFrame(1,{salvo:true}))
s.submit(0,inputFrame(2,{}))
s.step()
assert.equal(b.shots.filter(m=>m.salvo).length,4)
assert.equal(u.ms,0)
assert.equal(u.salvoCD,11)
assert.deepEqual(b.salvoTargets(u),[])
const turn=(energy,brake=true)=>{
 const s=new FlightSession({mode:'free'}),u=s.battle.me
 u.energy=energy;u.pos.set(0,1300,0);u.yaw=0
 for(let i=0;i<20;i++){
 s.submit(0,inputFrame(i,{s:brake,right:true}));s.step()
 }
 return u
}
const fast=turn(1),slow=turn(.05)
assert.ok(fast.highG&&fast.energy<.85&&!slow.highG&&!turn(1,false).highG)
assert.ok(Math.abs(fast.yaw)>1.5*Math.abs(slow.yaw))
assert.deepEqual([0,45,90,135,180].map(t=>order[skyPhase(4,t)]),[2,0,1,3,2])
for(let i=0;i<4;i++)assert.equal(order[skyPhase(i,70)],i)
console.log('Salvo, high-G and daylight checks passed')
// Bundle with the same module loader as the game, omitting audio bytes.
import {buildSync} from 'esbuild'
const bundle=buildSync({entryPoints:['bindings.js'],bundle:true,write:false,format:'esm',loader:{'.mp3':'empty'}})
const url='data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64')
Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null},writable:true,configurable:true})
const {prefs}=await import(url)
const legacy=structuredClone(prefs)
delete legacy.map.Salvo
legacy.map.KeyJ=['KeyU','Mouse0']
globalThis.localStorage={getItem:()=>JSON.stringify(legacy)}
const migrated=(await import(url+'#legacy')).prefs
assert.deepEqual(migrated.map.KeyJ,legacy.map.KeyJ)
assert.deepEqual(prefs.map.Salvo,['KeyU','Mouse1'])
assert.ok(!Object.values(migrated.map).flat().includes('KeyF'))
assert.equal(new Set(Object.values(migrated.map).flat()).size,Object.values(migrated.map).flat().length)

