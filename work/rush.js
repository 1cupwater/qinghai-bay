import * as T from 'three'
import {V,clamp,mix,tau,rng,glow} from './common.js'

// Visual-only dynamics: no changes to projectile tests, steering or the simulation RNG.
export function lens(){
 let speed=0,afterburn=0,surge=0,wasOn=false
 return {
 reset(){speed=afterburn=surge=0;wasOn=false},
 step(u,dt,throttle,boost,amount,ignite){
 const ratio=u.speed/u.pilot.spec.speed
 const cruise=clamp((ratio-173)/50,0,1)
 const on=boost&&!u.dead
 if(on&&!wasOn&&u.boost<.65){surge=1;ignite()}
 wasOn=on
 speed=mix(speed,throttle?Math.max(cruise,.77):cruise,1-Math.exp(-dt*9))
 afterburn=mix(afterburn,on?1:0,1-Math.exp(-dt*(on?18:6)))
 surge*=Math.exp(-dt*3.9)
 const acceleration=afterburn*(1+surge*.81)
 const spread=(speed*5.2+acceleration*16.8+Math.max(0,ratio-223)*.013)*amount
 return {spread,intensity:amount*(.16*speed+1.02*acceleration+(u.highG?.65:0)),dolly:amount*(.42*speed+1.48*acceleration)}
 }
 }
}
const random=rng(83157)
const slipstream=Array.from({length:158},()=>{
 const angle=random()*tau,dx=Math.cos(angle),dy=Math.sin(angle),m=Math.max(Math.abs(dx),Math.abs(dy))
 return [dx/m,dy/m,random(),1.25+random()*1.8,.4+random()*.6]
})
export function wind(g,w,h,time,intensity,turn,pitch){
 if(intensity<.05)return
 const v=Math.min(1.24,intensity)
 g.save()
 g.translate(w*(.5+.09*turn),h*(.49-.055*pitch))
 g.scale(w*.5,h*.5)
 const halo=g.createRadialGradient(0,0,.62,0,0,1.45)
 halo.addColorStop(0,'rgba(6,26,63,0)');halo.addColorStop(.58,'rgba(6,43,96,.21)');halo.addColorStop(.8,'rgba(31,154,225,.28)');halo.addColorStop(1,'rgba(82,222,255,.52)')
 g.globalAlpha=v;g.fillStyle=halo;g.fillRect(-1.4,-1.4,2.8,2.8)
 g.globalCompositeOperation='lighter'
 for(const [x,y,phase,speed,weight] of slipstream){
 const p=(time*speed+phase)%1,r=.54+p*.82
 if(p>.9)continue
 const length=(.055+.27*v)*p*weight+.029
 const a=weight*v*Math.min(1,p*3.2)*.84
 g.globalAlpha=a;g.fillStyle=weight>.82?'#ffebc7':'#82dcff'
 const half=.0036*weight
 g.beginPath();g.moveTo(x*(r-length),y*(r-length));g.lineTo(x*r-y*half,y*r+x*half)
 g.lineTo(x*r+y*half,y*r-x*half);g.closePath();g.fill()
 }
 g.restore()
}

// Wing-mounted rounds visually converge on the simulated trajectory over the first few metres.
const casing=new T.CylinderGeometry(.19,.19,3.4,8).rotateX(Math.PI/2)
const tip=new T.ConeGeometry(.2,.88,8).rotateX(Math.PI/2)
const fin=new T.BoxGeometry(.09,1.06,.65)
const paint=new T.MeshBasicMaterial({color:0xf4e9cf}),trim=new T.MeshBasicMaterial({color:0xf44e24})
const jetFlame=glow(0xff7625,5,.98),hotCore=glow(0xfff5bc,2,.96)
export function rocket(){
 const model=new T.Group()
 function add(geo,mat,z,angle=0){
 const o=new T.Mesh(geo,mat);o.position.z=z;o.rotation.z=angle;model.add(o)
 }
 add(casing,paint,0);add(tip,trim,2.1);add(fin,trim,-1.22);add(fin,trim,-1.22,Math.PI/2)
 const plume=jetFlame.clone(),core=hotCore.clone()
 plume.position.z=-2.7;core.position.z=-1.95;model.add(plume,core)
 model.userData.plume=plume
 return model
}
export function rail(u,side,missile){
 const scale=u.pilot.spec.scale
 const point=missile?V(side*4.9,-.54,1.54):V(side*2.48,.12,-2.08)
 point.multiply(V(...scale))
 return point.applyEuler(new T.Euler(u.pitch,-u.yaw,u.bank+u.roll,'YXZ'))
}
function screenPoint(p,cam,w,h){
 const n=p.clone().project(cam)
 if(n.z<0||n.z>1||Math.abs(n.x)>1.3||Math.abs(n.y)>1.3)return null
 return [(1+n.x)*w*.5,(1-n.y)*h*.5]
}
function stroke(g,x,y,X,Y,color,width){
 g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function shard(g,x,y,X,Y,r,color){
 const len=Math.hypot(X-x,Y-y)||1,nx=-(Y-y)*r/len,ny=(X-x)*r/len
 g.fillStyle=color;g.beginPath();g.moveTo(x+nx,y+ny);g.lineTo(X,Y);g.lineTo(x-nx,y-ny);g.closePath();g.fill()
}
function flare(g,x,y,r,orange){
 const color=orange?'255,105,23':'71,197,255'
 const grad=g.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,'#ffffed');grad.addColorStop(.14,'rgba(255,241,176,.9)')
 grad.addColorStop(.38,'rgba('+color+',.48)');grad.addColorStop(1,'rgba('+color+',0)')
 g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)
}
export function ordnance(){
 let gunSide=1,events=[],salvo=0,launchSide=-1,previous=-1
 return {
 reset(){gunSide=1;events=[];salvo=0;launchSide=-1;previous=-1},
 emit(kind,pos,b){
 const t=b.time,u=b.me,m=kind==='launch'
 if(kind==='gun'||m){
 if(m)launchSide=-launchSide
 else{salvo=t-previous<.15?salvo+1:0;previous=t}
 const s=m?launchSide:b.local.shotCount%2?1:-1
 if(!m)gunSide=s
 events.push({kind,t,s,span:m?.34:.116,power:m?1:salvo===0?1:.74+u.hot*.3})
 }else{
 const big=kind==='kill'||kind==='detonate'
 events.push({kind,t,span:big?.58:.21,pos:pos.clone(),phase:random()*tau})
 }
 if(events.length>22)events.shift()
 },
 mount(o,b){
 if(b.src.id!==0)return
 const side=b.m?launchSide:gunSide
 o.userData.rail=rail(b.src,side,b.m)

 o.userData.age=0
 },
 position(o,b,dt){
 const data=o.userData
 o.position.copy(b.pos)
 if(!data.rail)return
 data.age+=dt
 const strength=Math.exp(-data.age*(b.m?5:16))
 o.position.addScaledVector(data.rail,strength)
 if(b.m){
 data.plume.scale.setScalar(6+Math.sin(data.age*90)+Math.min(6,data.age*8))
 data.plume.position.z=-3.6
 }
 },
 draw(g,w,h,b,cam,shots,nose){
 const t=b.time,u=b.me,sc=clamp(h/810,.7,1.8)
 events=events.filter(e=>t-e.t<e.span)
 if(u.dead)return
 g.save();g.lineCap='round'
 if(u.cool>1.09&&!nose){
 const heat=(u.cool-1.09)/.46
 for(const s of [-1,1]){
 const point=screenPoint(rail(u,s,false).add(u.pos),cam,w,h)
 if(point){g.globalAlpha=heat*.78;flare(g,...point,sc*24,true)}
 }
 }
 for(const [round,o] of shots){
 if(round.src.id!==0||o.userData.age>(round.m?1.55:.58))continue
 const a=screenPoint(o.position,cam,w,h)
 if(!a)continue
 const age=o.userData.age
 const m=round.m,back=o.position.clone().addScaledVector(round.d,-Math.min(age*round.speed*.83,m?21:46))
 back.addScaledVector(o.userData.rail,m?.3:.58)
 const end=screenPoint(back,cam,w,h)
 if(!end)continue
 const fade=clamp(1-age/(m?1.55:.58),0,1)
 g.globalAlpha=.25*fade
 shard(g,...a,...end,sc*(m?9:5),m?'#ff7624':'#ffaa24')
 g.globalAlpha=.84*fade
 stroke(g,...a,...end,m?'#ff692c':'#ff7625',sc*(m?3.1:1.4))
 shard(g,...a,...end,sc*(m?2.6:1.58),'#fffada')
 if(m)flare(g,...a,sc*(9+11*fade),true)
 }
 for(const e of events){
 const v=(t-e.t)/e.span,f=1-v
 const launch=e.kind==='launch',gun=e.kind==='gun'
 if(gun||launch){
 let point
 if(nose)point=[w*(.5+e.s*(launch?.46:.29)),h*.985]
 else point=screenPoint(rail(u,e.s,launch).add(u.pos),cam,w,h)
 if(!point)continue
 const [x,y]=point
 const ahead=screenPoint(u.pos.clone().addScaledVector(u.d,380),cam,w,h)
 const angle=ahead?Math.atan2(ahead[1]-y,ahead[0]-x):0
 const r=sc*(launch?65:38)*e.power*f
 g.globalAlpha=Math.min(1,f*1.55)
 flare(g,x,y,r,true)
 for(let i=0;i<(launch?10:5);i++){
 const a=angle+(i%2?1:-1)*(i*.18)+(launch?Math.PI:0)
 const offset=launch?sc*v*(41+(i*37)%72):0
 const length=r*(i?.23+((i*17)%11)*.042:1.55)
 const X=x+Math.cos(a)*offset,Y=y+Math.sin(a)*offset
 shard(g,X,Y,X+Math.cos(a)*length,Y+Math.sin(a)*length,i?Math.max(.9,r*.055):r*.15,i%2?'#ffb03c':'#fff9cc')
 }
 continue
 }
 const ctr=screenPoint(e.pos,cam,w,h)
 if(!ctr)continue
 const [x,y]=ctr,big=e.kind!=='confirm',kill=e.kind==='kill'
 const radius=sc*(big?82:32)
 g.globalAlpha=f*f
 if(big){
 const r=radius*(1-f*f*f)
 g.beginPath();g.ellipse(x,y,r,kill?r*.39:r*.88,-.14,0,tau)
 g.strokeStyle=kill?'#fff0a4':'#ffb958';g.lineWidth=sc*(1+3*f);g.stroke()
 if(kill)stroke(g,x-r*1.55,y,x+r*1.55,y,'#fff8d7',2.8*sc*f)
 }
 for(let i=0;i<(big?21:8);i++){
 const angle=e.phase+i*2.4,r=radius*(.45+(i*17%11)/14)
 const dx=r*Math.cos(angle),dy=r*Math.sin(angle),q=1-f*f
 stroke(g,x+dx*q*.67,y+dy*q*.67,x+dx*q,y+dy*q,i%3?'#fff6bd':'#ff741d',sc*(big?2.8:1.9))
 }
 }
 g.restore()
 }
 }
}
