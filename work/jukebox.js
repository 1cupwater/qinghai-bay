// Keep selected songs in a local IndexedDB store, separate from the distributable game.
const slots=['action','calm']
let saved={},edited={},urls={},preview=null,editing=false,changed=false,pending=false
const $=id=>document.getElementById(id)
const current=id=>edited[id]===undefined?saved[id]:edited[id]
export const source=id=>urls[id]
function publish(id,value){
 if(urls[id])URL.revokeObjectURL(urls[id])
 saved[id]=value
 urls[id]=value?URL.createObjectURL(value.blob):null
}
function database(){
 return new Promise((resolve,reject)=>{
 const r=indexedDB.open('dusk-sky-local-music',1)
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
 r.onsuccess=()=>{if(r.result?.blob instanceof Blob)data[id]=r.result}
 }
 })
 }finally{db.close()}
}
function stop(){
 if(preview){preview.pause();URL.revokeObjectURL(preview.src);preview=null}
 for(const id of slots)$(id+'Play').textContent='试听'
}
function paint(){
 for(const id of slots){
 const item=current(id)
 const n=$(id+'Name')
 n.textContent=item?item.name:id==='action'?'内置曲目 · 破空':'内置曲目 · 晚霞'
 n.title=n.textContent
 $(id+'Drop').disabled=$(id+'Play').disabled=!item
 }
 $('exchange').disabled=!current('action')&&!current('calm')
}
export function beginSongs(){editing=true;edited={};paint()}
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
export function library(sync,volume,setMix){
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
 if(!/\.(mp3|wav|flac|ogg|m4a|aac|opus)$/i.test(f.name))throw Error('type')
 const blob=new Blob([await f.arrayBuffer()],{type:f.type||'audio/mpeg'})
 await playable(blob)
 if(edited!==draft)return
 edited[id]={name:f.name,blob}
 if($('mix').value!=='both')setMix('auto')
 paint()
 $('hint').textContent='音频已就绪。可先试听，保存后在游戏中播放。'
 }catch{
 if(edited===draft)$('hint').textContent='浏览器无法播放该文件。请选可直接播放的 MP3、FLAC、WAV 或 M4A。'
 }finally{pending=false;$('saveSetup').disabled=false}
 }
 $(id+'Drop').onclick=()=>{stop();edited[id]=null;paint();$('hint').textContent='保存后将移除游戏内的副本，原文件不受影响。'}
 play.onclick=()=>{
 const playing=play.textContent==='停止'
 stop()
 if(playing||!current(id))return
 const a=preview=new Audio(URL.createObjectURL(current(id).blob))
 a.volume=volume();play.textContent='停止'
 if(!a.volume)$('hint').textContent='当前已静音或配乐音量为零。'
 a.onended=stop
 a.play().catch(()=>{if(preview===a){stop();$('hint').textContent='试听失败，请换一个可播放的音频文件。'}})
 }
 }
 $('exchange').onclick=()=>{
 stop();const [a,b]=slots.map(current)
 edited.action=b||null;edited.calm=a||null;paint()
 }
 $('setup').addEventListener('close',stopSongs)
 $('setup').querySelector('nav').addEventListener('click',stop)
}
