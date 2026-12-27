const fs=require('fs'),esbuild=require('esbuild')
const music=process.argv.includes('--music-test')
let html=fs.readFileSync('index.html','utf8')
if(music)html=html.replace('<html lang=', '<html data-music-test lang=')
 .replace('晴海湾 │','晴海湾 · 音乐测试版 │')
 .replace('FLIGHT CLUB　·　1.4','FLIGHT CLUB　·　1.4　音乐测试版')
 .replace('本地音乐','音乐选择').replaceAll('固定 · 空战曲','固定 · 竞技曲')
 .replace('空战与计时','竞技模式').replaceAll('>移除<','>重置<')
let code=esbuild.buildSync({entryPoints:['main.js'],bundle:true,charset:'utf8',write:false,minify:true,legalComments:'inline',loader:{'.png':'dataurl','.jpg':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
let str=html.replace('<!--bundle-->',()=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>\n<!-- '+fs.readFileSync('node_modules/three/LICENSE','utf8')+' -->')
fs.mkdirSync('../outputs',{recursive:true})
if(music){
 fs.writeFileSync('../outputs/Qinghai-Bay-Music.html',str)
 console.log('Music test edition',str.length)
 return
}
fs.writeFileSync('latest.tmp',str)
fs.renameSync('latest.tmp','../outputs/晴海湾.html')
console.log('QINGHAI BAY',str.length)
esbuild.buildSync({entryPoints:['server.js'],bundle:true,platform:'node',target:'node20',outfile:'../outputs/晴海湾-房间.cjs',legalComments:'inline',charset:'utf8',footer:{js:'/* '+fs.readFileSync('node_modules/ws/LICENSE','utf8')+' */'}})
fs.copyFileSync('host.cmd','../outputs/晴海湾-双人开房.cmd')
