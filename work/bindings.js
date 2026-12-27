import {library,beginSongs,saveSongs,resetSongs} from './jukebox.js'
// The simulation receives logical actions only. Bindings live on this device.
const groups=[
 [['ArrowUp','抬头'],['ArrowDown','俯冲'],['ArrowLeft','左转'],['ArrowRight','右转'],['KeyW','加速'],['KeyS','减速'],['KeyA','左滚转'],['KeyD','右滚转'],['ShiftLeft','加力'],['KeyR','追击 / 领航']],
 [['KeyJ','航炮'],['KeyK','导弹'],['Salvo','4AAM 齐射'],['KeyQ','切换目标'],['Space','干扰弹'],['KeyB','回到上一门'],['KeyG','计时赛影子']],
 [['KeyC','切换镜头'],['AltLeft','按住环视'],['KeyL','捕获鼠标'],['KeyP','隐藏界面'],['KeyV','定格摄影'],['KeyX','保存照片'],['KeyT','切换天空'],['KeyF','全屏'],['KeyM','总静音'],['KeyN','配乐开关'],['KeyH','键位提示']]
]
const names=Object.fromEntries(groups.flat())
const labels={ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→',ArrowLeft:'←',Space:'空格',Mouse0:'左键',Mouse1:'中键',Mouse2:'右键',ShiftLeft:'Shift',AltLeft:'Alt',ControlLeft:'Ctrl',Tab:'Tab',Minus:'−',Equal:'=',Comma:',',Period:'.',Slash:'/',BracketLeft:'[',BracketRight:']',Semicolon:'；',Quote:'’',Backslash:'＼',Backquote:'`',CapsLock:'Caps',Home:'Home',End:'End',PageUp:'PgUp',PageDown:'PgDn'}
function label(code){return labels[code]||code.replace(/^(Key|Digit)/,'').replace('Numpad','Num ')}
const valid=c=>typeof c==='string'&&(Object.hasOwn(labels,c)||/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(c))
// Some input methods report a modifier without its physical code.
export function keyboardCode(e){
 if(e.code==='ShiftLeft'||e.code==='ShiftRight'||e.code==='AltLeft'||e.code==='AltRight')return e.code
 if(e.key==='Shift'||e.keyCode===16||e.code==='Shift')return e.location===2?'ShiftRight':'ShiftLeft'
 if(e.key==='Alt'||e.key==='AltGraph'||e.keyCode===18||e.code==='Alt')return e.location===2?'AltRight':'AltLeft'
 return e.code
}
export const normalize=c=>({ShiftFallback:'ShiftLeft',ShiftRight:'ShiftLeft',AltFallback:'AltLeft',AltRight:'AltLeft',ControlRight:'ControlLeft'}[c]||c)
const standard=Object.fromEntries(Object.keys(names).map(a=>[a,[a]]))
standard.KeyJ=['Mouse0','KeyJ'];standard.KeyK=['Mouse2','KeyK']
// KeyF is the stable action id in saved layouts. Its physical key is configurable.
standard.Salvo=['KeyU','Mouse1']
standard.KeyF=['KeyO']
standard.ShiftLeft=['ShiftLeft','KeyZ']
const direct={...standard,ArrowUp:['KeyW'],ArrowDown:['KeyS'],ArrowLeft:['KeyA'],ArrowRight:['KeyD'],KeyA:['KeyQ'],KeyD:['KeyE'],KeyQ:['Tab'],KeyW:['ArrowUp'],KeyS:['ArrowDown'],KeyJ:['KeyJ','Mouse0'],KeyK:['KeyK','Mouse2']}
const presets=[direct,standard]
const storage='dusk.controls.v1'
const initial={layoutVersion:3,showFPS:true,map:direct,mix:'auto',volume:32,effects:80,motion:70,zoom:85,sensitivity:100,invert:false,hints:true,unlimited:false}
const sameMap=(a,b)=>Object.keys(names).every(k=>Array.isArray(a?.[k])&&a[k].join()===b[k].join())
function load(){
 try{
 const v=JSON.parse(localStorage.getItem(storage)||localStorage.getItem('qinghai.public.music.v1'))
 if(!v)return JSON.parse(JSON.stringify(initial))
 if(!Object.hasOwn(v.map,'KeyH')){
 const taken=Object.values(v.map).flat()
 const available=[...'HUIOYZE1234567890BCFGJKLMNPQRTVWXASD'].map(c=>/^[0-9]$/.test(c)?'Digit'+c:'Key'+c)
 v.map.KeyH=[available.find(c=>!taken.includes(c))]
 }
 // Move only the old fullscreen default. Keep custom bindings and allow rebinding F later.
 if(v.layoutVersion===undefined){
 if(v.map.KeyF?.length===1&&v.map.KeyF[0]==='KeyF'){
 const taken=new Set(Object.values(v.map).flat())
 const next=['KeyO','Home','End','PageUp','PageDown',...Array.from('0123456789',d=>'Digit'+d),...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',k=>'Key'+k)].find(c=>!taken.has(c))
 v.map.KeyF=[next]
 }
 v.layoutVersion=initial.layoutVersion
 }
 if(!v.map.Salvo){
 const taken=new Set(Object.values(v.map).flat())
 v.map.Salvo=['KeyU','Mouse1','KeyY','KeyI','Home','End',...Array.from('0123456789',d=>'Digit'+d)].filter(c=>!taken.has(c)).slice(0,2)
 }
 // Upgrade untouched v2 default (classic mouse layout) to the new WASD default.
 if(v.layoutVersion<3){
 if(sameMap(v.map,standard))v.map=JSON.parse(JSON.stringify(direct))
 v.layoutVersion=initial.layoutVersion
 }
 if(typeof v.showFPS!=='boolean')v.showFPS=initial.showFPS
 if(Array.isArray(v.map.ShiftLeft)&&v.map.ShiftLeft.length===1){
 const taken=new Set(Object.values(v.map).flat())
 const free=['KeyZ','KeyU','KeyY',...Array.from('0123456789',d=>'Digit'+d),...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',c=>'Key'+c)].find(c=>c!=='KeyF'&&!taken.has(c))
 v.map.ShiftLeft.push(free)
 }
 if(v.zoom===undefined)v.zoom=initial.zoom
 if(typeof v.unlimited!=='boolean')v.unlimited=false
 if(typeof v.hints!=='boolean')v.hints=true
 const list=Object.values(v.map).flat()
 if(Object.keys(v.map).length===Object.keys(names).length&&
 Object.keys(names).every(k=>Array.isArray(v.map[k])&&v.map[k].length===standard[k].length&&v.map[k].every(valid))&&
 new Set(list).size===list.length&&['auto','action','calm','both'].includes(v.mix)&&typeof v.invert==='boolean'&&
 ['volume','effects','motion','zoom','sensitivity'].every(k=>Number.isInteger(v[k])&&v[k]>=(k==='sensitivity'?30:0)&&v[k]<=(k==='sensitivity'?180:100)))return v
 }catch{}
 return JSON.parse(JSON.stringify(initial))
}
export let prefs=load()
export function toggleCannon(){
 prefs.unlimited=!prefs.unlimited
 try{localStorage.setItem(storage,JSON.stringify(prefs))}catch{}
}
export function toggleHints(){
 prefs.hints=!prefs.hints
 try{localStorage.setItem(storage,JSON.stringify(prefs))}catch{}
}
export const key=a=>label(prefs.map[a][0])
export const keysFor=a=>prefs.map[a].map(label).join(' / ')
export const action=c=>Object.keys(names).find(a=>prefs.map[a].includes(normalize(c)))
export const mouseCode=b=>'Mouse'+b
export function setup(onChange,sync,volume){
 const $=id=>document.getElementById(id),dlg=$('setup'),list=$('bindlist')
 const tabs=[...dlg.querySelectorAll('[data-tab]')],options=$('options')
 const copy=v=>JSON.parse(JSON.stringify(v))
 let tab=0,draft,waiting=null
 const tips=['直接按键可测试输入。点选键位后可改键，加力的两个键均可单独使用。','航炮和导弹各可绑定两个按键，任意一个都能开火。','Esc 暂停和 Enter 确认是固定键，其他操作可以自由调整。','在「音乐选择」中可以更换竞技曲和自由飞行曲。','导入两首可自动配对，也可以逐首选择。试听后点击「保存设置」。']
 function render(msg){
 waiting=null
 $('hintKey').textContent=label(draft.map.KeyH[0])
 tabs.forEach((el,i)=>el.setAttribute('aria-selected',i===tab))
 $('hint').textContent=msg||tips[tab]
 $('layout').value=String(presets.findIndex(m=>Object.keys(names).every(k=>m[k].join()===draft.map[k].join())))
 list.hidden=tab>=3;options.hidden=tab!==3;$('songs').hidden=tab!==4
 list.replaceChildren()
 if(tab>=3)return
 for(const [a,title] of groups[tab]){
 const row=document.createElement('div')
 row.textContent=title
 const slots=document.createElement('span')
 draft.map[a].forEach((code,i)=>{
 const btn=document.createElement('button')
 btn.textContent=label(code);btn.dataset.bind=a;btn.dataset.slot=i
 btn.setAttribute('aria-label',title+' '+label(code))
 btn.onclick=()=>{
 waiting={a,i};btn.textContent='…';btn.classList.add('listen')
 $('hint').textContent='正在设置「'+title+'」　按新键或鼠标左、中、右键，Esc 取消'
 $('catcher').hidden=false
 }
 slots.append(btn)
 })
 row.append(slots);list.append(row)
 }
 }
 function bind(c){
 c=normalize(c)
 if(c==='Escape'){$('catcher').hidden=true;render('已取消本次改键。');return}
 if(!valid(c)){$('hint').textContent='此键不可用，请换一个键，或按 Esc 取消。';return}
 const {a,i}=waiting,old=draft.map[a][i]
 const clash=Object.keys(names).find(k=>draft.map[k].includes(c))
 if(clash)draft.map[clash][draft.map[clash].indexOf(c)]=old
 draft.map[a][i]=c
 $('catcher').hidden=true
 render(names[a]+'　→　'+label(c)+(clash&&clash!==a?'　　 已互换　'+names[clash]+'　→　'+label(old):''))
 }
 dlg.oncancel=e=>{e.preventDefault();if(waiting)bind('Escape');else dlg.close()}
 window.addEventListener('keydown',e=>{
 if(!dlg.open)return
 const code=keyboardCode(e)
 if(!waiting){
 if(tab===0&&!e.repeat&&valid(normalize(code))){
 const a=Object.keys(names).find(k=>draft.map[k].includes(normalize(code)))
 $('hint').textContent='已收到 '+label(normalize(code))+'　·　'+(names[a]||'未绑定')+'　　 加力　'+draft.map.ShiftLeft.map(label).join(' / ')
 }
 return
 }
 e.preventDefault();e.stopImmediatePropagation()
 if(!e.repeat)bind(code)
 },true)
 $('catcher').onmousedown=e=>{e.preventDefault();if(waiting)bind(mouseCode(e.button))}
 dlg.oncontextmenu=e=>e.preventDefault()
 const controls=[$('unlimited'),$('hints'),...options.querySelectorAll('input,select')]
 for(const el of controls)el.oninput=()=>{
 draft[el.id]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value
 if(el.id==='unlimited')$('unlimitedNote').textContent=draft.unlimited?'全场耐久 +50%':'标准耐久'
 if(el.id==='mix')$('order').value=el.value
 if(el.type==='range')el.nextElementSibling.textContent=el.value+'%'
 }
 function setMix(value){$('mix').value=value;$('mix').oninput()}
 $('order').onchange=e=>setMix(e.target.value)
 library(sync,()=>volume()?draft.volume/100:0,setMix)
 function populate(){
 for(const el of controls){
 if(el.type==='checkbox')el.checked=draft[el.id]
 else el.value=draft[el.id]
 el.oninput()
 }
 }
 tabs.forEach((t,i)=>t.onclick=()=>{tab=i;render()})
 $('layout').onchange=e=>{
 draft.map=copy(presets[Number(e.target.value)]);tab=0;render('已载入预设。点「保存设置」后生效。')
 }
 $('defaults').onclick=()=>{draft=copy(initial);resetSongs();populate();render('已恢复默认键位和声音参数。保存后生效。')}
 $('cancelSetup').onclick=()=>dlg.close()
 $('saveSetup').onclick=async()=>{
 const pending=saveSongs()
 prefs=draft;onChange()
 let saved=true
 try{localStorage.setItem(storage,JSON.stringify(prefs))}catch{saved=false}
 $('saveSetup').disabled=true
 const ok=await pending
 $('saveSetup').disabled=false
 if(!dlg.open)return
 if(ok&&saved)dlg.close()
 else{$('hint').textContent='浏览器未能保存全部内容。本页已应用，重新打开可能需要再次设置。';$('cancelSetup').innerText='关闭'}
 }
 $('settings').onclick=$('pauseSettings').onclick=()=>{
 beginSongs();draft=copy(prefs);tab=0;populate();render();dlg.showModal()
 }
}
