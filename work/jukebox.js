// Keep selected songs in a local IndexedDB store, separate from the distributable game.
import actionMusic from './action.mp3'
import calmMusic from './dusk.mp3'
export const musicTest=document.documentElement.hasAttribute('data-music-test')
const slots=['action','calm']
const defaults={action:{preset:'action',name:'破空'},calm:{preset:'calm',name:'晚霞'}}
const tracks={action:actionMusic,calm:calmMusic}
const selected=id=>current(id)||defaults[id]
const isAmbre=name=>/\bambre(?=[^a-z]|$)/i.test(name)
const isCombat=name=>/buckshot[ _-]+roulette/i.test(name)
// The lobby follows Ambre even after the two gameplay slots are swapped.
export const lobbySlot=()=>slots.find(id=>isAmbre(saved[id]?.name))||'lobby'
let previewURL=null
let saved={},edited={},urls={},preview=null,editing=false,changed=false,pending=false
const $=id=>document.getElementById(id)
const current=id=>edited[id]===undefined?saved[id]:edited[id]
export const source=id=>urls[id]||tracks[saved[id]?.preset]
function publish(id,value){
 if(urls[id])URL.revokeObjectURL(urls[id])
 saved[id]=value
 urls[id]=value?.blob?URL.createObjectURL(value.blob):null
}
function database(){
 return new Promise((resolve,reject)=>{
 const r=indexedDB.open(musicTest?'qinghai-music-test-v1':'dusk-sky-local-music',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('tracks')
 r.onerror=r.onblocked=()=>reject(Error('storage'))
 r.onsuccess=()=>resolve(r.result)
 })
}
async function transact(batch){
 const db=await database()
 try{
 return await new Promise((resolve,reject)=>{
 const tx=db.transaction('tracks',batch?'readwrite':'readonly'),store=tx.objectStore('tracks')
 let data={}
 tx.oncomplete=()=>resolve(data);tx.onabort=tx.onerror=()=>reject(Error('storage'))
 if(batch){
 for(const [id,v] of Object.entries(batch))if(v)store.put(v,id);else store.delete(id)
 }else for(const id of slots){
 const r=store.get(id)
 r.onsuccess=()=>{if(r.result?.blob instanceof Blob)data[id]=r.result;else if(musicTest&&slots.includes(r.result?.preset))data[id]=defaults[r.result.preset]}
 }
 })
 }finally{db.close()}
}
function stop(){
 if(preview){preview.pause();preview.removeAttribute('src');preview.load();if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;preview=null}
 for(const id of slots)$(id+'Play').textContent='试听'
}
function paint(){
 for(const id of slots){
 const item=current(id)
 const n=$(id+'Name')
 if(musicTest){
 const song=selected(id)
 n.replaceChildren()
 for(const k of slots)n.add(new Option('内置 · '+defaults[k].name,k))
 if(song.blob)n.add(new Option(song.name,'local'))
 n.value=song.preset||'local';n.title=song.name
 $(id+'Drop').disabled=song.preset===id
 continue
 }
 n.textContent=item?item.name:id==='action'?'内置曲目 · 破空':'内置曲目 · 晚霞'
 n.title=n.textContent
 $(id+'Drop').disabled=$(id+'Play').disabled=!item
 }
 $('exchange').disabled=musicTest?selected('action')===selected('calm'):!current('action')&&!current('calm')
 if(musicTest)$('sourceNote').hidden=!slots.some(id=>isAmbre(selected(id).name)||isCombat(selected(id).name))
}
export function resetSongs(){stop();edited={action:null,calm:null};paint()}
export function beginSongs(){if(musicTest)$('score').pause();editing=true;edited={};paint()}
export function stopSongs(){editing=false;stop();edited={}}
export function saveSongs(){
 stop()
 const batch=edited;edited={}
 if(!Object.keys(batch).length)return Promise.resolve(true)
 changed=true
 for(const [id,v] of Object.entries(batch))publish(id,v)
 return transact(batch).then(()=>true,()=>false)
}
function playable(blob){
 return new Promise((resolve,reject)=>{
 const audio=new Audio(),url=URL.createObjectURL(blob)
 const timer=setTimeout(()=>finish(false),12000)
 function finish(ok){
 clearTimeout(timer);audio.onerror=audio.oncanplay=null
 audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url)
 ok?resolve():reject(Error('decode'))
 }
 audio.oncanplay=()=>finish(true);audio.onerror=()=>finish(false)
 audio.src=url;audio.load()
 })
}
async function readTrack(file){
 if(!/\.(mp3|wav|flac|ogg|m4a|aac|opus)$/i.test(file.name))throw Error('type')
 const blob=new Blob([await file.arrayBuffer()],{type:file.type||'audio/mpeg'})
 await playable(blob)
 return {name:file.name,blob}
}
export function library(sync,volume,setMix){
 if(musicTest){
 for(const id of slots){
 const menu=document.createElement('select')
 menu.id=id+'Name'
 menu.setAttribute('aria-label',id==='action'?'竞技模式曲目':'自由飞行曲目')
 $(menu.id).replaceWith(menu)
 menu.onchange=()=>{
 if(!slots.includes(menu.value))return
 stop();edited[id]=menu.value===id?null:defaults[menu.value];setMix('auto');paint()
 }
 }
 $('songs').querySelector('p').textContent='竞技模式包括混战、小队空战、穿越计时和狗斗。导入的音频只保存在当前浏览器，不会上传。'
 const pair=$('pairFiles')
 $('pairPick').onclick=()=>pair.click()
 pair.onchange=async()=>{
 const files=Array.from(pair.files);pair.value=''
 if(!files.length||pending)return
 if(files.length!==2){$('hint').textContent='请一次选中两首音频，或使用各行的「选择音乐」。';return}
 const draft=edited
 pending=true;stop();$('saveSetup').disabled=true
 $('hint').textContent='正在检查两首音频…'
 try{
 if(isAmbre(files[0].name)||isCombat(files[1].name))files.reverse()
 const [action,calm]=await Promise.all(files.map(readTrack))
 if(edited!==draft)return
 Object.assign(edited,{action,calm});setMix('auto');paint()
 $('hint').textContent='请核对曲目顺序。可以交换曲目，点击「保存设置」后生效。'
 }catch{
 if(edited===draft)$('hint').textContent='有文件无法播放，原来的两首曲目均已保留。'
 }finally{pending=false;$('saveSetup').disabled=false}
 }
 }

 transact().then(data=>{
 if(changed)return
 for(const id of slots)if(data[id])publish(id,data[id])
 if(editing)paint()
 if(Object.keys(data).length)sync()
 }).catch(()=>{})
 for(const id of slots){
 const file=$(id+'File'),play=$(id+'Play')
 $(id+'Pick').onclick=()=>file.click()
 file.onchange=async()=>{
 const f=file.files[0];file.value=''
 if(!f||pending)return
 const draft=edited
 pending=true;stop();$('saveSetup').disabled=true
 $('hint').textContent='正在检查本机音频…'
 try{
 const item=await readTrack(f)
 if(edited!==draft)return
 edited[id]=item
 if($('mix').value!=='both')setMix('auto')
 paint()
 $('hint').textContent='音频已就绪。可先试听，保存后在游戏中播放。'
 }catch{
 if(edited===draft)$('hint').textContent='浏览器无法播放该文件。请选可直接播放的 MP3、FLAC、WAV 或 M4A。'
 }finally{pending=false;$('saveSetup').disabled=false}
 }
 $(id+'Drop').onclick=()=>{stop();edited[id]=null;if(musicTest)setMix('auto');paint();$('hint').textContent='保存后将恢复内置曲目，原文件不受影响。'}
 play.onclick=()=>{
 const playing=play.textContent==='停止'
 stop()
 if(playing||(!musicTest&&!current(id)))return
 const item=selected(id)
 if(item.blob)previewURL=URL.createObjectURL(item.blob)
 const a=preview=new Audio(previewURL||tracks[item.preset])
 a.volume=volume();play.textContent='停止'
 if(!a.volume)$('hint').textContent='当前已静音或配乐音量为零。'
 a.onended=stop
 a.play().catch(()=>{if(preview===a){stop();$('hint').textContent='试听失败，请换一个可播放的音频文件。'}})
 }
 }
 $('exchange').onclick=()=>{
 stop()
 if(musicTest){
 const [a,b]=slots.map(selected)
 edited.action=b.preset==='action'?null:b;edited.calm=a.preset==='calm'?null:a
 setMix('auto');paint();return
 }
 const [a,b]=slots.map(current)
 edited.action=b||null;edited.calm=a||null;paint()
 }
 $('setup').addEventListener('close',stopSongs)
 $('setup').querySelector('nav').addEventListener('click',stop)
}
