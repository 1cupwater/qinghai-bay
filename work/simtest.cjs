const {buildSync}=require('esbuild'),assert=require('node:assert/strict')
const code=buildSync({entryPoints:['sim.js'],bundle:true,platform:'node',write:false,loader:{'.png':'empty'}}).outputFiles[0].text
let lib={};new Function('module',code)(lib);let {Battle}=lib.exports
for(let mode of ['solo','team','free']){
 let b=new Battle(mode,()=>{}),u=b.me
 for(let i=0;i<36000&&!b.over;i++){
 let t=b.local.target
 let k={x:0,y:0,fire:true,missile:true,flare:b.local.incoming}
 if(t&&!u.dead){
 let d=t.pos.clone().sub(u.pos), h=Math.atan2(d.x,-d.z)-u.yaw, p=Math.atan2(d.y,Math.hypot(d.x,d.z))-u.pitch
 k.x=2*Math.atan2(Math.sin(h),Math.cos(h));k.y=2*p
 }
 b.step(.01,k)
 for(let a of b.units)assert.ok(Number.isFinite(a.pos.x+a.pos.y+a.pos.z))
 }
 console.log(mode,b.time,b.over,b.units.map(a=>a.score+'/'+a.deaths))
 if(mode!=='free')assert.ok(b.over)
}
let b=new Battle('solo',()=>{});b.damage(b.me,100,b.local.target);for(let i=0;i<280;i++)b.step(.01,{x:0,y:0});assert.equal(b.me.life,100)
console.log('respawn OK')
