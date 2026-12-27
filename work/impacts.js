import * as T from 'three'
import {V,tau,clamp} from './common.js'
import {surface} from './airspace.js'

// Bounded, reused mesh pools. The particles run on simulation time and freeze with V.
export function impactView(scene){
 const count=550, pieces=[], wakes=[]
 const chips=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),count)
 chips.count=0;chips.frustumCulled=false;chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(chips)
 // Broken, irregular foam ridges, with translucent edges.
 const ring=new T.RingGeometry(.923,1,240,4)
 const positions=ring.attributes.position,colors=[]
 for(let j=0;j<positions.count;j++){
  const x=positions.getX(j),y=positions.getY(j),a=Math.atan2(y,x)
  const r=1+.016*Math.sin(11*a)+.012*Math.cos(26*a)+.006*Math.sin(79*a)
  positions.setXY(j,x*r,y*r)
  const strength=.54+.32*Math.cos(a*9)+.18*Math.sin(41*a)+.14*Math.cos(62*a)
  colors.push(.8,.98,1,Math.max(.01,strength)*[0,.4,1,.74,0][Math.floor(j/241)])
 }
 ring.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 for(let j=0;j<12;j++){
  const mesh=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xedffff,vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false}))
  mesh.visible=false;mesh.rotation.x=-Math.PI/2;mesh.rotation.z=j*1.51;scene.add(mesh)
  wakes.push({mesh,age:5})
 }
 const dummy=new T.Object3D(),color=new T.Color()
 let next=0
 function emit(u,sea){
  const origin=u.pos.clone(),d=u.d
  if(sea){
   origin.y=.7
   for(let i=0;i<3;i++){
    const w=wakes[next++%wakes.length]
    w.age=-i*.17;w.mesh.position.copy(origin);w.mesh.position.y+=i*.12;w.mesh.visible=false
   }
  }
  const n=sea?144:33
  for(let j=0;j<n;j++){
   const a=j*2.39996,r=Math.random(),wet=sea&&j%12!==0
   const forward=wet?10:19
   const speed=wet?8+29*r:7+r*44
   const up=wet?24+Math.random()*31+18*(1-r):5+Math.random()*32
   const vel=V(Math.cos(a)*speed+d.x*forward,up,Math.sin(a)*speed+d.z*forward)
   const large=!wet&&j%4===0
   pieces.push({pos:origin.clone(),vel,age:0,span:wet?1.72:2.38,
    size:wet?.28+Math.random()*.72:large?1.1+Math.random()*.64:.34+Math.random()*.33,
    wet,angle:Math.random()*tau,spin:(Math.random()-.5)*15,
    tint:wet?[0xdfffff,0xffffff,0xb4e6fa,0x9fcadf][j%4]:
     large?[0x474357,u.pilot?.spec.paint??0xb55537,0xf4dbc0][j%3]:0xffa540})
  }
  if(pieces.length>count)pieces.splice(0,pieces.length-count)
 }
 function step(dt){
  for(const w of wakes){
   if(w.age>2.1)continue
   w.age+=dt;w.mesh.visible=w.age>0&&w.age<2.1
   if(!w.mesh.visible)continue
   const f=w.age/2.1
   w.mesh.scale.setScalar(4+77*Math.sqrt(f))
   w.mesh.material.opacity=.9*(1-f)**2
  }
  let k=0
  for(const p of pieces){
   p.age+=dt
   if(p.age>=p.span)continue
   p.vel.y-=dt*(p.wet?82:40)
   p.pos.addScaledVector(p.vel,dt)
   if(p.vel.y<0&&p.pos.y<(p.wet?0:surface(p.pos.x,p.pos.z)))continue
   const size=p.size*clamp((p.span-p.age)*2,0,1)
   dummy.position.copy(p.pos)
   if(p.wet){
    dummy.lookAt(p.pos.clone().add(p.vel))
    dummy.scale.set(size,size,size*(1.4+Math.abs(p.vel.y)*.057))
   }else{
    const t=p.angle+p.spin*p.age
    dummy.rotation.set(t,t*.7,t*1.35)
    dummy.scale.set(2.5*size,size,.41*size)
   }
   dummy.updateMatrix();chips.setMatrixAt(k,dummy.matrix)
   chips.setColorAt(k,color.setHex(p.tint))
   pieces[k++]=p
  }
  pieces.length=chips.count=k
  if(k){chips.instanceMatrix.needsUpdate=true;chips.instanceColor.needsUpdate=true}
 }
 function clear(){
  pieces.length=chips.count=0
  for(const w of wakes){w.age=5;w.mesh.visible=false}
 }
 return {emit,step,clear}
}

// Pull back along the approach, then arc around the impact point until respawn.
export function impactCamera(cam,u){
 const t=2.7-u.dead,ease=1-Math.exp(-t*3.8)
 const angle=u.yaw+.74*ease+.17*t,r=26+57*ease+12*t
 const x=u.pos.x-Math.sin(angle)*r,z=u.pos.z+Math.cos(angle)*r
 const floor=surface(x,z)
 cam.position.set(x,Math.max(floor+12,u.pos.y+10+22*ease+7*t),z)
 cam.lookAt(u.pos.x,u.pos.y+(u.loss==='sea'?10:4),u.pos.z)
 cam.fov=61-ease*9;cam.updateProjectionMatrix()
}
