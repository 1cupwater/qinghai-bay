import {key,keysFor,prefs} from './bindings.js'
import {V,clamp,tau,wrap} from './common.js'
import {gunLead} from './sim.js'
import {raceHUD} from './courseview.js'
let salvoCacheBattle=null,salvoCacheAt=-1,salvoCache=[]
export function paint(g,W,H,b,c,mx,my,muted,looking,fps=0,fine=false){
 let u=b.me,target=b.local.target,sc=clamp(Math.min(W/1440,H/810),.62,1.8)
 let locks
 if(b.free||u.dead||u.salvoCD>0){locks=[]}
 else{
  if(salvoCacheBattle!==b||b.time<salvoCacheAt||b.time-salvoCacheAt>=.1){
   salvoCacheBattle=b;salvoCacheAt=b.time;salvoCache=b.salvoTargets(u)
  }
  locks=salvoCache.filter(v=>!v.dead)
 }
 g.save();g.scale(sc,sc);W/=sc;H/=sc
 let x=W/2,y=H/2,w='#fff9f2',orange='#ffab42',red='#ff5847',ally='#61edfa'
 g.shadowColor=fine?'#0a102988':'#0a102966';g.shadowBlur=fine?3.5:0;g.shadowOffsetY=1;g.lineJoin='round'
 function text(str,a,d,size=17,col=w,align='center',num=false){
 g.textAlign=align;g.textBaseline='middle';g.fillStyle=col;g.font=(num?'italic 900 ':'bold ')+size+'px Arial,"Microsoft YaHei"';if(size<=19){g.lineWidth=1.6;g.strokeStyle='#12162b30';g.strokeText(str,a,d)}g.fillText(str,a,d)
 }
 function line(a,d,endX,endY,col=w,sz=1.1){
 g.lineWidth=sz;g.strokeStyle=col;g.beginPath();g.moveTo(a,d);g.lineTo(endX,endY);g.stroke()
 }
 function ring(a,d,r,col=w,l=.9,start=0,end=tau){
 g.strokeStyle=col;g.lineWidth=l;g.beginPath();g.arc(a,d,r,start,end);g.stroke()
 }
 function bar(a,d,L,p,col,sz=3){
 g.fillStyle='#0f173052';g.fillRect(a,d,L,sz);g.fillStyle=col;g.fillRect(a,d,L*clamp(p,0,1),sz)
 }
 if(prefs.showFPS&&fps)text(fps+' FPS',42,b.race?110:b.unlimited?134:108,14,fps<45?'#ffbc78':'#fff9f2','left',true)
 if(b.race)raceHUD(g,W,H,b,c,{text,bar,line,ring})
 else{
 const tm=Math.floor(b.time)
 text(b.duel?(b.multiseat?'1V1   /   真人':'1V1   /   人机'):b.free?'FREE   /   晴海湾':(b.team?'TEAM  ':'SCORE  ')+String(b.total(u)).padStart(2,'0')+' / '+(b.team?'20':'10'),40,42,28,w,'left',true)
 const rivalSample=b.units.find(t=>t.side!==u.side)||b.units[1]
 text(b.duel?'敌机耐久  '+Math.ceil(100*b.units[1].life/b.units[1].maxLife)+'%　 /　单命':b.free?'自由飞行　　'+key('KeyP')+'  隐藏界面':b.team?'敌方击落  '+(rivalSample?b.total(rivalSample):0):'排名  '+(1+b.units.filter(t=>t.score>u.score).length)+'  /  '+b.units.length,41,78,16,w,'left')
 text([Math.floor(tm/60),tm%60].map(i=>String(i).padStart(2,'0')).join(':'),W-40,42,30,w,'right',true)
 b.feed.filter(f=>b.time-f.t<5).forEach((f,i)=>text(f.text,W-40,82+i*24,15,f.focus?orange:w,'right'))
 if(muted)text('静音',W-151,42,12,w,'right')
 if(u.dead){
 const headline=u.loss==='hit'?'被 '+u.attacker+' 击落':u.loss==='sea'?'坠入海面':u.loss==='bridge'?'撞上大桥':'撞击地形'
 const top=H*.755,progress=clamp(1-u.dead/2.7,0,1)
 g.fillStyle='#131731a8';g.fillRect(x-160,top,320,89)
 text(headline,x,top+27,23,'#ffe4bd')
 text('重新出击   /   '+(Math.ceil(u.dead*10)/10).toFixed(1)+' s',x,top+61,16)
 bar(x-160,top+87,320,progress,orange,3)
 g.restore();return
 }
 let rx=117,ry=H-116
 g.fillStyle='#0e17332b';g.beginPath();g.arc(rx,ry,78,0,tau);g.fill()
 for(let r of [27,52,78])ring(rx,ry,r,r===78?'#fff9f28c':'#ffffff30',r===78?1:.75)
 line(rx-78,ry,rx+78,ry,'#ffffff30',.75);line(rx,ry-78,rx,ry+78,'#ffffff30',.75)
 text('▲',rx,ry,15,'#fff9f2dd')
 for(let v of b.units){
 if(u===v||v.dead)continue
 let d=v.pos.clone().sub(u.pos),a=Math.atan2(d.x,-d.z)-u.yaw,R=Math.min(73,d.length()/35),D=d.length()
 let friendly=u.side===v.side,focus=v===target,color=friendly?ally:focus&&b.local.lock>=1?orange:focus?'#ff7258':'#ffab86'
 let xx=rx+Math.sin(a)*R,yy=ry-Math.cos(a)*R
 ring(xx,yy,focus?3.5:2,focus?orange:color,4)
 let p=v.pos.clone().project(c),px=x*(1+p.x),py=y*(1-p.y)
 if(focus&&b.local.blocked)color='#ddd5ce'
 if(p.z>=1||px<45||px>W-45||py<62||py>H-95){
 if(focus){
 const local=v.pos.clone().applyMatrix4(c.matrixWorldInverse)
 let dir=Math.atan2(-local.y,local.x)
 if(local.z>0&&Math.abs(local.x)<local.z*.3)dir=local.x<0?Math.PI:0
 g.save();g.translate(x,y);g.rotate(dir);text('❯',H*.295,0,32,orange);g.restore()
 const ex=x+Math.cos(dir)*H*.295,ey=y+Math.sin(dir)*H*.295
 text((local.z>0?'后方  ':'')+Math.round(D)+' m',ex,ey+29,14)
 }continue
 }
 if(locks.includes(v)){
 g.save();g.strokeStyle='#78fff1cc';g.lineWidth=1.4
 g.strokeRect(px-13,py-13,26,26);g.restore()
 }
 if(!focus){ring(px,py,5.5,color,1.4);if(D<950)text(v.name,px,py-18,13,color);continue}
 let r=clamp(21+4800/D,23,57)
 for(let i of [1,-1])for(let j of [1,-1]){
 line(px+i*r,py+j*r,px+i*(r-10),py+j*r,color,1.8)
 line(px+i*r,py+j*r,px+i*r,py+j*(r-10),color,1.8)
 }
 bar(px-32,py-r-10,64,v.life/v.maxLife,color,2.5)
 text((b.local.blocked?'遮挡　':v.immune>0?'保护　':'')+v.name+'  '+Math.round(D)+' m',px,py-r-24,14)
 if(b.local.lock>0)ring(px,py,r*.82,orange,1.5,-tau/4,tau*(b.local.lock-.25))
 if(!looking&&!b.local.blocked&&!v.immune&&D<1250){
 const lead=gunLead(u,v)?.project(c)
 if(lead&&lead.z<1&&Math.abs(lead.x)<.92&&Math.abs(lead.y)<.86){
 const dx=lead.x*x+x-px,dy=py-y*(1-lead.y),len=Math.hypot(dx,dy)
 if(len>r+22){
 const lx=px+dx,ly=py-dy
 g.save();g.setLineDash([3,6])
 line(px+dx*(r+4)/len,py-dy*(r+4)/len,lx,ly,'#fff9cc80',1.1)
 g.restore()
 ring(lx,ly,6.5,'#fff5abcc',1.3);ring(lx,ly,1.4,'#ffffdf',1.5)
 }
 }
 }
 }
 }
 let center=u.pos.clone().addScaledVector(u.d,620).project(c)
 let ax=x+center.x*x,ay=y-center.y*y
 if(!b.free&&!looking&&!u.dead){
 const mark=b.local.damageMark
 let color=b.local.hit>0?(mark?.kill?red:orange):w
 if(b.local.hit>0){
 const edge=15+48*b.local.hit
 for(let j of [-1,1])for(let i of [-1,1]){
 line(ax+i*8,ay+j*8,ax+i*edge,ay+j*edge,'#31121399',5)
 line(ax+i*8,ay+j*8,ax+i*edge,ay+j*edge,mark?.kill?red:w,3)
 }
 }
 if(mark&&b.time-mark.t<.68){
 const age=b.time-mark.t,pt=mark.pos.clone().project(c)
 if(pt.z<1&&pt.z>0&&Math.abs(pt.x)<.88&&Math.abs(pt.y)<.88){
 g.save();g.globalAlpha=Math.min(1,(.68-age)*4)
 const sx=x*(1+pt.x),sy=y*(1-pt.y)
 text('−'+mark.amount,sx+54,sy+11-46*age,23+7*Math.exp(-age*19),mark.kill?'#ff865a':'#fff3bc','left',true)
 g.restore()
 }
 }
 if(b.local.tracking||b.local.followHeld||b.local.assist<1){
 let txt=b.local.dry?(b.local.assist<.4?'追击冷却':'松开 '+key('KeyR')):(b.local.tracking?'追击中':'辅助追击')
 text(txt,x,H-94,15,b.local.dry?red:w)
 if(b.level>0)bar(x-43,H-79,86,b.local.assist,b.local.dry?red:orange,3)
 }
 ring(ax,ay,16,color,1.1);ring(ax,ay,1,color,1.4)
 for(let j=0;j<4;j++){let a=j*tau/4;line(ax+Math.cos(a)*13,ay+Math.sin(a)*13,ax+Math.cos(a)*23,ay+Math.sin(a)*23,color,1)}
 if(u.hot>0)ring(ax,ay,29,u.cool?red:orange,2,.25*tau,.25*tau+Math.min(1,u.hot)*tau)
 if(u.cool>0)text('航炮冷却　'+u.cool.toFixed(1)+' s',ax,ay+51,15,orange)
 }
 if(!looking&&!b.local.tracking&&Math.abs(mx)+Math.abs(my)>.05){
 let tx=x+mx*x*.42,ty=y-my*y*.42
 line(x,y,tx,ty,'#ffffff2e',.8);ring(tx,ty,5.5,'#ffffffb8',1.4)
 }
 let a=W-44
 text(Math.round(u.speed*3.6),a-79,H-126,52,w,'right',true);text('KM/H',a,H-116,20,w,'right',true)
 const turboColor='#86f3ff'
 const thrustInfo=u.highG?'高 G 急转':u.boostBlock==='brake'?'松开 '+key('KeyS')+' 再加力':u.boostBlock==='guide'?'松开 '+key('KeyR')+' 再加力':u.boostBlock==='empty'?'加力恢复中':u.thrust?'加力中  '+Math.ceil(u.energy*100)+'%':''
 bar(a-203,H-92,203,u.energy,u.heatLock?red:u.thrust?turboColor:orange,u.thrust?5:3.5)
 if(thrustInfo){
 g.save()
 const active=u.thrust
 g.fillStyle=active?'#0a2744a6':'#441a22ad'
 g.fillRect(a-203,H-198,203,31)
 g.fillStyle=active?turboColor:orange;g.fillRect(a-203,H-198,2.5,31)
 if(active){
 for(let j=0;j<3;j++){
 const px=a-186+j*11
 g.globalAlpha=.55+.45*Math.cos(b.time*14-j*1.45)
 line(px,H-188,px+6,H-182,turboColor,2.2);line(px+6,H-182,px,H-176,turboColor,2.2)
 }
 g.globalAlpha=1
 }
 text(thrustInfo,a-11,H-182,16,active?turboColor:'#ffd598','right');g.restore()
 }
 text('ALT  '+Math.round(u.pos.y)+' M',a,H-68,19,w,'right',true)
 if(!b.free){
 text('HP  '+u.life,a-202,H-68,17,w,'left',true)
 bar(a-203,H-48,203,u.life/u.maxLife,u.life>u.maxLife*.35?w:red)
 let remain=time=>(Math.ceil(time*10)/10).toFixed(1)+'s'
 if(b.unlimited)text('∞  无限航炮',41,107,16,'#ffe19d','left')
 text('4AAM  '+key('Salvo')+'  '+(u.salvoCD?remain(u.salvoCD):'锁定 '+locks.length+'/4'),x,H-21,15,'#78fff1')
 text('导弹   '+(u.ms?remain(u.ms):b.local.lock>=1?'已锁定':'就绪')+'       /       干扰弹   '+(u.flare?remain(u.flare):'就绪'),x,H-46,17)
 }
 if(b.local.flash>0){let fade=g.createRadialGradient(x,y,H*.31,x,y,W*.56);fade.addColorStop(0,'rgba(182,12,1,0)');fade.addColorStop(1,'rgba(255,48,10,'+b.local.flash+')');g.fillStyle=fade;g.fillRect(0,0,W,H)}
 if(b.local.warning>0&&b.local.threat){
 let d=b.local.threat.pos.clone().sub(u.pos),a=wrap(Math.atan2(d.x,-d.z)-u.yaw)-Math.PI/2
 ring(x,y,132,'rgba(255,95,60,'+b.local.warning+')',5,a-.45,a+.45)
 }
 if(b.local.award>0) {
 g.save();g.globalAlpha=clamp(b.local.award*2,0,1)
 let Y=H*.24-18*Math.pow(1.85-b.local.award,2)
 text('击落  '+b.local.victim+'   +1',x,Y,24,'#fff2ce')
 if(b.local.combo>1)text(b.local.combo+'  连击',x,Y+32,19,orange)
 g.restore()
 }
 const close=b.local.closest<=235
 if(b.local.incoming&&!u.dead){
 const dir=b.local.bearing-Math.PI/2,col=close?'#ffcf59':'#ff6541'
 ring(x,y,114,col,4,dir-.26,dir+.26)
 g.save();g.translate(x,y);g.rotate(dir)
 for(let i of [-1,1])line(101,0,111,8*i,col,3)
 g.restore()
 }
 let warning=b.local.incoming?('导弹 '+Math.round(b.local.closest)+' m　/　'+(u.flare>0?'干扰弹冷却':close?key('Space')+' · 极限反制':key('Space')+'释放干扰弹')):b.local.counter>0?'极限反制　加力 +45%　干扰弹冷却减半':b.local.spoof>0?'已甩开导弹':Math.hypot(u.pos.x,u.pos.z)>3450?'接近边界 · 自动返航':u.pos.y>1720?'接近升限 · 自动改平':b.local.pullUp?'立即拉升　'+key('ArrowUp')+'':u.pos.y<32&&!b.race?'注意高度':''

 if(warning){
 g.font='bold 19px Arial,"Microsoft YaHei"';const L=g.measureText(warning).width
 g.fillStyle='#3b192894';g.fillRect(x-L/2-15,77,L+30,33)
 line(x-L/2-15,77,x+L/2+15,77,'#ffbe7a55',1)
 text(warning,x,94,19,'#ffedce')
 }
 else if(u.immune>0)text('重生保护　'+u.immune.toFixed(1)+' s',x,53,17,ally)
 if(looking&&!u.dead)text('环视中  ·  移动鼠标观察',x,u.immune>0?28:45,15,'#ffefc8')
 else if(!b.race&&prefs.hints&&b.time<10)text(b.time<4.8?(b.duel&&b.multiseat?'WASD 转向 / 点击捕获鼠标　':(key('ArrowUp')+key('ArrowLeft')+key('ArrowDown')+key('ArrowRight')==='WASD'?'WASD 转向　 ':'移动鼠标或 '+['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].map(key).join('')+' 转向　 '))+key('KeyW')+' / '+key('KeyS')+' 变速　 '+keysFor('ShiftLeft')+' 加力　 Esc 暂停':b.free?'按住 '+key('AltLeft')+' 环视　 '+key('KeyC')+' 切换镜头　 '+key('KeyV')+' 定格摄影':'按住 '+key('KeyR')+' 追击　'+key('KeyJ')+' 航炮　按住 '+key('KeyK')+' 发射导弹　'+key('KeyQ')+' 换目标',x,45,16)
 g.restore()
}
