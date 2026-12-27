import {V,aim,face,wrap,clamp} from './common.js'
import {fleet} from './fleet.js'
// Radius in metres. Forward order defines each gate's plane.
export const courses=[
 {name:'灯塔环线',target:34,start:[0,132,1030],gates:[
 [0,132,490,90],[59,133,-60,86],[76,167,-600,72],[-116,231,-1190,81],[-650,306,-1450,87],
 [-1200,344,-1320,86],[-1500,238,-775,88],[-1230,164,-230,82],[-930,135,300,75],
 [-752,94,910,76],[-406,131,1545,78],[134,161,1655,81],[345,155,1200,78],[210,115,668,89]
 ]},
 {name:'桥下疾风',target:47,start:[90,94,1030],gates:[
 [90,78,526,67],[90,46,-110,40],[90,35,-600,26],[80,90,-1080,56],[340,209,-1565,71],
 [910,380,-1850,75],[1520,504,-1420,72],[2000,765,-790,82],[2230,750,-100,79],
 [1850,490,531,83],[1350,425,900,72],[963,261,1410,66],[518,171,1695,77],
 [0,121,1880,76],[-610,165,1510,75],[-712,75,970,60],[-512,132,395,65],[-90,69,26,43],[-90,35,-600,26]
 ]}
]
export function stamp(value){
 let cs=Math.round(value*100)
 return [Math.floor(cs/6000),Math.floor(cs/100)%60,cs%100].map(v=>String(v).padStart(2,'0')).join(':').replace(/:(\d\d)$/,'.$1')
}
const fallback=new Map()
export function bestRun(index){
 let key='dusk.circuit.v2.'+index
 const recent=fallback.get(key)
 try{
 let r=JSON.parse(window.localStorage.getItem(key))
 if(r&&Number.isFinite(r.time)&&r.time>0&&Number.isInteger(r.plane)&&fleet[r.plane]&&
 Array.isArray(r.splits)&&r.splits.length===courses[index].gates.length&&r.splits.every(Number.isFinite)&&
 Array.isArray(r.frames)&&r.frames.length&&r.frames.length<=9000&&r.frames.every(f=>Array.isArray(f)&&f.length===7&&f.every(Number.isFinite))){
 return recent&&recent.time<r.time?recent:{...r,saved:true}
 }
 }catch{}
 return recent||null
}
export class Race{
 constructor(b,index){
 this.route=courses[index];this.index=index;this.b=b
 this.best=bestRun(index);this.penalty=0;this.resets=0;this.current=0;this.perfect=0
 this.frames=[];this.splits=[];this.cursor=0;this.msg='';this.messageEnd=-1;this.showGhost=true;this.gap=null
 this.start=V(...this.route.start)
 let last=this.start
 this.gates=this.route.gates.map(([x,y,z,r])=>{
 let pos=V(x,y,z),n=pos.clone().sub(last).normalize()
 last=pos;return {pos,n,r}
 })
 this.count=2.4;this.place()
 }
 get gate(){return this.gates[this.current]}
 get elapsed(){return this.b.time+this.penalty}
 place(){
 let u=this.b.me,g=this.gate
 u.pos.copy(this.current?this.gates[this.current-1].pos:this.start)
 u.d.copy(g.n);[u.yaw,u.pitch]=aim(u.d);u.bank=u.roll=u.climbSpeed=u.turnSpeed=0;u.speed=155
 this.prev=u.pos.clone()
 }
 reset(){
 if(this.count>0||this.b.over)return
 this.place();this.resets++;this.penalty+=2;this.note('返回上一门   +2.00 s')
 this.b.fx('reset',this.b.me.pos);this.b.local.flash=.25
 }
 note(s){this.msg=s;this.messageEnd=this.b.time+1.02}
 // Hold R to see the route at a capped speed. Manual turns allow a faster line.
 steer(u){
 const diff=this.gate.pos.clone().sub(u.pos)
 let [h,p]=aim(diff),sign=wrap(h-u.yaw)
 if(Math.abs(sign)>2.8&&Math.abs(u.turnSpeed)>.66)sign=Math.sign(u.turnSpeed)*Math.abs(sign)
 return [clamp(sign*3.15,-1,1),clamp((p-u.pitch)*3.2,-1,1)]
 }
 record(){
 let u=this.b.me
 if(this.frames.length>=9000||this.frames.length&&this.elapsed-this.frames[this.frames.length-1][0]<.075)return
 this.frames.push([+this.elapsed.toFixed(3),...u.pos.toArray().map(Math.round),...[u.yaw,u.pitch,u.bank+u.roll].map(n=>+n.toFixed(3))])
 }
 update(){
 let {me:u,fx}=this.b,g=this.gate
 this.record()
 let d0=this.prev.clone().sub(g.pos).dot(g.n),d1=u.pos.clone().sub(g.pos).dot(g.n)
 if(d0<0&&d1>=0){
 const d=this.prev.clone().lerp(u.pos,-d0/(d1-d0)).distanceTo(g.pos)
 if(d<=g.r){
 this.current++;this.splits.push(this.elapsed)
 if(this.best&&this.best.splits.length>=this.current)this.gap=this.elapsed-this.best.splits[this.current-1]
 let center=d<=g.r*.39
 if(center)this.perfect++
 u.energy=Math.min(1,u.energy+(center?.39:.13))
 this.note(center?'精准穿越　加力 +39%':'通过　加力 +13%')
 fx(center?'perfect':'gate',g.pos)
 if(!this.gate){
 this.b.over='抵达终点'
 this.newRecord=!this.best||this.elapsed<this.best.time
 this.saved=this.best?.saved??true
 if(this.newRecord){
 let rec={time:this.elapsed,plane:this.b.plane,frames:this.frames,splits:this.splits}
 let key='dusk.circuit.v2.'+this.index
 try{window.localStorage.setItem(key,JSON.stringify(rec));this.saved=true}catch{this.saved=false}
 fallback.set(key,{...rec,saved:this.saved})
 }
 fx('finish',g.pos)
 }
 }else{this.reset();return}
 }
 if(d1<-1700&&this.gate===g){this.reset();return}
 this.prev.copy(u.pos)
 }
 ghost(){
 const frames=this.best?.frames
 if(!frames?.length||!this.showGhost||this.elapsed>frames[frames.length-1][0])return null
 while(this.cursor<frames.length-2&&frames[this.cursor+1][0]<this.elapsed)this.cursor++
 let a=frames[this.cursor],b=frames[this.cursor+1]||a
 let f=clamp((this.elapsed-a[0])/Math.max(.001,b[0]-a[0]),0,1)
 return a.map((v,i)=>v+f*(i>3?wrap(b[i]-v):b[i]-v))
 }
}
