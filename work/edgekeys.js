import {prefs,keysFor,normalize} from './bindings.js'

// Build once per mode or binding change; only redraw a keycap when its key changes.
const panel=document.getElementById('edgeKeys')
const flight=[
 ['抬头 / 俯冲','ArrowUp','ArrowDown'],['左右转向','ArrowLeft','ArrowRight'],
 ['加速 / 减速','KeyW','KeyS'],['左右滚转','KeyA','KeyD'],['加力','ShiftLeft'],['按住环视','AltLeft']
]
const combat=[['航炮','KeyJ'],['锁定导弹','KeyK'],['4AAM 齐射','Salvo'],['切换目标','KeyQ'],['按住追击','KeyR'],['干扰弹','Space']]
const touring=[['切换镜头','KeyC'],['切换天空','KeyT'],['定格摄影','KeyV'],['隐藏仪表','KeyP'],['捕获鼠标','KeyL']]
const race=[['按住领航','KeyR'],['回上一门','KeyB'],['最佳影子','KeyG'],['切换镜头','KeyC'],['隐藏仪表','KeyP']]
let lastMap,lastMode,lastBest
const caps=new Map()
function drawRows(side,rows){
 const column=panel.querySelector('.'+side)
 column.replaceChildren()
 for(const [name,...actions] of rows){
 const row=document.createElement('div'),caption=document.createElement('span')
 caption.textContent=name;row.append(caption)
 const group=document.createElement('div')
 for(const action of actions){
 const labels=keysFor(action).split(' / ')
 for(const [i,code] of prefs.map[action].entries()){
 const cap=document.createElement('kbd')
 cap.textContent=labels[i];cap.dataset.action=action;cap.dataset.code=code
 if(i>0)group.append(' / ')
 group.append(cap);caps.set(code,cap)
 }
 }
 row.append(group);column.append(row)
 }
}
export function updateKeys(mode,visible,hasBest=false,held){
 const hide=!visible||!prefs.hints
 if(panel.hidden!==hide)panel.hidden=hide
 if(hide||lastMode===mode&&lastMap===prefs.map&&lastBest===hasBest)return
 lastMode=mode;lastMap=prefs.map;lastBest=hasBest;caps.clear()
 drawRows('port',flight)
 const actions=mode==='race'?race.map(row=>!hasBest&&row[1]==='KeyG'?['切换天空','KeyT']:row):mode==='free'?touring:combat
 drawRows('starboard',[...actions,['收起提示','KeyH']])
 if(held)for(const code of held.keys())light(code,true,held)
}
export function light(code,on,held){
 const physical=normalize(code),cap=caps.get(physical)
 if(!cap)return
 if(!on&&[...held.keys()].some(c=>normalize(c)===physical))return
 cap.classList.toggle('held',on)
}
export function clearLights(){for(const cap of caps.values())cap.classList.remove('held')}
