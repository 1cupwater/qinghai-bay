const {buildSync}=require('esbuild'),assert=require('node:assert/strict')
const code=buildSync({stdin:{contents:"export * from './sim.js';export * from './race.js';export * from './common.js';export * from './airspace.js'",resolveDir:__dirname},platform:'node',write:false,bundle:true}).outputFiles[0].text
let lib={};new Function('module',code)(lib)
const {Battle,courses,stamp,ground,solid}=lib.exports
let failed=0
assert.equal(stamp(123.43),'02:03.43')
for(let [i,route] of courses.entries()){
for(let j=0;j<3;j++){
 let b=new Battle('race',()=>{},3,1,j,i),r=b.race
 for(let t=0;t<14000&&!b.over;t++){
 b.step(.01,{follow:true})
 if(r.resets>=2){console.log('failed gate',r.current+1,'near',b.me.pos);failed++;break}
 }
 console.log(j,route.name,b.over,stamp(r.elapsed),r.current,r.perfect,r.resets)
 if(!b.over||r.resets>0)failed++
}
let test=new Battle('race',()=>{},3,1,0,i)
assert(test.race.ghost());test.race.count=0;test.race.reset()
assert.equal(test.race.penalty,2)
assert.equal(test.race.resets,1)
}
assert.equal(failed,0)

// Browser can allow reads but refuse writes. Prefer a faster run still held in memory.
{
 const saved=lib.exports.bestRun(0)
 const old={...saved,time:saved.time+30}
 global.window={localStorage:{getItem:()=>JSON.stringify(old),setItem:()=>{throw Error('full')}}}
 assert.equal(lib.exports.bestRun(0).time,saved.time)
 assert.equal(lib.exports.bestRun(0).saved,false)
 global.window.localStorage.getItem=()=>JSON.stringify({...old,plane:37,time:1})
 assert.equal(lib.exports.bestRun(0).time,saved.time)
 delete global.window
 console.log('Stored run validation and memory fallback OK')
}
