const {buildSync}=require('esbuild'),assert=require('node:assert/strict')
const code=buildSync({stdin:{contents:"export * from './sim.js';export * from './race.js';export * from './common.js';",resolveDir:__dirname},platform:'node',write:false,bundle:true}).outputFiles[0].text
let lib={};new Function('module',code)(lib)
const {Battle,courses,stamp,aim,wrap,clamp}=lib.exports
for(let [i,route] of courses.entries()){
 for(let j=0;j<3;j++){
 let result=[]
 for(let maxboost of [185,240,290,335]){
 let b=new Battle('race',()=>{},3,1,j,i),r=b.race,u=b.me
 for(let t=0;t<11000&&!b.over;t++){
 const v=r.gate.pos.clone().sub(u.pos),distance=v.length(),[h,p]=aim(v)
 let e=wrap(h-u.yaw),a=p-u.pitch
 let turn=Math.max(Math.abs(e),Math.abs(a))
 let x=clamp(e*3,-1,1),y=clamp(a*3.2,-1,1)
 let shift=turn<.15&&u.speed<maxboost&&u.energy>.06
 b.step(.01,{x,y,shift,w:true,s:turn>.40})
 if(r.resets>=2)break
 }
 result.push([maxboost,r.current,r.resets,b.over?stamp(r.elapsed):'miss'])
 }
 console.log(i,j,result)
 }
}
