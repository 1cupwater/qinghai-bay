import {key} from './bindings.js'
import * as T from 'three'
import {V,clamp,tau,glow} from './common.js'
import {stamp} from './race.js'
import {jet} from './jet.js'
import {fleet} from './fleet.js'
const nextColor=0x62f2fc,activeColor=0xff9a30
function gateModel(i){
 const group=new T.Group()
 function piece(g,t,opacity){
 const obj=new T.Mesh(g,new T.MeshBasicMaterial({color:t,transparent:opacity<1,opacity,side:T.DoubleSide,depthWrite:opacity===1}))
 group.add(obj);return obj
 }
 const bright=i===0
 piece(new T.TorusGeometry(1.033,.036,6,80),0x352a47,bright?.88:.44)
 piece(new T.TorusGeometry(1,.025,6,80),bright?activeColor:nextColor,bright?1:.72)
 piece(new T.TorusGeometry(.975,.008,5,80),0xfffdcf,bright?1:.55)
 if(bright){
 for(let j=0;j<12;j++){
 const a=j*tau/12
 const m=piece(new T.RingGeometry(1.055,1.092,8,1,a+.02,.32),j%3?0xffbc52:0xffffff,.94)
 let l=glow(0xff973e,.55,.85);l.position.set(Math.cos(a),Math.sin(a),0);group.add(l)
 }
 for(let j=0;j<4;j++){
 let a=j*tau/4,p=piece(new T.ConeGeometry(.08,.165,3),0xfffbdf,1)
 p.position.set(.93*Math.cos(a),.93*Math.sin(a),0);p.rotation.z=a+Math.PI/2
 }
 piece(new T.TorusGeometry(.39,.0055,4,72),0xffef9e,.66)
 piece(new T.CircleGeometry(.388,64),0xffbf5f,.08)
 }return group
}
export function courseView(scene){
 let rings=[gateModel(0),gateModel(1),gateModel(2)]
 scene.add(...rings)
 const echoes=fleet.map(spec=>{
 let o=jet(false,spec.paint,spec),mat=new T.MeshBasicMaterial({color:0xb9fbff,opacity:.34,transparent:true,depthWrite:false,side:T.DoubleSide})
 o.traverse(c=>{if(c.isSprite||(c.material?.isShaderMaterial&&!c.userData?.body))c.visible=false;else if(c.isMesh)c.material=mat})
 scene.add(o);return o
 })
 return race=>{
 for(let i=0;i<rings.length;i++){
 const node=rings[i],gate=race?.gates[race.current+i]
 node.visible=!!gate
 if(!gate)continue
 node.position.copy(gate.pos)
 node.quaternion.setFromUnitVectors(V(0,0,1),gate.n)
 node.scale.setScalar(gate.r)
 }
 for(let m of echoes)m.visible=false
 const pose=race?.ghost()
 if(pose){
 let echo=echoes[race.best.plane]
 echo.position.set(pose[1],pose[2],pose[3])
 echo.rotation.set(pose[5],-pose[4],pose[6],'YXZ')
 const separation=echo.position.distanceTo(race.b.me.pos)
 echo.visible=separation>17
 }
 }
}
export function raceHUD(g,W,H,b,c,draw){
 let {line,ring,text,bar}=draw,r=b.race,u=b.me,j=r.current
 let x=W/2,y=H/2,gate=r.gate,cream='#fff7db',amber='#ffbd58',blue='#96faff'
 text('GATE  '+String(j).padStart(2,'0')+' / '+r.gates.length,40,42,27,cream,'left',true)
 text(r.route.name+'　·　精准 '+r.perfect,40,76,16,cream,'left')
 text(stamp(r.elapsed),W-38,42,30,cream,'right',true)
 text(r.best?'个人最佳   '+stamp(r.best.time):'金牌目标   '+stamp(r.route.target),W-40,76,16,cream,'right')
 if(r.gap!=null)text((r.gap>0?'+':'')+r.gap.toFixed(2)+' s',W-40,100,18,r.gap<=0?blue:amber,'right',true)
 if(!gate)return
 for(let i=0;i<r.gates.length;i++){
 let stride=Math.min(24,W*.37/r.gates.length),lx=x+(i-r.gates.length/2)*stride
 line(lx,45,lx+stride-4,45,i<j?amber:i===j?cream:'#ffffff55',i===j?5:2.5)
 }
 if(r.count>0){
 text('按顺序穿越橙色光环',x,y-124,21)
 text(Math.ceil(r.count),x,y-51,76,cream,'center',true)
 }else{
 const p=gate.pos.clone().project(c),dist=u.pos.distanceTo(gate.pos)
 if(p.z<=1&&Math.abs(p.x)<.9&&Math.abs(p.y)<.72){
 let offset=clamp(y*gate.r/(dist*Math.tan(c.fov*Math.PI/360)),23,150)
 text((j+1)+'  /  '+Math.round(dist)+' m',x*(1+p.x),clamp(y*(1-p.y)-offset-36,108,H-44),18,cream)
 }else{
 let d=gate.pos.clone().applyMatrix4(c.matrixWorldInverse)
 let dir=Math.atan2(-d.y,d.x)
 if(d.z>0&&Math.abs(d.x)<d.z*.33)dir=d.x<0?Math.PI:0
 g.save();g.translate(x,y);g.rotate(dir);text('❯',H*.27,0,38,amber);g.restore()
 text(Math.round(dist)+' m',x+Math.cos(dir)*H*.27,y+Math.sin(dir)*H*.27+33,17)
 }
 let p2=u.pos.clone().addScaledVector(u.d,600).project(c)
 let a=x*(1+p2.x),z=y*(1-p2.y)
 ring(a,z,6,cream,1.7);line(a-18,z,a-9,z,cream,1.6);line(a+9,z,a+18,z,cream,1.6)
 }
 if(r.messageEnd>b.time)text(r.msg,x,97,19,r.msg.includes('+2.')?'#ffd4c5':amber)
 if(b.time<7)text('穿过内圈补充加力　•　按住 '+key('KeyR')+' 学习路线　•　漏门罚时 2 秒',x,H-86,16)
 text(b.local.followHeld?'领航中　松开 '+key('KeyR')+' 手动提速':key('ShiftLeft')+' 加力　 /　'+key('KeyB')+' 回到上一门'+(r.best?'　 /　'+key('KeyG')+' '+(r.showGhost?'隐藏':'显示')+'影子':''),x,H-48,16,cream)
 // North-up circuit and plane, not clipped to the combat radar.
 const coords=[r.start,...r.gates.map(q=>q.pos)]
 const fixed=r.index?[740,0,4670]:[-530,135,3850]
 function xy(v){return [137+188*(v.x-fixed[0])/fixed[2],H-131+188*(v.z-fixed[1])/fixed[2]]}
 for(let n=1;n<coords.length;n++){
 let a=xy(coords[n-1]),d=xy(coords[n])
 line(...a,...d,n<=j?amber:'#ffffff88',1.8)
 ring(...d,n===j+1?5.5:2,n===j+1?amber:cream,1.5)
 }
 g.save();g.translate(...xy(u.pos));g.rotate(u.yaw);text('▲',0,0,20,blue);g.restore()
}
