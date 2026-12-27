const {chromium,firefox}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path')
;(async()=>{
 const ff=process.argv[2]==='ff'
 const b=await (ff?firefox:chromium).launch(ff?{firefoxUserPrefs:{'webgl.force-enabled':true,'webgl.disabled':false,'media.volume_scale':'0.0'}}:{executablePath:require('./browser.cjs'),args:['--mute-audio']})
 try{
 console.log(process.argv.slice(2),b.version())
 const p=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1.5,offline:true})
 p.on('pageerror',e=>console.log('error',e.message.slice(0,180)))
 p.on('console',m=>{if(/webgl|error|keydown|keyup|mouseleave/i.test(m.text()))console.log(m.text().slice(0,200))})
 await p.addInitScript(()=>{
 for(const ev of ['keydown','keyup','mouseleave'])window.addEventListener(ev,e=>console.log(ev,e.code,e.key,e.shiftKey,e.location),true)
 let fill=CanvasRenderingContext2D.prototype.fillText
 CanvasRenderingContext2D.prototype.fillText=function(s,...a){if(this.canvas.id==='hud'&&this.font.includes('52px'))window.speed=Number(s);return fill.call(this,s,...a)}
 })
 await p.goto(pathToFileURL(path.resolve(process.argv[3]||'../outputs/晴海湾.html')).href)
 console.log(await p.evaluate(()=>{const gl=document.querySelector('#screen').getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info');return [document.getElementById('msg').innerText,ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),document.querySelector('#screen').width]}))
 p.setDefaultTimeout(7000)
 await p.locator('#play').click()
 await p.waitForTimeout(600)
 await p.keyboard.down('ShiftLeft')
 await p.waitForTimeout(750)
 console.log('shift',await p.evaluate(()=>[...document.querySelectorAll('kbd.held')].map(e=>e.textContent).concat([window.speed])))
 await p.keyboard.up('ShiftLeft')
 console.log('fps',await p.evaluate(()=>new Promise(resolve=>{let t0,last,dt=[],n=0;function f(t){if(!t0)t0=t;if(last)dt.push(t-last);last=t;if(t-t0>=4700){resolve({fps:(1000*dt.length/(t-t0)).toFixed(1),p95:dt.sort((a,b)=>a-b)[Math.floor(dt.length*.95)],res:document.querySelector('#screen').width});return}requestAnimationFrame(f)}requestAnimationFrame(f)})))
 }finally{await b.close()}
})()
