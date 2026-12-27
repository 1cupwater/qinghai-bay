import {online,roomClient} from './lan.js'
import {lens,wind,ordnance,rocket,rail} from './rush.js'
import {updateKeys,light,clearLights} from './edgekeys.js'
import {setup,key,toggleCannon,toggleHints,keysFor,prefs,action,mouseCode,keyboardCode} from './bindings.js'
import {source,lobbySlot} from './jukebox.js'
import combatScore from './action.mp3'
import scoreFile from './dusk.mp3'
import * as T from 'three'
import {V,aim,face,rng,tau,wrap,clamp,mix,glow} from './common.js'
import {FlightSession,inputFrame} from './session.js'
import {jet} from './jet.js'
import {impactView,impactCamera} from './impacts.js'
import {world,land} from './world.js'
import {paint} from './hud.js'
import {skies,skyPhase} from './weather.js'
import {fleet} from './fleet.js'
import {courses,bestRun,stamp} from './race.js'
import {courseView} from './courseview.js'
let session,sequence=0,room=null,roomRule=false
function createMatch(options){
 session=new FlightSession(options,fx);sequence=0
 return session.battle
}
let tone=4,difficulty=1,plane=0,route=0
const ranks=['休闲','标准','王牌']
document.getElementById('level').onclick=()=>{
 if(online){room.setLevel((difficulty+1)%3);return}
 difficulty=(difficulty+1)%3
 document.querySelector('#level span').textContent=ranks[difficulty]
}
function weather(){
 dirty=true;tone=(tone+1)%skies.length
 el('tone').innerText=skies[tone]
}
document.getElementById('tone').innerText=skies[tone]
document.getElementById('skies').onclick=weather
const el=id=>document.getElementById(id),screen=el('screen'),hud=el('hud'),g=hud.getContext('2d')
const scene=new T.Scene(),cam=new T.PerspectiveCamera(59,1,.32,19000)
let renderer
try{renderer=new T.WebGLRenderer({canvas:screen,antialias:true,powerPreference:'high-performance'})}
catch(e){
 el('menu').hidden=el('mixer').hidden=true
 el('msg').innerText='需要 WebGL 2 才能进入晴海湾。\n请使用开启硬件加速的桌面版 Chrome 或 Edge，并重新打开。'
 throw e
}
const tick=world(scene),impacts=impactView(scene)
let W,H,ratio,quality=3,dirty=true,adaptive=1
const qualityNames=['精细','均衡','流畅','自动']
const qualityKey='bay.quality'
try{
 const stored=localStorage.getItem(qualityKey)
 if(qualityNames.includes(stored))quality=qualityNames.indexOf(stored)
}catch{}
const qualityLabel=()=>el('quality').textContent='画质　'+qualityNames[quality]+'　❯'
qualityLabel()
el('quality').onclick=()=>{
 quality=(quality+1)%qualityNames.length
 try{localStorage.setItem(qualityKey,qualityNames[quality])}catch{}
 qualityLabel();resize()
}
let fps=0,frames=0,sampleStart=0,good=0,slow=0,targetFps=60,peakFps=60
function resetMeter(){
 sampleStart=frames=fps=good=slow=0
}
function sceneSize(){
 const scale=quality===3?Math.min(ratio,1920/W,Math.sqrt(2073600/(W*H)))*adaptive:Math.min(ratio*[1,.82,.65][quality],[2300,1600,1120][quality]/W)
 renderer.setDrawingBufferSize(Math.floor(W*scale),Math.floor(H*scale),1)
}
function measure(t){
 if(!sampleStart){sampleStart=t;return}
 frames++
 const elapsed=t-sampleStart
 if(elapsed<850)return
 fps=Math.round(1000*frames/elapsed);frames=0;sampleStart=t
 if(fps>peakFps){
  peakFps=fps
  if(peakFps>=150)targetFps=165
  else if(peakFps>=132)targetFps=144
  else if(peakFps>=108)targetFps=120
  else if(peakFps>=82)targetFps=90
  else targetFps=60
 }
 if(quality!==3)return
 // Adapt resolution against the detected display refresh rate.
 const lowMark=Math.round(targetFps*.9),highMark=Math.round(targetFps*.97)
 slow=fps<lowMark?slow+1:0
 good=fps>=highMark?good+1:0
 if(slow<2&&good<10)return
 let next=clamp(adaptive+(slow>=2?(fps<targetFps*.72?-.18:-.09):.05),.56,1)
 if(next!==adaptive){adaptive=next;sceneSize()}
 good=slow=0
}
function resize(){
 W=Math.max(1,innerWidth);H=Math.max(1,innerHeight);ratio=Math.min(devicePixelRatio,1.65,2300/W)
 resetMeter();adaptive=1;sceneSize()
 cam.aspect=W/H;cam.updateProjectionMatrix();dirty=true
 const ui=quality===0?ratio:Math.min(ratio,1920/W)
 hud.width=W*ui;hud.height=H*ui;g.setTransform(ui,0,0,ui,0,0)
}
addEventListener('resize',resize);resize()
const cameraLens=lens(),weapons=ordnance()
let cameraYaw=0,cameraPitch=0,fov=58,shake=0,lockActive=false,lockPending=false,older=0,mouseReady=false,lookX=0,lookY=0,lastMouse=null
let state='menu',mode='solo',battle,clock=0,photo=false,view=0,keys={},k={},mx=0,my=0,muted=false,last=performance.now()
const craft=Array.from({length:8},(_,i)=>jet(i===0,i===0?0xdf3025:i%2?0xff5c29:0x24a8b7))
const models=fleet.map(spec=>jet(true,spec.paint,spec))
craft[0]=models[0]
scene.add(...craft)
const showCourse=courseView(scene)
function choose(step){
 if(online&&(room?.ready||room?.active)&&step)return
 scene.remove(craft[0])
 plane=(plane+step+fleet.length)%fleet.length
 const sp=fleet[plane]
 craft[0]=models[plane];scene.add(craft[0])
 el('num').innerText=sp.id
 el('pilot').innerText=sp.name+' '+sp.id+'　/　'+sp.role
 refreshRule()
 el('hangar').title=sp.desc
}
el('previous').onclick=()=>choose(-1)
el('next').onclick=()=>choose(1)
choose(0)
function refreshRule(){
 const sp=fleet[plane],combat=mode==='team'||mode==='solo'||mode==='duel',enabled=combat&&(online?roomRule:prefs.unlimited)
 const btn=el('cannonRule')
 btn.hidden=!combat
 btn.setAttribute('aria-pressed',String(enabled))
 btn.textContent=enabled?'无限航炮　开 · 耐久 +50%':'无限航炮　关'
 el('spec').innerText='极速 '+Math.round(335*3.6*sp.speed)+' km/h　·　耐久 '+Math.round(sp.hp*(enabled?1.5:1))+'　·　机动 '+Math.round(sp.turn*100)+'%'
}
el('cannonRule').onclick=()=>{if(online){room.setRule();return}toggleCannon();refreshRule()}
function describe(){
 refreshRule()
 if(online)return
 const race=mode==='race'
 el('route').hidden=!race;el('level').hidden=race||mode==='free'
 el('route').querySelector('span').innerText=courses[route].name
 let best=bestRun(route)
 el('play').firstChild.nodeValue=mode==='duel'?'开始单挑 ':'立即起飞 '
 el('desc').innerText={duel:'人机单挑　/　击落对方即胜，坠毁即负。',solo:'8 架战机同场角逐，率先击落 10 架获胜。',team:'4 对 4 小队作战，先取得 20 次击落的一方获胜。',free:key('KeyP')+' 隐藏界面　/　'+key('KeyV')+' 定格环视　/　'+key('KeyX')+' 保存照片。',race:courses[route].gates.length+' 道光环　/　'+(best?'最佳 '+stamp(best.time):'金牌 '+stamp(courses[route].target))+'　/　精准穿门补充加力'}[mode]
}
el('route').onclick=()=>{route=(route+1)%courses.length;describe()}
const external=location.hash==='#ambre'?'Ambre':location.hash==='#buckshot'?'Buckshot Roulette (Aura Version)':''
if(external){
 el('external').hidden=false
 el('external').textContent='网易云外部播放　/　'+external
}
let audio,master,engine,gain,engineFilter,musicOn=!external
const score=el('score')
let track='',currentFile=null,duck=0,kick=0,side='action'
score.onended=()=>{if(prefs.mix==='both'){side=side==='action'?'calm':'action';syncMusic()}}
const customBundled=typeof __CUSTOM_MUSIC__!=='undefined'&&__CUSTOM_MUSIC__
function mixVolume(){
 const level=prefs.volume/100*((track==='calm'||track==='lobby')&&!source(track)&&!customBundled ? .56 : 1)
 score.volume=level*(1-duck)
}
function syncMusic(){
 const lobby=state==='menu'
 const next=lobby?lobbySlot():prefs.mix==='auto'?(mode==='free'?'calm':'action'):prefs.mix==='both'?side:prefs.mix
 const custom=source(next)
 score.loop=lobby||prefs.mix!=='both'
 if(track!==next||currentFile!==custom){track=next;currentFile=custom;score.src=custom||(next==='action'?combatScore:scoreFile)}
 score.muted=muted;mixVolume()
 if((state==='play'||lobby)&&musicOn&&!el('setup').open){score.play().catch(()=>{})}
 else score.pause()
}
{
 // Retry on user gestures when the browser blocks sound on initial load.
 const unlock=()=>{if(state==='menu'&&!el('setup').open&&musicOn&&score.paused)syncMusic()}
 addEventListener('pointerdown',unlock,true)
 addEventListener('keydown',unlock,true)
 el('setup').addEventListener('close',syncMusic)
}
function refresh(){
 el('music').innerText='配乐 '+(musicOn?'开':'关')+'　/ '+key('KeyN')
 el('sound').innerText='声音 '+(muted?'关':'开')+'　/ '+key('KeyM')
 el('skies').title=key('KeyT')+' 切换天空'
 el('snap').innerText='定格摄影　 /　移动鼠标环视　·　滚轮变焦　·　'+key('KeyT')+' 天空　·　'+key('KeyX')+' 保存　·　'+key('KeyP')+' 提示　·　'+key('KeyV')+' 返回'
 if(master)master.gain.value=muted?0:prefs.effects*.004
}
setup(()=>{if(!online&&state==='pause')battle.setUnlimited(prefs.unlimited);refresh();show(state)},syncMusic,()=>!muted)
refresh()
el('music').onclick=()=>{musicOn=!musicOn;refresh();syncMusic()}
let orbitCam=null
function freeze(){
 dirty=true;resetMeter();resetInput()
 if(orbitCam){orbitCam=null;el('snap').hidden=true;return}
 if(battle.me.dead)return
 if(gain)gain.gain.value=0
 orbitCam={a:battle.me.yaw-.45,b:clamp(.21-battle.me.pitch,-1.35,1.35),radius:23}
 el('snap').hidden=false
}
function captureStill(){
 // Copy only the 3D scene and atmospheric veil, excluding the flight instruments.
 draw(0)
 const still=document.createElement('canvas')
 still.width=screen.width;still.height=screen.height
 const ctx=still.getContext('2d'),mist=el('cloudMist')
 ctx.drawImage(screen,0,0)
 ctx.globalAlpha=Number(mist.style.opacity)
 ctx.fillStyle=mist.style.backgroundColor;ctx.fillRect(0,0,still.width,still.height)
 still.toBlob(blob=>{
 if(!blob)return
 const link=document.createElement('a')
 link.download='晴海湾-'+fleet[plane].name+'-'+Date.now()+'.png'
 link.href=URL.createObjectURL(blob);link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 },'image/png')
}
addEventListener('wheel',e=>{
 if(!orbitCam)return
 e.preventDefault()
 dirty=true;orbitCam.radius=clamp(orbitCam.radius*Math.exp(e.deltaY*.0011),12,110)
},{passive:false})
function startAudio(){
 if(!window.AudioContext)return
 if(!audio){
 audio=new AudioContext();master=audio.createGain()
 const limiter=audio.createDynamicsCompressor()
 limiter.threshold.value=-8;limiter.knee.value=6;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.11
 master.connect(limiter).connect(audio.destination)
 let buf=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),d=buf.getChannelData(0)
 for(let j=0;j<d.length;j++)d[j]=Math.random()*2-1
 engine=audio.createBufferSource();engine.buffer=buf;engine.loop=true
 engineFilter=audio.createBiquadFilter();engineFilter.type='lowpass';engineFilter.frequency.value=390
 gain=audio.createGain();gain.gain.value=0;engine.connect(engineFilter).connect(gain).connect(master);engine.start()
 }
 audio.resume();refresh()
}
function sound(f,h,d,v=.22,type='sine'){
 if(!audio||muted)return
 const t=audio.currentTime,o=audio.createOscillator(),a=audio.createGain()
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(h,t+d)
 a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.001,t+d)
 o.connect(a).connect(master);o.start();o.stop(t+d)
}
let parts=[],partPool=[],shots=new Map(),trail=[],shotGeo=new T.BoxGeometry(1,1,1),smat=[0xffd17b,0xff5932,0xfff4de].map(color=>new T.MeshBasicMaterial({color}))
const MAX_PARTS=220
function releasePart(p){
 p.o.visible=false
 partPool.push(p)
}
function clearParts(){
 for(let i=0;i<parts.length;i++)releasePart(parts[i])
 parts.length=0
}
function puff(pos,vel,span,size,color,fade=false,gravity=0){
 let p=partPool.pop()
 if(!p){
  if(parts.length>=MAX_PARTS){
   p=parts.shift()
  }else{
   const o=glow(color,size,1)
   scene.add(o)
   p={o,vel:V(),span:1,size:1,time:0,fade:false,gravity:0}
  }
 }
 const o=p.o,m=o.material
 m.color.setHex(color)
 m.blending=fade?T.NormalBlending:T.AdditiveBlending
 m.opacity=fade?.49:1
 o.position.copy(pos)
 o.scale.setScalar(size)
 o.visible=true
 p.vel.copy(vel);p.span=span;p.size=size;p.time=0;p.fade=fade;p.gravity=gravity
 parts.push(p)
}
// Short filtered bursts from the same noise buffer as the engine.
function burst(freq,end,volume,span){
 if(!audio||muted||!engine)return
 const t=audio.currentTime,node=audio.createBufferSource(),f=audio.createBiquadFilter(),a=audio.createGain()
 node.buffer=engine.buffer;f.type='bandpass';f.Q.value=.65
 f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(end,t+span)
 a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(volume,t+Math.min(.01,span*.035))
 a.gain.exponentialRampToValueAtTime(.0001,t+span)
 node.connect(f).connect(a).connect(master);node.start(t,Math.random()*.25);node.stop(t+span)
}
function fx(kind,p,seat){
 if(seat!=null&&seat!==0&&['confirm','launch','gun','kill','impact'].includes(kind))return
 if(seat===0&&['gun','launch','confirm','kill','detonate'].includes(kind))weapons.emit(kind,p,battle)
 if(kind==='detonate'&&seat===0){
 const lethal=battle.units.find(a=>a.pos===p)?.life<=65*battle.local.spec.gun
 shake=Math.max(shake,.12);duck=.51
 if(!lethal){burst(1720,84,1.6,.49);sound(132,37,.57,.96);burst(410,44,1.08,.74)}
 for(let i=0;i<9;i++)puff(p,V(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(147),.46,34,i%3?0xff7616:0xfffbd3)
 }
 let dist=cam.position.distanceTo(p)
 if(kind==='splash'||kind==='explosion'){
 const victim=battle.units.find(u=>u.pos===p)
 const water=kind==='splash',level=Math.min(1,95/(dist+1))
 if(victim&&dist<1400)impacts.emit(victim,water)
 if(water){
 if(dist<1800){
 burst(310,64,1.6*level,.76);burst(3800,490,.74*level,1.6)
 for(let i=0;i<27;i++){
 const a=tau*i/27,r=6+Math.random()*17
 puff(p,V(Math.cos(a)*r,15+Math.random()*35,Math.sin(a)*r),1.46,12+Math.random()*13,i%3?0xe9ffff:0x97d4f2,true,53)
 }
 }
 return
 }
 burst(470,66,1.7*level,1.08)
 }
 if(kind==='explosion'||kind==='flare'||kind==='spark'){
 let boom=kind==='explosion',decoy=kind==='flare',n=boom?22:decoy?12:4
 let own=dist<45
 for(let j=0;j<n;j++){
 const sign=(j%2?1:-1)
 let v=V(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(boom?176:65)
 let pos=p.clone()
 if(decoy){
 const dir=battle.units.find(t=>t.pos===p)?.d||V(0,0,-1)
 const right=V(-dir.z,0,dir.x).normalize()
 v.copy(dir).multiplyScalar(68+Math.random()*65).addScaledVector(right,sign*(36+Math.random()*82));v.y+=(Math.random()-.6)*75
 pos.addScaledVector(right,sign*5.5).addScaledVector(dir,-1)
 }else if(own&&!boom){
 pos.addScaledVector(V(1,0,0).applyQuaternion(cam.quaternion),sign*6)
 v.multiplyScalar(.38)
 }
 puff(pos,v,boom?.76:decoy?1.19:own?.14:.28,boom?own?31:77:decoy?11:own?3:18,j%3?0xff7c19:0xffea9f,false,decoy?36:boom?44:0)
 if(boom&&j%3===0)puff(pos,v.clone().multiplyScalar(.22),1.65,own?36:84,0x423344,true)
 }
 if(boom)sound(128,22,.72,Math.min(.7,180/(dist+10)),'sawtooth')
 if(kind==='flare')sound(600,90,.35,.12,'sawtooth')
 }
 if(kind==='pulse')sound(485,455,.19)
 if(kind==='gate')sound(655,870,.21)
 if(kind==='perfect')sound(740,1460,.31)
 if(kind==='reset')sound(200,83,.33)
 if(kind==='finish')sound(485,1320,.65,.4)
 if(kind==='confirm'){
 duck=Math.max(.26,duck)
 const detune=.97+Math.random()*.06
 burst(5800,2250,1.28,.077);burst(1880,660,.76,.095)
 sound(2160*detune,2090*detune,.064,.145,'triangle')
 sound(3490*detune,3400*detune,.051,.108);sound(382,315,.058,.22)
 for(let i=0;i<5;i++)puff(p,V(Math.random()-.5,Math.random()-.45,Math.random()-.5).multiplyScalar(218),.23,12,0xffda71)
 }
 if(kind==='clutch')sound(620,1760,.35,.23)
 if(kind==='evade')sound(1060,232,.21,.135)
 if(kind==='impact'){shake=.11;sound(104,31,.19,.27,'sawtooth')}
 if(kind==='gun'){
 kick=Math.max(kick,battle.me.hot<.12?1.36:.8+.42*battle.me.hot)
 sound(161,45,.151,.79);sound(246,79,.055,.125,'sawtooth')
 burst(3100,610,.99,.089);burst(688,140,1.42,.163)
 const u=battle.me
 if(view!==2){
 const muzzle=rail(u,battle.local.shotCount%2?1:-1,false).add(p)
 puff(muzzle,u.d.clone().multiplyScalar(u.speed+35),.092,4.8,0xffaa35)
 puff(muzzle,u.d.clone().multiplyScalar(u.speed+68),.076,2.4,0xfff3bb)
 if(u.cool>0){
 burst(4520,890,.68,.57)
 for(const s of [-1,1])for(let j=0;j<4;j++){
 const vent=rail(u,s,false).add(p)
 const drift=u.d.clone().multiplyScalar(u.speed-12-j*9);drift.y+=5+j
 puff(vent,drift,.58,2.2+j*.44,0xffeadd,true)
 }
 }
 }
 }
 if(kind==='lock')sound(1080,1110,.125,.15,'triangle')
 if(kind==='launch'){kick=2.25;duck=.39;shake=Math.max(shake,.072);burst(3300,180,.76,.56);sound(118,36,.38,.83);sound(670,62,.42,.12,'sawtooth');burst(170,3200,.62,.51)}
 if(kind==='kill'){
 duck=.63;shake=Math.max(shake,.085)
 burst(1800,92,1.6,.57);burst(260,51,1.68,1.04);sound(116,29,.84,.94)
 burst(3470,580,.86,.32);sound(990,893,.165,.24,'triangle');sound(1470,1380,.27,.17)
 }
}
const _trailRight=V(),_trailTmp=V(),_trailPt=V(),_shotDir=V(0,0,1)
function strip(){
 const n=33,p=new Float32Array(n*6),a=new Float32Array(n*2),idx=[],hx=new Float32Array(n),hy=new Float32Array(n),hz=new Float32Array(n)
 for(let i=0;i<n;i++){a[i*2]=a[i*2+1]=1-i/n;let j=i*2;if(i)idx.push(j-2,j-1,j,j,j+1,j-1)}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('alpha',new T.BufferAttribute(a,1));geo.setIndex(idx)
 let mesh=new T.Mesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:'attribute float alpha; varying float q; void main(){q=alpha;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'varying float q; void main(){gl_FragColor=vec4(1.,.93,.85,q*.57);}' }))
 mesh.frustumCulled=false;scene.add(mesh)
 let active=false,lx=0,ly=0,lz=0
 return (point,camera,w,reset,distant=false)=>{
 const step=(w>2.5?5.1:2.1)*(distant?2.1:1)
 if(!w||!point){mesh.visible=false;active=false;return}
 const dx0=point.x-hx[0],dy0=point.y-hy[0],dz0=point.z-hz[0]
 const dxl=point.x-lx,dyl=point.y-ly,dzl=point.z-lz
 if(reset||!active||dx0*dx0+dy0*dy0+dz0*dz0>1681||dxl*dxl+dyl*dyl+dzl*dzl>2916){
  for(let i=0;i<n;i++){hx[i]=point.x;hy[i]=point.y;hz[i]=point.z}
  lx=point.x;ly=point.y;lz=point.z;active=true
 }
 let len=Math.hypot(point.x-lx,point.y-ly,point.z-lz)
 while(len>step){
  const f=step/len
  lx+=(point.x-lx)*f;ly+=(point.y-ly)*f;lz+=(point.z-lz)*f
  hx.copyWithin(2,1,n-1);hy.copyWithin(2,1,n-1);hz.copyWithin(2,1,n-1)
  hx[1]=lx;hy[1]=ly;hz[1]=lz
  len-=step
 }
 hx[0]=point.x;hy[0]=point.y;hz[0]=point.z
 _trailRight.set(.16,1,0).applyQuaternion(camera.quaternion)
 const rx=_trailRight.x,ry=_trailRight.y,rz=_trailRight.z
 for(let i=0;i<n;i++){
  const ww=w*(.05+.018*i),k=i*6,x=hx[i],y=hy[i],z=hz[i]
  p[k]=x-rx*ww;p[k+1]=y-ry*ww;p[k+2]=z-rz*ww
  p[k+3]=x+rx*ww;p[k+4]=y+ry*ww;p[k+5]=z+rz*ww
 }geo.attributes.position.needsUpdate=true;mesh.visible=w>0
 }}
trail=Array.from({length:16},strip)
function effects(dt){
 impacts.step(dt)
 let active=new Set(battle.shots)
 for(let [b,o] of shots)if(!active.has(b)){scene.remove(o);shots.delete(b)}
 for(let b of battle.shots){
 if(!shots.has(b)){
 let o=b.m?rocket():new T.Mesh(shotGeo,smat[b.src.id?1:0])
 if(!b.m){const s=b.src.id?.68:.39;o.scale.set(s,s,b.src.id?12:19)}
 weapons.mount(o,b);scene.add(o);shots.set(b,o)
 }
 let o=shots.get(b);weapons.position(o,b,dt)
 const range=o.position.distanceTo(cam.position)
 // A long round very near the nose camera would clip through the near plane.
 if(!b.m){
 o.visible=range>10
 const size=Math.min(1,range/95)
 o.scale.set((b.src.id?.68:.39)*size,(b.src.id?.68:.39)*size,Math.min(b.src.id?12:19,range*.26))
 }
 o.quaternion.setFromUnitVectors(_shotDir,b.d)
 if(b.m&&dt&&parts.length<MAX_PARTS-25&&range<2400){
 const maxSteps=range>1100?1:3
 const steps=Math.min(maxSteps,Math.ceil(dt*b.speed/9))
 for(let j=0;j<steps;j++){
  _trailTmp.copy(o.position).addScaledVector(b.d,-5-dt*b.speed*j/steps)
  puff(_trailTmp,_trailPt.set(0,2,0),1.02,b.src.id?8.6:5.6,0xffebdd,true)
 }
 }
 }
 const me=battle.me
 if(dt>0&&!me.dead&&me.pos.y<24&&Math.abs(me.d.y)<.22&&land(me.pos.x,me.pos.z)<.1){
 _trailTmp.copy(me.pos).addScaledVector(me.d,-3);_trailTmp.y=.6
 for(let j of [-1,1])puff(_trailTmp,_trailPt.set(-me.d.z*j*16,Math.random()*4+4,me.d.x*j*16),.6,(24-me.pos.y)*.39,0xa8dfef,true,16)
 }
 for(let a of battle.units)if(a.life<a.maxLife*.32&&!a.dead&&Math.random()<dt*20){
 _trailTmp.copy(a.pos).addScaledVector(a.d,-7)
 puff(_trailTmp,_trailPt.set(0,4,0),1.35,10,0x433240,true)
 }
 let write=0
 for(let i=0;i<parts.length;i++){
  const p=parts[i]
  p.time+=dt;const a=p.time/p.span
  if(a>=1){releasePart(p);continue}
  p.vel.y-=p.gravity*dt;p.o.position.addScaledVector(p.vel,dt)
  const dist=cam.position.distanceTo(p.o.position)
  const attenuate=clamp((dist-4)/(p.size*2.65),0,1)
  p.o.material.opacity=(1-a)*(p.fade?.49:1)*attenuate;p.o.scale.setScalar(p.size*(p.gravity===36?1-a*.8:1+a))
  parts[write++]=p
 }
 parts.length=write
}
const held=new Map()
let tapBoost=0
function resetInput(){tapBoost=0;held.clear();clearLights();session?.clear(0);keys={};k={x:0,y:0};mx=my=0;mouseReady=false;lookX=lookY=0;lastMouse=null}
function capture(){
 if(lockPending||document.pointerLockElement||!screen.requestPointerLock||state!=='play')return
 lockPending=true
 try{screen.requestPointerLock()?.catch(()=>{lockPending=false})}catch{lockPending=false}
}
document.addEventListener('pointerlockerror',()=>lockPending=false)
document.addEventListener('pointerlockchange',()=>{
 lockPending=false
 if(document.pointerLockElement===screen){
 if(state!=='play'){document.exitPointerLock();return}
 lockActive=true;mx=my=0;older=performance.now()
 }else{
 if(lockActive&&state==='play')show('pause')
 lockActive=false
 }
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')show('pause')})
let contextLost=false
screen.addEventListener('webglcontextlost',e=>{
 e.preventDefault();contextLost=true
 if(state==='play')show('pause')
 el('msg').innerText='图形设备连接中断，正在等待恢复…';el('msg').hidden=false
})
screen.addEventListener('webglcontextrestored',()=>{
 contextLost=false;el('msg').hidden=true;resize()
})
function resume(){if(contextLost)return
 if(online&&state==='pause'){room.resume();return}
 show('play');if(!online)capture()
}
function show(s){
 if(s==='pause'&&state==='play'&&online)room.pause()
 resetMeter();state=s;dirty=true;updateKeys(mode,false)
 orbitCam=null;el('snap').hidden=true;syncMusic()
 el('menu').hidden=s!=='menu';el('modal').hidden=['play','menu'].includes(s)
 el('quality').hidden=s!=='menu';el('mixer').hidden=s==='play';screen.style.cursor=s==='play'?'none':'default'
 if(s!=='play'){screen.style.cursor='default';lockActive=false}
 if(s==='menu'){impacts.clear();describe();for(let o of shots.values())scene.remove(o);shots.clear();clearParts()}
 if(s!=='play'&&document.pointerLockElement)document.exitPointerLock()
 resetInput()
 if(gain)gain.gain.value=0
 if(el('modal').hidden)return
 let guide=s==='guide',over=s==='over'
 el('title').innerText=guide?'飞行手册':over?battle.over:'飞行暂停'
 el('resume').innerText=guide?'知道了':over?'再飞一局':'继续飞行'
 el('pauseSettings').hidden=s!=='pause';el('retry').hidden=guide||over;el('back').hidden=guide
 if(online){
  el('retry').hidden=true;el('back').innerText=over?'返回房间':'结束本局'
  el('resume').disabled=s==='pause'&&room.waiting
  if(over){el('resume').innerText='返回房间';el('back').hidden=true}
  if(s==='pause'){el('title').innerText=room.waiting?'对方暂停中':'联机暂停';el('resume').innerText=room.waiting?'等待对方继续':'继续飞行';el('pauseSettings').hidden=room.waiting}
 }
 if(over&&battle.duel){
 const out=battle.units.find(u=>u.dead||u.life<=0)
 const survivor=battle.units[battle.winner]
 const loss={hit:'被击落',land:'撞山',sea:'坠海',bridge:'撞桥'}[out?.loss]||'坠毁'
 const rows=[['对战方式',online?'真人联机':'人机单挑 · '+ranks[difficulty]],['本局用时',battle.time.toFixed(1)+' 秒'],['战况',(out===battle.me?'我方':'对方')+loss],['胜方耐久',survivor.life+' / '+survivor.maxLife]]
 el('info').innerHTML=rows.map(([a,b])=>'<div class="row"><strong>'+a+'</strong>'+b+'</div>').join('')
 return
 }
 if(over&&battle.race){
 const r=battle.race
 const medal=r.elapsed<=r.route.target?'金牌':r.elapsed<=r.route.target*1.3?'银牌':r.elapsed<=r.route.target*1.8?'铜牌':'完赛'
 el('title').innerText=r.newRecord?'个人新纪录':'穿越完成'
 let stats=[['赛道',r.route.name+'　/　'+medal],['驾驶',battle.me.name],['总成绩',stamp(r.elapsed)],['精准穿越',r.perfect+' / '+r.current],['回退罚时','+'+r.penalty+' 秒'],['个人最佳',stamp(r.newRecord?r.elapsed:r.best.time)]]
 el('info').innerHTML=stats.map(([a,b])=>'<div class="row"><strong>'+a+'</strong>'+b+'</div>').join('')+'<div class="fine">'+(r.saved?'下次挑战时可与最佳航迹同飞。':'本次记录仅在当前页面有效。')+'</div>'
 return
 }
 let info=over?battle.units.slice().sort((a,b)=>b.score-a.score).map(u=>[(battle.team?(u.side===0?'友　':'敌　'):'')+u.name,u.score+' 击落　'+u.deaths+' 坠毁']):[
 ['抬头 · 俯冲 · 左转 · 右转',['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].map(key).join('　')],
 ['加速 · 减速 · 加力',['KeyW','KeyS','ShiftLeft'].map(keysFor).join('　')],
 ['左右滚转 · 切换目标',key('KeyA')+' / '+key('KeyD')+'　 '+key('KeyQ')],
 ['辅助追击 · 鼠标捕获','按住 '+key('KeyR')+'　'+key('KeyL')],
 ['航炮 · 导弹 · 齐射',keysFor('KeyJ')+'　'+keysFor('KeyK')+'　'+keysFor('Salvo')],
 ['干扰弹 · 切换镜头',key('Space')+'　'+key('KeyC')],
 ['环视 · 隐藏界面 · 键位提示 · 暂停','按住 '+key('AltLeft')+'　'+key('KeyP')+'　'+key('KeyH')+'　Esc'],
 ['计时领航 · 回退 · 影子','按住 '+['KeyR','KeyB','KeyG'].map(key).join('　')],
 ...(online?[]:[['定格摄影 · 保存照片',key('KeyV')+'　'+key('KeyX')]]),
 online?['静音 · 配乐 · 全屏',['KeyM','KeyN','KeyF'].map(key).join('　')]:['天空 · 静音 · 配乐 · 全屏',['KeyT','KeyM','KeyN','KeyF'].map(key).join('　')]]
 el('info').innerHTML=info.map(([a,b])=>'<div class="row '+(over&&a.endsWith(battle.me.name)?'me':'')+'"><strong>'+a+'</strong>'+b+'</div>').join('')+(over?'':'<div class="fine">使用 '+['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].map(key).join(' / ')+' 控制方向（也可移动鼠标转向），按住 '+key('KeyR')+' 辅助追击，松开可恢复。休闲模式不限时。<br>飞入低云或绕山能打断锁定。黄色框表示锁定，虚线小圆点是航炮提前量。<br>来袭导弹在 235 米内时释放干扰弹，返还 45% 加力，冷却减半。</div>')
 if(over){
 const acc=battle.local.shotCount?Math.round(100*battle.local.hits/battle.local.shotCount)+'%':'—'
 el('info').insertAdjacentHTML('afterbegin','<div class="summary">'+ranks[difficulty]+'　·　'+Math.floor(battle.time)+' s　 /　航炮命中率 '+acc+'　 /　最高连击 '+battle.local.bestCombo+'<br>干扰成功 '+battle.local.evades+' 枚　 /　极限反制 '+battle.local.clutch+' 次</div>')
 }
}
function start(config){
 if(online&&!config){
 if(el('play').disabled&&state==='menu')return
 if(state==='over'){room.leave();return}
 startAudio();room.prepare(plane);return
 }
 cameraLens.reset();weapons.reset();kick=duck=0;impacts.clear();startAudio();sound(290,720,.3)
 battle=createMatch(online?{mode:'duel',level:1,capacity:2,...config}:{mode,seed:Math.floor(performance.now()*103),level:difficulty,planes:[plane],route,unlimited:prefs.unlimited});photo=false;view=0;cameraYaw=cameraPitch=shake=0;fov=58
 if(online){
  mode=battle.mode;cameraYaw=battle.me.yaw;el('setup').close()
  if(battle.duel&&config.planes[1]!=null){
   scene.remove(craft[1]);craft[1]=opponents[config.planes[1]];scene.add(craft[1])
  }
 }
 clearParts();resume()
}
const opponents=online?fleet.map(spec=>jet(true,spec.paint,spec)):[]
const dogDialog=el('roomGuide')
function syncNetworkState(){
 const connected=typeof navigator==='undefined'||navigator.onLine!==false
 const lanBtn=el('duelLAN'),desc=el('duelLANDesc'),badge=el('duelLANBadge'),status=el('netStatus')
 if(!lanBtn)return
 lanBtn.disabled=!connected
 if(desc)desc.textContent=connected?'支持 1V1 狗斗、多人混战、4V4 小队（AI 补位）':'当前无网络，联机模式不可用，仅支持单机模式'
 if(badge)badge.textContent=connected?'LAN　❯':'离线'
 if(status)status.textContent=connected?'网络已连接 · 真人联机可用':'当前离线 · 仅可使用单机模式，联网后自动解锁联机'
}
addEventListener('online',syncNetworkState)
addEventListener('offline',syncNetworkState)
syncNetworkState()
function dogPanel(lan){
 if(lan&&el('duelLAN')?.disabled)return
 el('duelChoice').hidden=lan;el('lanHelp').hidden=!lan
 if(dogDialog.open)el(lan?'lanBack':'duelAI').focus()
}
if(online)el('duel').innerText='1V1 狗斗'
el('duel').onclick=()=>{
 if(online){room.setMode('duel');return}
 syncNetworkState();dogPanel(false);dogDialog.showModal()
}
el('duelAI').onclick=()=>{
 dogDialog.close();mode='duel'
 for(const btn of el('choices').children)btn.classList.toggle('on',btn.id==='duel')
 describe();el('play').focus()
}
el('duelLAN').onclick=()=>dogPanel(true)
el('lanBack').onclick=()=>dogPanel(false)
el('closeDog').onclick=()=>dogDialog.close()
el('pickBlue').onclick=()=>{if(online)room.setTeam(0)}
el('pickRed').onclick=()=>{if(online)room.setTeam(1)}
el('pickAuto').onclick=()=>{if(online)room.setTeam('auto')}
el('blueCap').onclick=()=>{
 if(!online||!room.host)return
 const [b,r]=room.teamSizes
 const nextB=b>=7?1:b+1
 const nextR=Math.min(r,8-nextB)
 room.setTeamSizes(nextB,Math.max(1,nextR))
}
el('redCap').onclick=()=>{
 if(!online||!room.host)return
 const [b,r]=room.teamSizes
 const nextR=r>=7?1:r+1
 const nextB=Math.min(b,8-nextR)
 room.setTeamSizes(Math.max(1,nextB),nextR)
}
el('play').onclick=()=>start();el('guide').onclick=()=>show('guide')
el('resume').onclick=()=>state==='guide'?show('menu'):state==='over'?start():resume()
el('retry').onclick=()=>start();el('back').onclick=()=>online?room.leave():show('menu')
el('sound').onclick=()=>{muted=!muted;refresh();syncMusic()}
for(let btn of document.querySelectorAll('#choices button[data-mode]'))btn.onclick=()=>{
 if(online){room.setMode(btn.dataset.mode);return}
 mode=btn.dataset.mode;for(let b of btn.parentElement.children)b.classList.toggle('on',b===btn)
 describe()
}
function press(e,physical){
 if(el('setup').open||el('roomGuide').open||e.target===el('inviteUrl')&&e.code!=='Escape')return
 const fixed=physical==='Enter'||physical==='Escape'
 if(state==='menu'&&['ArrowLeft','ArrowRight'].includes(physical)){
 if(!e.repeat)choose(physical==='ArrowLeft'?-1:1)
 return
 }
 if(state!=='play'&&physical==='Enter'&&document.activeElement?.tagName==='BUTTON'&&document.activeElement.matches(':focus-visible'))return
 const a=fixed?physical:action(physical)
 if(!a||physical==='Tab'&&state!=='play')return
 if(state==='play'||fixed||['KeyT','KeyN','KeyM','KeyF'].includes(a)&&physical!=='Tab')e.preventDefault()
 if((e.repeat&&a!=='ShiftLeft')||held.has(physical))return
 if(state==='play'){held.set(physical,a);light(physical,true,held)}
 if(keys[a])return
 if(a.startsWith('Arrow')&&!keys.AltLeft)mx=my=0
 if(a==='KeyT'&&(state==='play'||state==='menu'))weather()

 if(a==='KeyN')el('music').click()
 if(a==='KeyM')el('sound').click()
 if(a==='KeyF'){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})}
 if(a==='Escape'){if(state==='pause')resume();else if(online&&state==='over')room.leave();else show(state==='play'?'pause':'menu');return}
 if(a==='Enter'){e.preventDefault();if(state==='menu')start();else if(state!=='play')el('resume').click();return}
 if(state!=='play')return
 if(['Space','AltLeft','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(a))e.preventDefault()
 if(a==='KeyV'){if(!online)freeze();return}
 if(orbitCam){
 if(a==='KeyX')captureStill()
 if(a==='KeyP')el('snap').hidden=!el('snap').hidden
 return
 }
 if(a==='KeyH'){toggleHints();return}
 if(a==='ShiftLeft'&&!battle.me.dead)tapBoost=.46
 keys[a]=true
 if(a==='KeyL'){if(document.pointerLockElement){lockActive=false;document.exitPointerLock();resetInput()}else capture()}
 if(a==='AltLeft'){mx=my=0;lookX=lookY=0}
 if(a==='KeyR')mx=my=0
 if(battle.race&&a==='KeyB')k.reset=true
 if(battle.race&&a==='KeyG')battle.race.showGhost=!battle.race.showGhost
 if(a==='KeyQ')k.q=true
 if(a==='KeyJ')k.tapFire=true
 if(a==='KeyK')k.tapMissile=true
 if(a==='Salvo')k.salvo=true
 if(a==='KeyP')photo=!photo
 if(a==='KeyC')view=(view+1)%3
 if(a==='Space')k.flare=true
}
function release(c){
 const a=held.get(c);held.delete(c);light(c,false,held)
 if(!a||[...held.values()].includes(a))return
 keys[a]=false;if(a==='AltLeft'){mx=my=0;lookX=lookY=0}else if(a==='KeyR')mx=my=0
}
// Recover Shift if the standalone modifier was swallowed or held before takeoff.
// Only infer boost, never trigger another action a player assigned to Shift.
function syncShift(e){
 if(state!=='play'||orbitCam||el('setup').open||!prefs.map.ShiftLeft.includes('ShiftLeft'))return
 if(e.shiftKey||e.getModifierState?.('Shift')){
 if(!held.has('ShiftLeft')&&!held.has('ShiftRight')&&!held.has('ShiftFallback'))press(e,'ShiftFallback')
 }else{
 if(held.has('ShiftFallback'))release('ShiftFallback')
 // A non-modifier key is a second source of truth if a keyup was lost.
 if(e.type==='keydown'){
 for(const side of ['ShiftLeft','ShiftRight'])if(held.has(side))release(side)
 }
 }
}
// Recover Alt if the standalone modifier was swallowed or held before takeoff.
function syncAlt(e){
 if(state!=='play'||orbitCam||el('setup').open||!prefs.map.AltLeft.includes('AltLeft'))return
 if(e.altKey||e.getModifierState?.('Alt')||e.getModifierState?.('AltGraph')){
 if(!held.has('AltLeft')&&!held.has('AltRight')&&!held.has('AltFallback'))press(e,'AltFallback')
 }else{
 if(held.has('AltFallback'))release('AltFallback')
 if(e.type==='keydown'){
 for(const side of ['AltLeft','AltRight'])if(held.has(side))release(side)
 }
 }
}
addEventListener('keydown',e=>{
 const c=keyboardCode(e)
 if(state==='play'&&!el('setup').open&&!el('roomGuide').open&&(c==='AltLeft'||c==='AltRight'||action(c)==='AltLeft'))e.preventDefault()
 if(c==='ShiftLeft'||c==='ShiftRight'){
 press(e,c)
 if(held.has('ShiftFallback'))release('ShiftFallback')
 }else if(c==='AltLeft'||c==='AltRight'){
 press(e,c)
 if(held.has('AltFallback'))release('AltFallback')
 }else{syncShift(e);syncAlt(e);press(e,c)}
},true)
addEventListener('keyup',e=>{
 const c=keyboardCode(e)
 if(state==='play'&&!el('setup').open&&!el('roomGuide').open&&(c==='AltLeft'||c==='AltRight'||action(c)==='AltLeft'))e.preventDefault()
 release(c)
 if(c==='ShiftLeft'||c==='ShiftRight'){
 if(held.has('ShiftFallback'))release('ShiftFallback')
 if(!e.location&&!e.shiftKey){release('ShiftLeft');release('ShiftRight')}
 }else syncShift(e)
 if(c==='AltLeft'||c==='AltRight'){
 if(held.has('AltFallback'))release('AltFallback')
 if(!e.location&&!e.altKey){release('AltLeft');release('AltRight')}
 }else syncAlt(e)
},true)
addEventListener('mousedown',e=>{syncShift(e);syncAlt(e)},true)
addEventListener('mouseup',e=>{syncShift(e);syncAlt(e)},true)
addEventListener('mousemove',e=>{syncShift(e);syncAlt(e)},true)
addEventListener('mousemove',e=>{
 if(state!=='play')return
 const prevMouse=lastMouse;lastMouse={x:e.clientX,y:e.clientY}
 if(orbitCam){
 dirty=true;orbitCam.a+=e.movementX*.006;orbitCam.b=clamp(orbitCam.b+e.movementY*.005,-1.45,1.45);return
 }
 if(keys.AltLeft){
 const scale=2.6*prefs.sensitivity/100/Math.max(550,H)
 const dx=document.pointerLockElement===screen?e.movementX:(prevMouse?e.clientX-prevMouse.x:(e.movementX||e.clientX-W/2))
 const dy=document.pointerLockElement===screen?e.movementY:(prevMouse?e.clientY-prevMouse.y:(e.movementY||e.clientY-H/2))
 lookX=clamp(lookX+dx*scale,-1,1);lookY=clamp(lookY-dy*scale,-1,1)
 older=performance.now()
 return
 }
 if(document.pointerLockElement===screen){
 let scale=2.5*prefs.sensitivity/100/Math.max(550,H)
 mx=clamp(mx+e.movementX*scale,-.98,.98);my=clamp(my-e.movementY*scale,-.98,.98)
 }else{
 let dx=e.clientX*2/W-1,dy=1-e.clientY*2/H
 if(!mouseReady&&Math.abs(dx)+Math.abs(dy)>1)return
 mouseReady=true;mx=clamp(dx*prefs.sensitivity/100,-1,1);my=clamp(dy*prefs.sensitivity/100,-1,1)
 }
 older=performance.now()
})
document.documentElement.addEventListener('mouseleave',()=>{
 if(state==='play'&&!document.pointerLockElement){
 // Leaving the canvas is not a keyboard release. Blur still pauses and resets everything.
 for(const c of held.keys())if(c.startsWith('Mouse')||c==='ShiftFallback'||c==='AltFallback')release(c)
 mx=my=0;mouseReady=false;lastMouse=null
 }
})
screen.onmousedown=e=>{if(state==='play'&&e.button<=2){if(online&&!document.pointerLockElement)capture();press(e,mouseCode(e.button))}}
addEventListener('mouseup',e=>release(mouseCode(e.button)))
document.oncontextmenu=e=>e.preventDefault()
addEventListener('blur',()=>{if(state==='play')show('pause')})
function fly(dt){
 if(lockActive&&!keys.AltLeft&&performance.now()-older>140){mx*=Math.exp(-dt*2.48);my*=Math.exp(-dt*2.48)}
 let deadzone=v=>Math.sign(v)*Math.pow(clamp((Math.abs(v)-.03)*1.53,0,1),1.26)
 Object.assign(k,{x:keys.AltLeft?0:deadzone(mx),y:keys.AltLeft?0:deadzone(my)*(prefs.invert?-1:1),w:keys.KeyW,s:keys.KeyS,shift:!!keys.ShiftLeft||tapBoost>0,a:keys.KeyA,d:keys.KeyD,left:keys.ArrowLeft,right:keys.ArrowRight,up:keys.ArrowUp,down:keys.ArrowDown})
 const input={...k,follow:keys.KeyR,fire:keys.KeyJ,missile:keys.KeyK,salvo:k.salvo||!!keys.Salvo}
 // A short press survives keyup between browser frames. Braking still wins.
 tapBoost=Math.max(0,tapBoost-dt)
 let wasDead=battle.me.dead
 const frame=inputFrame(++sequence,input)
 if(online){room.input(frame);room.apply(battle,fx)}
 else{session.submit(0,frame);session.advance(dt)}
 if(battle.me.dead||battle.me.boostBlock||battle.race?.count>0)tapBoost=0
 k.reset=k.q=k.flare=k.tapFire=k.tapMissile=k.salvo=false
 if(wasDead&&!battle.me.dead){cameraLens.reset();weapons.reset();mx=my=0;lookX=lookY=0;cameraYaw=battle.me.yaw;cameraPitch=battle.me.pitch}
 const pulse=battle.local.closest<=235?7:3
 if(battle.local.incoming&&Math.floor(clock*pulse)>Math.floor((clock-dt)*pulse))sound(pulse===7?1140:865,pulse===7?1140:865,.095,.165,'square')
 if(battle.over&&state!=='over')show('over')
 let u=battle.me
 if(!engine)return; engine.playbackRate.value=.5+u.speed/245
 engineFilter.frequency.setTargetAtTime(210+u.speed*1.1+u.boost*380+Math.abs(u.turnSpeed)*120,audio.currentTime,.055)
 gain.gain.value=state==='play'&&!u.dead?.26+u.boost*.35:0
}
function draw(dt){
 let home=state==='menu'||state==='guide',u=battle.me
 let pos=home?V(0,132,1030):u.pos
 let dir=home?V(0,0,-1):u.d,rot=home?.21+.08*Math.sin(clock*.47):u.roll+u.bank
 let orbit=keys.AltLeft?lookX*3.12:0,elev=keys.AltLeft?lookY*1.13:0
 cameraYaw=wrap(cameraYaw+wrap(u.yaw-cameraYaw)*(1-Math.exp(-dt*15)))
 cameraPitch=mix(cameraPitch,u.pitch,1-Math.exp(-dt*18))
 let lag=home||view===2||keys.AltLeft?0:1
 let heading=home?-.055+.037*Math.sin(clock*.19):u.yaw+orbit+lag*clamp(wrap(cameraYaw-u.yaw),-.11,.11)
 let pitch=home?-.036:clamp(u.pitch+elev+lag*clamp(cameraPitch-u.pitch,-.08,.08),-1.53,1.53)
 let q=new T.Quaternion().setFromEuler(new T.Euler(pitch,-heading,home?0:u.bank*.28,'YXZ'))
 cam.quaternion.copy(q)
 shake=Math.max(0,shake-dt)
 if(dt&&duck){duck=Math.max(0,duck-dt*1.38);mixVolume()}
 const recoil=!home&&!orbitCam&&!u.dead?kick*prefs.motion/100:0
 if(recoil)cam.rotateX(recoil*.004)
 kick*=Math.exp(-dt*29)
 if(shake&&!home&&!orbitCam){cam.rotateY(shotJitter());cam.rotateX(shotJitter())}
 function shotJitter(){return (Math.random()-.5)*shake*.11*prefs.motion/100}
 const canThrust=!keys.KeyS&&!(battle.race&&keys.KeyR)&&!u.dead
 const phase=skyPhase(tone,home?clock:battle.time)
 const rush=home?{spread:0,dolly:0,intensity:0}:cameraLens.step(u,dt,canThrust&&keys.KeyW,u.thrust&&!u.dead,prefs.zoom/100,()=>{
 if(state==='play'){burst(235,2360,.78,.72);burst(2020,380,.43,.62);sound(67,141,.4,.45,'triangle')}
 })
 fov=mix(fov,(view===1?65:58)+rush.spread,1-Math.exp(-dt*16))
 cam.fov=home?54:fov+recoil*.75;cam.updateProjectionMatrix()
 let offset=home?V(-6.25,4.55+Math.sin(clock*.5)*.44,Math.max(21.8,36/cam.aspect)):view===2?V(0,.5,-7):view===1?V(0,6,26):V(0,3.65,17.2)
 offset.z+=recoil*.32+(view===2?0:rush.dolly);cam.position.copy(pos).add(offset.applyQuaternion(q));cam.position.y=Math.max(3,cam.position.y)
 if(!home&&u.dead)impactCamera(cam,u)
 if(orbitCam){
 const {a,b,radius}=orbitCam
 cam.fov=48;cam.updateProjectionMatrix()
 cam.position.set(-Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(radius).add(pos)
 cam.position.y=Math.max(2,cam.position.y)
 cam.lookAt(pos)
 }
 cam.updateMatrixWorld()
 for(let i=0;i<8;i++){
 let a=battle.units[i],o=craft[i]
 o.visible=home?i===0:!!a&&!a.dead&&!!(i||view!==2||orbitCam)
 if(o.visible){
 o.position.copy(i?a.pos:pos);o.rotation.set(home?-.035:a.pitch,home?-.29:-a.yaw,i?a.bank:rot,'YXZ')
 o.burn(home?.61:a.boost,clock,phase)
 }
 if(o.visible&&!home)o.updateWorldMatrix(false,false)
 const distant=i>0&&o.visible&&!home&&o.position.distanceToSquared(cam.position)>2250000
 for(let j=0;j<2;j++){
 let pt=o.visible&&!home?_trailPt.set(j?7.45:-7.45,0,3.68).applyMatrix4(o.matrixWorld):null
 // Hidden planes have no trails.
 trail[2*i+j](pt,cam,o.visible&&!home?(i?3:1.2+Math.abs(rot)+(a.highG?2.4:0)+rush.intensity*.97):0,home,distant)
 }}
 if(home){for(let o of shots.values())o.visible=false;for(let p of parts)p.o.visible=false}
 else effects(dt)
 tick(cam,clock,phase)
 showCourse(home?null:battle.race);renderer.render(scene,cam)
 g.clearRect(0,0,W,H)
 if(state==='play'&&!orbitCam&&!u.dead&&!keys.AltLeft){
 wind(g,W,H,clock,rush.intensity,u.turnSpeed,u.climbSpeed)
 weapons.draw(g,W,H,battle,cam,shots,view===2)
 }
 updateKeys(mode,state==='play'&&!photo&&!orbitCam&&!u.dead,!!battle.race?.best,held)
 if(state==='play'&&!photo&&!orbitCam)paint(g,W,H,battle,cam,mx,prefs.invert?-my:my,muted,keys.AltLeft,fps,quality===0)
}
if(location.hash==='#ambre')document.querySelector('[data-mode=free]').click()
battle=createMatch({mode:'free'});show('menu')
room=roomClient({
 menu(){el('setup').close();show('menu')},
 rule(on){roomRule=on;refreshRule()},
 roomState({mode:m,level:lv}){
  mode=m;difficulty=lv
  document.querySelector('#level span').textContent=ranks[difficulty]
 },
 start,
 pause(){show('pause')},
 resume(){el('setup').close();show('play')},
 finish(){room.apply(battle,fx);el('setup').close();show('over')}
})
function frame(t){
 if(contextLost){last=t;requestAnimationFrame(frame);return}
 if(!dirty&&(orbitCam||state==='menu'&&t-last<32||state!=='menu'&&state!=='play')){
  last=state==='menu'?last:t
  requestAnimationFrame(frame);return
 }
 const dt=Math.min(.075,Math.max(.001,(t-last)/1000));last=t;dirty=false
 if(state==='play'&&!orbitCam){measure(t);fly(dt)}
 if(state==='play'||state==='menu'){if(!orbitCam)clock+=dt;draw(orbitCam?0:dt);el('msg').hidden=true}
 else draw(0)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
