const fs=require('fs'),path=require('path'),esbuild=require('esbuild')
const html=fs.readFileSync('index.html','utf8')
const builtinOnly=process.env.QINGHAI_BUILTIN_MUSIC==='1'||process.argv.includes('--builtin-music')
const customAction=!builtinOnly&&fs.existsSync('custom-action.mp3'),customCalm=!builtinOnly&&fs.existsSync('custom-calm.mp3')
const customMusicPlugin={
 name:'custom-music',
 setup(build){
  if(customAction)build.onResolve({filter:/^\.\/action\.mp3$/},()=>({path:path.resolve('custom-action.mp3')}))
  if(customCalm)build.onResolve({filter:/^\.\/dusk\.mp3$/},()=>({path:path.resolve('custom-calm.mp3')}))
 }
}
;(async()=>{
 let code=(await esbuild.build({
  entryPoints:['main.js'],bundle:true,charset:'utf8',write:false,minify:true,legalComments:'inline',
  loader:{'.png':'dataurl','.jpg':'dataurl','.mp3':'dataurl'},
  plugins:[customMusicPlugin],
  define:{
   __ACTION_NAME__:JSON.stringify(customAction?'Buckshot Roulette':'破空'),
   __CALM_NAME__:JSON.stringify(customCalm?'Ambre':'晚霞'),
   __CUSTOM_MUSIC__:String(customAction||customCalm)
  }
 })).outputFiles[0].text
 let str=html.replace('<!--bundle-->',()=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>\n<!-- '+fs.readFileSync('node_modules/three/LICENSE','utf8')+' -->')
 fs.mkdirSync('../outputs',{recursive:true})
 fs.writeFileSync('latest.tmp',str)
 fs.renameSync('latest.tmp','../outputs/晴海湾.html')
 console.log('QINGHAI BAY',str.length)
 esbuild.buildSync({entryPoints:['server.js'],bundle:true,platform:'node',target:'node20',outfile:'../outputs/晴海湾-房间.cjs',legalComments:'inline',charset:'utf8',footer:{js:'/* '+fs.readFileSync('node_modules/ws/LICENSE','utf8')+' */'}})
 fs.copyFileSync('host.cmd','../outputs/晴海湾-双人开房.cmd')
})()
