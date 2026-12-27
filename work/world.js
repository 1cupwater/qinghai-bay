import * as T from 'three'
import {V,rng,tau,clamp,mix,Batch,glow} from './common.js'
import skyFile from './sky.png'
import {skyShader,tint,makeClouds,ambient,haze,blendColor,order} from './weather.js'

import {ground as land,solid as crash,houses,trees,beacons,boulevard,mountains,banks} from './airspace.js'
export {land,crash}
const vert=`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
export function world(scene){
 const rnd=rng(794)
 scene.fog=new T.FogExp2(0xd89eb3,.000265)
 const light=new T.DirectionalLight(0xffdb95,2.05);light.position.set(-.49,.48,-.89);scene.add(light,new T.HemisphereLight(0xffebed,0x8978ad,1.65))
 const tex=new T.TextureLoader().load(skyFile)
 // Shore distance mask for foam and turquoise shallows.
 const side=512,data=new Uint8Array(side*side)
 for(let i=0;i<data.length;i++){
 let x=((i%side+.5)/side-.5)*8000,z=((Math.floor(i/side)+.5)/side-.5)*8000
 let d=220
 for(let [a,b,w,h] of mountains){
 if(Math.abs(x-a)>w+250||Math.abs(z-b)>h+250)continue
 d=Math.min(d,(Math.hypot((x-a)/w,(z-b)/h)-1)*Math.min(w,h))
 }
 data[i]=Math.round(clamp(.5+d/272,0,1)*255)
 }
 let shore=new T.DataTexture(data,side,side,T.RedFormat)
 shore.minFilter=shore.magFilter=T.LinearFilter;shore.needsUpdate=true
 const un={sky:{value:tex},shore:{value:shore},clock:{value:0},tone:{value:0},nextTone:{value:0},blend:{value:0}}
 const cloudTick=makeClouds(scene,un)
 let sphere=new T.Mesh(new T.SphereGeometry(15000,36,24),new T.ShaderMaterial({side:T.BackSide,vertexShader:vert,depthWrite:false,uniforms:un,fragmentShader:skyShader}))
 sphere.frustumCulled=false;sphere.renderOrder=3;scene.add(sphere)
 let sea=new T.Mesh(new T.PlaneGeometry(26000,26000),new T.ShaderMaterial({uniforms:un,vertexShader:vert,fragmentShader:tint+`
 varying vec3 w; uniform float clock;uniform sampler2D shore;
 float hash(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 v=w-cameraPosition;
 float d=length(v);v/=d;
 vec2 q=w.xz*vec2(.18,.5);
 float time=clock*.52;
 float ripple=noise(q*.21+time*.3)*.54+noise(q-vec2(time,0))*.30+noise(q*2.4+time)*.16;
 float wide=noise(q*.038+time*.1);
 float fres=pow(1.+v.y,4.);
 float band=wide*.66+ripple*.32;
 float celBand=smoothstep(.24,.31,band)*.34+smoothstep(.50,.57,band)*.36+smoothstep(.74,.81,band)*.30;
 vec3 col=mix(vec3(.055,.21,.37),vec3(.28,.48,.62),mix(band,celBand,.46));
 col+=vec3(.42,.20,.19)*fres*(.34+.68*celBand);
 float sun=length(normalize(v.xz)-vec2(-.491,-.871));
 float beach=texture2D(shore,w.xz/8000.+.5).r;
 float shallow=1.-smoothstep(.46,.84,beach+.02*ripple);
 col=mix(col,vec3(.13,.52,.64)*(.66+.52*wide),shallow*.78);
 float l=beach+.06*(ripple-.5);
 float foam=(1.-smoothstep(.48,.55,l))*.82+(.28+.28*sin(280.*l-clock*2.4))*shallow*smoothstep(.52,.60,ripple);
 col=mix(col,vec3(.82,.92,.97),min(foam,.9));
 float beam=exp(-sun*7.4);
 vec2 stripUV=w.xz*vec2(.045,.28)+vec2(time*.22,-time*.08);
 float sheet=noise(stripUV)*.62+noise(stripUV*2.3-vec2(time*.3,0.))*.38;
 float shimmer=smoothstep(.59,.65,sheet+.24*beam)*exp(-sun*9.2);
 float softSpec=smoothstep(.68,.73,sheet)*(.26+.74*beam)*(1.-smoothstep(2400.,7600.,d));
 vec3 glintCol=mix(vec3(1.,.78,.42),vec3(.84,.93,1.),weight(2.)*.55+weight(3.)*.92);
 col+=mix(vec3(.88,.42,.18),vec3(.68,.76,.88),weight(2.)*.65+weight(3.)*.9)*beam*(.15+fres*.9);
 col+=glintCol*(shimmer*1.75+softSpec*.32);
 vec3 horMist=mix(vec3(.96,.66,.62),vec3(.68,.84,.96),weight(2.)*.85);
 col=mix(col,horMist,smoothstep(1800.,9000.,d));
 gl_FragColor=vec4(waterGrade(col),1.);
 }`}))
 sea.rotation.x=-Math.PI/2;scene.add(sea)
 let batch=new Batch()
 // Distant folded silhouettes, warm rim and receding blue haze.
 for(let k=0;k<3;k++){
 let prev,first,base
 for(let i=0;i<=180;i++){
 let a=i/180*tau,r=4600+k*1550+rnd()*350
 let h=(180+k*160+Math.sin(a*9+k)*120+Math.sin(a*21+k)*55+rnd()*135)
 let top=[Math.sin(a)*r,h,Math.cos(a)*r],bot=[top[0]*.86,-60,top[2]*.86]
 if(!i)first=[top,bot];if(i===180)[top,bot]=first
 if(i)batch.quad(prev,top,bot,base,[0x52587e,0x73638d,0xa17c98][k],.76+rnd()*.28)
 prev=top;base=bot
 }}
 const tiles=new Map()
 function terrain(a,b,c){
 if(Math.max(a[1],b[1],c[1])<0)return
 const tile=Math.floor(a[0]/1280)*32+Math.floor(a[2]/1280)
 if(!tiles.has(tile))tiles.set(tile,new Batch())
 const batch=tiles.get(tile)
 let y=(a[1]+b[1]+c[1])/3
 let n=V(...b).sub(V(...a)).cross(V(...c).sub(V(...a))).normalize()
 let intensity=.58+.48*n.dot(V(-.48,.49,-.74))+.115*rnd()
 let color=n.y<.87?0x675974:y>410?0xa78295:y>160?0x3a505f:0x40515d
 // Clip by world height so that sandy beaches are level across triangles.
 if(Math.min(a[1],b[1],c[1])<4.2){
 for(let sign of [-1,1]){
 let pts=[],prev=c
 for(let cur of [a,b,c]){
 if((prev[1]>4.2)!==(cur[1]>4.2)){
 let t=(4.2-prev[1])/(cur[1]-prev[1])
 pts.push([mix(prev[0],cur[0],t),4.2,mix(prev[2],cur[2],t)])
 }
 if((cur[1]-4.2)*sign>=0)pts.push(cur)
 prev=cur
 }
 for(let j=2;j<pts.length;j++)batch.tri(pts[0],pts[j-1],pts[j],sign===1?color:0xecc6a5,clamp(intensity,.46,1.45))
 }
 }else batch.tri(a,b,c,color,clamp(intensity,.38,1.45))
 }
 let prev=[]
 for(let z=-4000;z<=4000;z+=24){
 let row=[]
 for(let i=0;i<=334;i++){
 let x=-4000+i*24+rnd()*10,Z=z+rnd()*10,h=land(x,Z)
 row.push([x,h>0?h:-3,Z])
 if(i&&prev.length){terrain(prev[i-1],row[i-1],row[i]);terrain(prev[i-1],row[i],prev[i])}
 }prev=row}
 // Keep the full town, but let the camera cull whole districts behind it.
 const districts=new Map(),lit=new Batch()
 function district(x,z){
  const key=Math.floor(x/720)*64+Math.floor(z/720)
  if(!districts.has(key))districts.set(key,new Batch())
  return districts.get(key)
 }
 // Paint a static contact shadow mask in horizontal world coordinates.
 let shade=document.createElement('canvas')
 shade.width=shade.height=1536
 let brush=shade.getContext('2d')
 brush.fillStyle='white';brush.fillRect(0,0,1536,1536)
 brush.translate(768,768);brush.scale(1536/8000,1536/8000)
 function shadow(x,z,width,length,tree=false){
 brush.fillStyle=tree?'#a6abbc':'#8e97b4'
 brush.beginPath();brush.moveTo(x-width,z)
 brush.lineTo(x+(tree?0:-width)+length*.52,z+length)
 brush.lineTo(x+(tree?0:width)+length*.52,z+length)
 brush.lineTo(x+width,z);brush.fill()
 brush.beginPath();brush.ellipse(x,z,width,width*.7,0,0,tau);brush.fill()
 }
 function pine({x,y,z,r,c,variation}){
 const leaves=district(x,z)
 shadow(x,z,.46*r,1.72*r,true)
 let n=5,tip=[x+r*.04,y+r*1.43,z],base=[x,y-r*.48,z],sides=[]
 for(let i=0;i<n;i++){
 let a=tau*i/n
 sides.push([x+r*.48*Math.cos(a),y+r*(.16+variation[i]*.17),z+r*.48*Math.sin(a)])
 }
 for(let i=0;i<n;i++){
 let a=sides[i],b=sides[(i+1)%n]
 leaves.tri(a,b,tip,c,.86-.4*Math.cos((i+.3)*tau/n));leaves.tri(a,b,base,c,.44)
 }}
 function house({x,y,z,i,h,W,Z,peak,chimney,windows}){
 const town=district(x,z)
 let idx=0
 let wall=[0xd69888,0xffdfbf,0xf7cdac,0xaba0b6,0xecc4ad][i%5]
 let roof=[0xb04940,0x41476a,0x885169,0x324357][i%4]
 shadow(x,z,W*1.21,peak*1.6)
 let Y=y+h
 town.box(x,Y-(h+13)/2,z,2*W,h+13,2*Z,wall)
 let p=W+1,q=Z+1
 for(let s of [-1,1]){
 let a=[x-p,Y,z+q*s],b=[x+p,Y,z+q*s],c=[x+p,y+peak,z],d=[x-p,y+peak,z]
 town.quad(a,b,c,d,roof,s===1?.62:1.3)
 town.tri([x+s*W,Y,z+Z],[x+s*W,Y,z-Z],[x+s*W,y+peak,z],wall,s<0?1.1:.51)
 }
 if(chimney)town.box(x+W*.52,y+peak-1,z+Z*.24,2,5,2,0x754d55)
 for(let f=3;f<h-1.3;f+=5){
 for(let j=0;j<3;j++){
 let light=windows[idx++],color=light?[0xffca72,0xffe6a7,0xffdd9e][j]:0x323553
 let left=x-W-.18,front=z+Z+.18,v=y+f
 let k=x+W*(j*.61-.6),m=z+Z*(j*.61-.6)
 let win=light?lit:town
 win.quad([k-1.4,v,front],[k+1.4,v,front],[k+1.4,v+2.3,front],[k-1.4,v+2.3,front],color)
 win.quad([left,v,m-1.1],[left,v,m+1.1],[left,v+2.3,m+1.1],[left,v+2.3,m-1.1],color)
 }}
 }
 for(const tree of trees)pine(tree)
 for(const home of houses)house(home)
 // Coastal terraces and boulevard along the eastern bay.
 let roads=new Batch(),before
 for(const [x,z,j] of boulevard){
 let Y=9
 if(before){
 let [X,Z]=before
 roads.quad([X-15,Y,Z],[x-15,Y,z],[x+9,Y,z],[X+9,Y,Z],0x484556)
 roads.quad([X-15,Y,Z],[x-15,Y,z],[x-15,-1,z],[X-15,-1,Z],0x937e83)
 roads.quad([X-15,Y+1,Z],[x-15,Y+1,z],[x-13,Y+1,z],[X-13,Y+1,Z],0xffecbe)
 }
 before=[x,z]
 if(j%2===0){
 roads.box(x-12,13.7,z,.45,10,.45,0x4e4855)
 lit.box(x-11.3,18.7,z,2.3,.56,.65,0xffd884)
 }

 }
  // suspension bridge
 batch.box(160,72,-600,2240,7,32,0xbfadad);batch.box(160,76,-600,2240,1,28,0x52506a)
 for(let z of [-615,-585])batch.box(160,78,z,2240,4,2,0xf6d8b1)
 for(let i=-5;i<8;i++)batch.box(i*180,34,-600,14,74,23,0xbab1bb)
 let lines=[]
 for(let x of [-360,360]){
 for(let z of [-613,-587]){
 batch.box(x,160,z,15,180,8,0xffdfbe)
 for(let sign of [-1,1])for(let i=1;i<13;i++){
 let end=x+i*28*sign
 lines.push(x+sign*6,250-i*4,z,end,78,z)
 }
 }
 batch.box(x,219,-600,14,8,38,0xffe0cf)
 let beacon=glow(0xff5030,28);beacon.position.set(x,253,-600);scene.add(beacon)
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lines,3))
 scene.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0xffddd2,transparent:true,opacity:.8})))
 for(let [x,z] of beacons){
 let y=land(x,z)-6
 batch.pillar(x,y,z,10,6,43,10,0xfff1d4);batch.pillar(x,y+41,z,8,8,3,10,0x98313e);batch.pillar(x,y+44,z,5,5,6,10,0xffdb62);batch.pillar(x,y+50,z,9,1,9,10,0xde4545)
 let lamp=glow(0xffb33f,50);lamp.position.set(x,y+48,z);scene.add(lamp)
 }
 const terrainMeshes=[batch,roads,...districts.values()].map(b=>b.mesh())
 for(const mesh of terrainMeshes.slice(2))mesh.material=terrainMeshes[1].material
 const mask=new T.CanvasTexture(shade);mask.flipY=false
 terrainMeshes[0].material.onBeforeCompile=shader=>{
 shader.uniforms.shadowMask={value:mask}
 shader.vertexShader='varying vec2 groundUV; varying float groundY; varying float camDist;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n groundUV=position.xz/8000.+.5; groundY=position.y; camDist=length((modelMatrix*vec4(position,1.)).xyz-cameraPosition);')
 shader.fragmentShader='varying vec2 groundUV; varying float groundY; varying float camDist; uniform sampler2D shadowMask;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=pow(texture2D(shadowMask,groundUV).rgb,vec3(1.42));\n float aerial=smoothstep(1400.,6200.,camDist)*(1.-.42*smoothstep(60.,480.,groundY));\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.88,.98),aerial*.28);')
 }
 // Cull terrain outside the camera without changing collision geometry or the shoreline.
 for(const tile of tiles.values()){
 const mesh=tile.mesh();mesh.material=terrainMeshes[0].material
 mesh.geometry.computeBoundingSphere();scene.add(mesh)
 }
 scene.add(...terrainMeshes,lit.mesh())
 let last=-1
 return (cam,t,tone=0)=>{
 if(tone!==last){
 for(let o of terrainMeshes)blendColor(o.material.color,ambient,tone)
 blendColor(scene.fog.color,haze,tone)
 const i=Math.floor(tone)%4
 un.tone.value=order[i];un.nextTone.value=order[i+1];un.blend.value=tone%1;last=tone
 }
 cloudTick(cam,t,tone);sphere.position.copy(cam.position);un.clock.value=t
 }
}
