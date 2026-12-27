import * as T from 'three'
import {V,tau,Batch,glow,mix} from './common.js'
import {ambient,blendColor} from './weather.js'
function planeShade(b,player){
 const o=b.mesh()
 o.geometry.computeVertexNormals()
 o.userData.body=true
 // Face normals are unshared, preserving short hard shadows on the curved panels.
 o.material.dispose()
 o.material=new T.ShaderMaterial({
 uniforms:{skyTint:{value:new T.Color(1,1,1)}},
 vertexColors:true,side:T.DoubleSide,
 vertexShader:`
 varying vec3 base, N, P, eye;
 void main(){
 vec4 wp=modelMatrix*vec4(position,1.);
 base=color;N=mat3(modelMatrix)*normal;
 eye=cameraPosition-wp.xyz;
 P=position;
 gl_Position=projectionMatrix*viewMatrix*wp;
 }`,
 fragmentShader:`
 varying vec3 base, N, P, eye;
 uniform vec3 skyTint;
 void main(){
 vec3 n=normalize(N);
 if(!gl_FrontFacing)n=-n;
 vec3 v=normalize(eye);
 vec3 sun=normalize(vec3(-.49,.31,-.87));
 float facing=clamp(dot(n,v),0.,1.);
 float l=dot(n,sun);
 float shade=.58+.23*smoothstep(-.04,.015,l)+.19*smoothstep(.20,.25,l);
 vec3 light=mix(vec3(.64,.69,1.02),vec3(1.12,.9,.73),shade*shade);
 vec3 c=base*light*shade;
 float rim=pow(1.-facing,3.6);
 float spec=pow(max(dot(n,normalize(v+sun)),0.),28.);
 vec3 gold=vec3(1.,.58,.21);
 c+=vec3(.005,.007,.019)+(rim*${player?'.51':'.40'}+spec*${player?'.37':'.24'})*gold*smoothstep(-.01,.49,l);
 ${player?`if(abs(P.x)<.82&&P.y>1.02&&P.z<.14&&base.b>base.r){
 float f=pow(1.-facing,1.5);
 c=mix(vec3(.021,.026,.064),vec3(.27,.22,.36),f);
 c+=.66*gold*pow(max(0.,dot(reflect(-v,n),sun)),3.);
 c+=vec3(.054,.092,.15)*max(0.,n.y);
 }
 if(abs(P.x)>1.95&&P.y<.32&&P.z<3.85){
 float glow=1.-smoothstep(.0,.17,abs(P.z-(-3.35+abs(P.x)*.706)));
 c+=gold*.62*glow*smoothstep(.0,.26,l);
 c*=mix(.64,1.,smoothstep(1.95,2.83,abs(P.x)));
 }`:''}
 c*=mix(vec3(1.),skyTint,.82);
 if(P.z>5.47&&base.r>.5)c=base*1.21;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`
 })
 return o
}
export function jet(player,color=0xdf2725,spec=null){
 if(spec)color=spec.paint
 const model=new T.Group(),b=new Batch(),ink=0x332e48,ivory=spec?spec.body:player?0xffebcb:0x65749c,trim=0xfda14b
 const lines=[],line=(a,c)=>lines.push(...a,...c)
 function tube(x,sections,n=10){
 let last
 for(let [z,y,w,h,t] of sections){
 let ring=[]
 for(let j=0;j<n;j++){
 let a=tau*j/n;ring.push([x+w*Math.sin(a),y+h*Math.cos(a),z])}
 if(last)for(let j=0;j<n;j++){
 let k=(j+1)%n,a=tau*(j+.5)/n
 b.quad(last[j],last[k],ring[k],ring[j],t,Math.max(.27,.61+Math.cos(a)*.53-Math.sin(a)*.19))
 if(player&&w>.2){if(j%2===0||z>=4.4)line(ring[j],ring[k]);if(z>=4.4)line(ring[j],last[j])}
 }
 last=ring
 }}
 tube(0,[[-8,.03,0,0],[-6,.08,.49,.45,ink],[-3,.18,1,.94,ivory],[0,0,1.65,.95,ivory],[3,.02,1.65,.7,ivory],[5,.05,1.08,.45,ivory],[5.2,.02,.94,.35,ink],[5.2,0,0,0,ink]])
 tube(0,[[-5,.78,.1,0],[-3.55,1,.65,.69,0x696080],[-2,1,.74,.9,0x484667],[-1.86,1,.75,.91,ivory],[-.55,.85,.64,.53,0x3d435f],[.1,.7,.65,.41,ink],[2,.6,.33,.22,ivory],[3.5,.5,0,0,ivory]],12)
 let fires=[]
 for(let s of [-1,1]){
 let x=s*1.12
 tube(x,[[-3.1,-.22,.02,.02],[-2.8,-.2,.66,.7,ink],[1,0,.98,.88,ivory],[3.4,0,.94,.96,ivory],[4.4,0,.91,.9,0x848093],[4.6,0,.92,.93,ink],[5.22,0,.86,.86,0x504b5a],[5.6,0,.75,.75,0x362f48],[5.62,0,.64,.64,ink],[5.63,0,.55,.55,0xaf4224],[5.64,0,.44,.44,0xff8721],[5.65,0,.01,.01,0xffe375]],14)
 let P=(u,v,H=0)=>[s*u,.41-.054*u+H,mix(-3.35+u*.706,3.18+.073*u,v)]
 for(let [u,v,c] of [[1,4.42,ivory],[4.42,5,color],[5,5.25,ivory],[5.25,5.8,color],[5.8,7.3,ivory],[7.3,7.58,color]]){
 let a=P(u,0),d=P(v,0),e=P(v,1),f=P(u,1)
 b.quad(a,d,e,f,c);
 if(u>7)b.quad(d,e,P(v,1,-.2),P(v,0,-.19),color,.84);
 b.quad(a,d,P(v,0,-.19),P(u,0,-.19),c,1.55);b.quad(f,e,P(v,1,-.2),P(u,1,-.2),c,.38);b.quad(P(u,0,-.2),P(v,0,-.2),P(v,1,-.2),P(u,1,-.2),c,.48)
 line(P(u,.69,.013),P(v,.69,.013));line(a,d);line(f,e);line(d,e)
 }
 b.tri(P(2,.46,.02),P(4,.53,.02),P(2,.59,.02),ink)
 let a=[s*1.74,.59,1.8],d=[s*2.93,3.39,3.62],e=[s*2.93,3.39,5.27],f=[s*1.74,.59,5.25]
 b.quad(a,d,e,f,color);b.quad(a,d,[s*2.76,3.39,3.62],[s*1.55,.58,1.8],color,1.5)
 b.quad(f,e,[s*2.76,3.39,5.27],[s*1.55,.59,5.25],color,.49)
 line(a,d);line(d,e);line(e,f)
 b.quad(d,e,[s*2.76,3.39,5.27],[s*2.76,3.39,3.62],trim)
 b.quad([s*1.55,.59,1.8],[s*2.76,3.39,3.62],[s*2.76,3.39,5.27],[s*1.55,.59,5.25],color,.72)
 for(let j=0;j<5;j++){
 let z=1.7+.2*j
 b.quad([s*.99,.985,z],[s*1.26,.985,z+.09],[s*1.26,.985,z+.18],[s*.99,.985,z+.09],ink)
 }
 b.quad([1.5*s,-.18,3],[4.05*s,-.37,4.82],[3.91*s,-.4,5.41],[1.52*s,-.29,5.03],ivory,.87)
 b.quad([.23*s,.94,.1],[.24*s,.72,3.13],[0,.73,3.13],[0,.96,.1],color)
 if(player){
 // Control surfaces, insignia, intake and tail trim.
 b.quad([s*1.59,.57,3.1],[s*2.78,3.315,4.07],[s*2.78,3.315,4.32],[s*1.59,.57,3.43],color,.69)
 b.quad([s*1.655,.5,1.45],[s*1.655,.61,3.08],[s*1.17,.83,3.4],[s*1.17,.95,1.7],ivory,.72)
 b.quad([s*2.91,3.43,3.64],[s*2.91,3.43,5.25],[s*2.75,3.43,5.25],[s*2.75,3.43,3.64],trim)
 b.quad([s*1.66,-.15,3.38],[s*4.07,-.34,4.82],[s*4.07,-.34,5.08],[s*1.68,-.15,3.58],color)
 line([s*1.53,-.18,4.65],[s*3.98,-.36,5.12])
 line([s*1.75,.59,4.93],[s*2.92,3.39,5.08])
 line(P(3.21,.69,.02),P(3.21,.99,.02))
 line(P(6.63,.69,.02),P(6.63,.99,.02))
 for(let n=0;n<3;n++){
 let z=.09+n*.51
 b.quad([s*.8,.94,z],[s*1.41,.92,z+.14],[s*1.41,.92,z+.21],[s*.8,.94,z+.074],0x944543)
 }
 for(let j=0;j<14;j++){
 let a=j*tau/14
 const ring=(angle,rad,z)=>[x+Math.sin(angle)*rad,Math.cos(angle)*rad,z]
 b.quad(ring(a,.905,4.66),ring(a+.19,.905,4.66),ring(a+.19,.786,5.56),ring(a,.786,5.56),j%2?0x585364:0x443d53)
 }
 }
 let flare=glow(0xff6e20,3.4,.77);flare.position.set(x,0,5.85);model.add(flare)
 let fire=new T.Mesh(new T.CylinderGeometry(.10,.53,1,24,1,true),new T.ShaderMaterial({
 uniforms:{thrust:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:'varying vec2 v; void main(){ v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 v;uniform float thrust;void main(){float a=pow(1.-v.y,1.72);float shock=pow(abs(sin(v.y*13.)),4.);vec3 warm=mix(vec3(1.,.20,.055),vec3(1.,.76,.25),a);vec3 hot=mix(vec3(.12,.48,1.),vec3(.67,.95,1.),a);gl_FragColor=vec4(mix(warm,hot,thrust),a*(.67+.30*shock*thrust));}'
 }))
 fire.rotation.x=Math.PI/2;fire.position.x=x;model.add(fire);fires.push([fire,flare])
 let nav=glow(s>0?0x51ffbe:0xff4317,1.6);nav.position.set(...P(7.56,.7,.09));model.add(nav)
 }
 if(spec){
 model.scale.set(...spec.scale)
 for(let s of [-1,1]){
 if(spec.id==='03'){
 b.box(s*3.42,-.27,1.54,.86,.78,3.7,0x212944)
 b.box(s*3.42,-.21,3.43,.60,.51,.2,color)
 b.quad([s*7.56,.03,1.99],[s*7.56,.03,3.68],[s*7.91,.98,3.72],[s*7.9,.96,3.1],color)
 }else if(spec.id==='12'){
 b.tri([s*1.12,.54,-3.7],[s*3.27,.45,-1.34],[s*.8,.53,-1.7],color)
 b.tri([s*2,.15,3.39],[s*7.34,.03,3.74],[s*2.36,.14,4.74],ivory)
 b.tri([s*2,.16,3.42],[s*4,.12,3.62],[s*2.36,.15,4.66],color)
 }
 }}
 const skin=planeShade(b,player);model.add(skin)
 if(player){
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lines,3));model.add(new T.LineSegments(g,new T.LineBasicMaterial({color:ink,transparent:true,opacity:.71})))
 let c=document.createElement('canvas');c.width=c.height=128;let ctx=c.getContext('2d');ctx.font='italic 900 88px Arial';ctx.fillStyle='#fff2db';ctx.fillText(spec?.id||'07',10,92)
 for(let s of [-1,1]){
 let geo=new T.PlaneGeometry(1,1),verts=geo.attributes.position
 for(let j=0;j<4;j++){
 let y=j<2?2.85:1.56
 let x=1.523+(y-.59)*1.21/2.8,z=4.09+(y-2.2)*.27+(j%2?.78:-.78)*s
 verts.setXYZ(j,x*s,y,z)
 }
 let num=new T.Mesh(geo,new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide,transparent:true,depthWrite:false}))
 model.add(num)}
 }
 model.burn=(amount,t,tone=0)=>{
 blendColor(skin.material.uniforms.skyTint.value,ambient,tone)
 let f=3.67+amount*4.26+.28*Math.sin(t*68);for(let [fl,h] of fires){fl.material.uniforms.thrust.value=amount;h.material.color.setRGB(1-amount*.8,.16+amount*.46,.02+amount*.98);fl.scale.y=f;fl.position.z=5.58+f*.5;h.scale.setScalar(2.14+f*.195)}}
 return model
}
