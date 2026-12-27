import {rng} from './common.js'
// Actual volumes used by the sky display, fog and target acquisition.
export const banks=[
 [-1480,565,-920,550,144,440], [1520,672,-1610,555,146,520],
 [260,875,1760,920,182,457], [-1690,416,1680,510,112,365],
 [2480,645,1300,695,140,476], [0,1160,-360,780,185,960],
 [-1280,1000,-2760,670,185,405], [1700,420,2600,500,159,444],
 [2620,770,-2260,600,195,736]
]
export function mist({x,y,z}){
 if(y<250)return 0
 let thick=0
 for(let i=0;i<banks.length;i++){
 let b=banks[i],u=(x-b[0])/b[3],v=(y-b[1])/b[4],w=(z-b[2])/b[5]
 thick=Math.max(thick,1-u*u-v*v-w*w)
 }
 return Math.min(1,thick*2)
}
const obstructions=new Map()
function cell(x,z){return Math.floor(x/64)*2048+Math.floor(z/64)}
export function addStructure(x,z,w,d,h){
 const rect={x,z,w,d,h}
 for(let X=Math.floor((x-w-3)/64);X<=Math.floor((x+w+3)/64);X++)
 for(let Z=Math.floor((z-d-3)/64);Z<=Math.floor((z+d+3)/64);Z++){
 let key=X*2048+Z
 if(!obstructions.has(key))obstructions.set(key,[])
 obstructions.get(key).push(rect)
 }}
export function roof(x,z){
 let blocks=obstructions.get(cell(x,z)),top=0
 if(blocks)for(let b of blocks)if(Math.abs(x-b.x)<b.w+2&&Math.abs(z-b.z)<b.d+2)top=Math.max(top,b.h)
 return top
}
export function bridge(x,y,z){
 if(Math.abs(z+600)>18||x<-961||x>1281)return false
 if(y>65&&y<82)return true
 if(y<=65&&Math.abs(x-180*Math.round(x/180))<10&&Math.abs(z+600)<14)return true
 return y<251&&Math.abs(Math.abs(x)-360)<11&&(Math.abs(z+600)>7||Math.abs(y-219)<7)
}
export function ground(x,z){
 let h=0
 for(let i=0;i<mountains.length;i++){
 let m=mountains[i],dx=Math.abs(x-m[0]),dz=Math.abs(z-m[1])
 if(dx>m[2]||dz>m[3])continue
 let d=Math.sqrt((dx/m[2])**2+(dz/m[3])**2)
 h=Math.max(h,(1-d)*m[4])
 }
 if(!h)return 0
 return h*(1+.075*Math.sin(.019*x+.013*z)+.068*Math.cos(z*.031)+.055*Math.sin((x-z)*.043))
}
export function surface(x,z){return Math.max(ground(x,z),roof(x,z))}
export function solid(p){return p.y<surface(p.x,p.z)+2.5||bridge(p.x,p.y,p.z)}
// Objects hide targets, including against AI. Dense clouds interrupt tracking.
export function shadowed(a,b,clouds=true){
 let n=Math.ceil(a.distanceTo(b)/18)
 for(let i=1;i<n;i++){
 let f=i/n,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,z=a.z+(b.z-a.z)*f
 if(y<800&&(y<surface(x,z)+1||bridge(x,y,z)))return true
 if(y>250&&clouds&&mist({x,y,z})>.47)return true
 }
 return false
}
export const mountains=[
 [1260,350,720,1200,335],[1150,-1200,700,980,370],[1850,-420,770,1000,655],
 [-950,-1700,720,780,240],[-1450,650,310,245,111],[-1950,1800,500,630,390],
 [-470,2600,700,475,225],[1200,2050,350,710,290],[-2550,-650,625,1310,505],
 [520,-3080,900,630,460],[3050,1400,600,820,590],[-400,116,170,165,50],
 [540,1550,185,180,39],[-940,-570,200,145,70],[170,-1930,175,320,83]
]

// Both the renderer and headless simulation consume this same bay layout.
// Keep the seed independent from terrain triangulation, weather and cosmetics.
export const houses=[],trees=[],beacons=[[-400,116],[540,1550],[-940,-570]]
export const boulevard=[]
function layout(){
 const rnd=rng(130176767)
 const land=ground
 function pine(x,y,z,r,c){
   trees.push({x,y,z,r,c,variation:Array.from({length:5},()=>rnd())})
 }
 function house(x,y,z,size,i){
   const h=size*(.72+1.07*rnd()),W=size*.69,Z=size*.53,peak=h+size*.34
   const chimney=rnd()<.33,windows=[]
   for(let f=3;f<h-1.3;f+=5)for(let j=0;j<3;j++)windows.push(rnd()<.35)
   houses.push({x,y,z,i,h,W,Z,peak,chimney,windows})
   addStructure(x,z,W,Z,y+peak)
 }
 for(let i=0;i<12800;i++){
 let [x,z,w,d]=mountains[i%mountains.length]
 x+=(rnd()*2-1)*w;z+=(rnd()*2-1)*d
 let y=land(x,z)
 if(y<6||y>440||Math.abs(z+600)<32||Math.abs(x+400)<22&&Math.abs(z-116)<22)continue
 let size=rnd()*10+7
 let neighborhood=x>520&&x<1420||z<-1250&&x<0||x<-1700
 if(neighborhood&&y<205&&rnd()<.56)house(x,y,z,size*1.18,i)
 else pine(x,y-2,z,size,[0x27364e,0x354633,0x303952,0x57633c][i%4])
 }

 for(let j=-55;j<56;j++){
   const z=380+j*17,x=1260-720*Math.sqrt(1-((z-350)/1200)**2)+16
   boulevard.push([x,z,j])
   if(j%2)house(x+27,ground(x+27,z),z,13+rnd()*4,Math.abs(j))
   else pine(x+12,6,z,10,0x37444b)
 }
 for(const [x,z] of beacons)addStructure(x,z,7,7,ground(x,z)+50)
}
layout()
