import * as T from 'three'
import {V,rng,tau} from './common.js'
import {banks,mist} from './airspace.js'
export const skies=['橘色落日','粉紫晚霞','盛夏晴空','初夜星海','动态昼夜']
// Phase order differs from the original menu order. Smooth once for CPU and GPU.
export const order=[2,0,1,3,2]
export function skyPhase(mode,time){
 if(mode!==4)return order.indexOf(mode)
 const phase=(time%180)/45,i=Math.floor(phase),f=phase-i
 return i+f*f*(3-2*f)
}
const nextColor=new T.Color()
export function blendColor(out,palette,phase){
 const i=Math.floor(phase)%4
 return out.setHex(palette[order[i]]).lerp(nextColor.setHex(palette[order[i+1]]),phase%1)
}
export const ambient=[0xffffff,0xe7c9f4,0xfffcff,0x6c72a8]
export const haze=[0xc498ae,0xd399be,0x97c2e4,0x394779]
export const tint=`
uniform float tone;
uniform float nextTone;
uniform float blend;
vec3 skyAt(vec3 c,float tone){
 if(tone<.5) return c;
 float Y=dot(c,vec3(.27,.6,.13));
 if(tone<1.5)return mix(vec3(.19,.20,.49),vec3(1.22,.55,.73),c.r*.75+Y*.25)+vec3(.05,.35,.25)*pow(Y,4.)+vec3(0.,0.,.24)*(c.b-c.r);
 if(tone<2.5){
 vec3 base=mix(vec3(.054,.31,.68),vec3(.35,.78,.97),Y);
 vec3 lit=mix(vec3(.54,.7,.92),vec3(1.02,1.,.96),smoothstep(.36,.86,Y));
 return mix(base,lit,smoothstep(.37,.94,c.r));
 }
 return vec3(.024,.042,.13)+vec3(.086,.148,.26)*Y+vec3(.26,.12,.12)*pow(c.r,5.);
}
vec3 seaAt(vec3 c,float tone){
 if(tone<.5)return c;
 if(tone<1.5)return c*vec3(1.22,.8,1.13)+vec3(.015,.0,.064);
 if(tone<2.5)return c*vec3(.68,1.28,1.48)+vec3(.0,.10,.07);
 return c*vec3(.26,.31,.51);
}
vec3 grade(vec3 c){return mix(skyAt(c,tone),skyAt(c,nextTone),blend);}
vec3 waterGrade(vec3 c){return mix(seaAt(c,tone),seaAt(c,nextTone),blend);}
float weight(float index){
 return mix(1.-step(.5,abs(tone-index)),1.-step(.5,abs(nextTone-index)),blend);
}
`
export const skyShader=tint+`
varying vec3 w; uniform sampler2D sky;uniform float clock;
float stars(vec3 d,float freq){
 vec3 c=d*freq,st=floor(c),r=fract(c)-.5;
 float n=fract(sin(dot(st,vec3(123.,55.,78.13)))*537.2);
 return step(.94,n)*(1.-smoothstep(.01,.13,length(r)))*(.73+.27*sin(clock*1.7+800.*n));
}
void main(){
 vec3 D=normalize(w-cameraPosition);
 float a=atan(D.x,-D.z),e=asin(clamp(D.y,-1.,1.));
 float x=a/2.52+.48;
 float u=1.-abs(mod(x,2.)-1.);
 float v=e+.065;
 vec2 flow=vec2(.008*sin(clock*.066+3.*e),.0015*sin(clock*.09+3.*a))*smoothstep(.11,.35,e);
 vec3 col=texture2D(sky,vec2(u,v)+flow).rgb;
 float h=smoothstep(.93,1.20,abs(a));
 float backU=.705+.25*sin(a*2.+.14)+.036*cos(a*3.);
 vec3 back=texture2D(sky,vec2(backU,v+.065+.065*sin(a))+flow).rgb*vec3(.90,.93,1.);
 col=mix(col,back,h);
 col=mix(col,vec3(.08,.257,.627),smoothstep(.64,.906,e+.106*h));
 col=mix(vec3(.96,.67,.65),col,smoothstep(-.08,.03,e));
 col=grade(col);
 vec3 sunDir=normalize(vec3(-.490,.12,-.865));
 float disk=length(D-sunDir);
 float sunAz=max(0.,dot(normalize(D.xz+vec2(1e-5)),normalize(sunDir.xz)));
 float hor=exp(-abs(e)*10.5)*smoothstep(-.10,.02,e);
 vec3 horCol=weight(0.)*vec3(.98,.58,.36)+weight(1.)*vec3(.96,.52,.66)+weight(2.)*vec3(.70,.89,.99)+weight(3.)*vec3(.18,.24,.46);
 col+=horCol*hor*(.16+.24*pow(max(sunAz,1e-4),2.2));
 vec3 haloCol=weight(0.)*vec3(1.,.64,.30)+weight(1.)*vec3(1.,.56,.44)+weight(2.)*vec3(.98,.94,.84)+weight(3.)*vec3(.52,.66,.92);
 col+=haloCol*(.22*exp(-disk*3.1)+.09*exp(-disk*1.25));
 col+=weight(0.)*vec3(1.,.74,.42)*(.42*exp(-disk*11.)+.65*(1.-smoothstep(.029,.036,disk)));
 col+=weight(1.)*vec3(.96,.55,.24)*(.65*exp(-disk*10.)+.93*(1.-smoothstep(.033,.038,disk)));
 col+=weight(2.)*vec3(.34,.32,.26)*exp(-disk*12.);
 if(weight(3.)>0.){
  float night=weight(3.);
  col+=night*vec3(.81,.88,.99)*(1.16*(1.-smoothstep(.029,.031,disk))+.16*exp(-disk*13.));
  float mwPlane=abs(dot(D,normalize(vec3(.58,.52,-.63))));
  float mwBand=exp(-mwPlane*5.6)*smoothstep(.05,.34,e);
  float mwWave=.58+.26*sin(D.x*11.+D.z*7.+1.4)+.16*cos(D.y*16.-D.x*9.);
  float mwRift=1.-.42*exp(-mwPlane*22.)*(.5+.5*sin(D.z*13.-D.x*8.));
  col+=night*vec3(.18,.25,.45)*mwBand*mwWave*mwRift;
  col+=night*(stars(D,76.)+stars(D,53.)*.54+stars(D,112.)*mwBand*.45)*smoothstep(.01,.21,e)*vec3(1.,.96,.88);
 }
 gl_FragColor=vec4(col,1.);
}`
// Layered billows use individual lit lobes on a transparent atlas and fixed 3D wind banks.
function puffTexture(seed){
 let rand=rng(seed),canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=384
 let ctx=canvas.getContext('2d')
 function lobe(x,y,r){
 let col=ctx.createRadialGradient(x+18,y+r*.47,r*.12,x,y,r)
 for(let [stop,a] of [[0,.98],[.49,.93],[.78,.73],[.95,.21],[1,0]])col.addColorStop(stop,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=col;ctx.fillRect(x-r,y-r,r*2,r*2)
 }
 for(let i=0;i<76;i++){
 let t=rand()*2-1,high=1-Math.abs(t),r=16+40*rand()+high*36
 lobe(384+t*307,245-(45+99*rand())*high+rand()*37,r)
 }
 let tex=new T.CanvasTexture(canvas)
 return tex
}
export function makeClouds(scene,uniforms){
 const rand=rng(2626),textures=[puffTexture(456),puffTexture(912),puffTexture(1072)],geometry=new T.PlaneGeometry(1,1)
 let mat=textures.map(map=>new T.ShaderMaterial({uniforms:{...uniforms,chunks:{value:map}},transparent:true,depthWrite:false,side:T.FrontSide,
 vertexShader:`varying vec2 p; varying float dist;void main(){p=uv;vec4 v=modelViewMatrix*vec4(position,1.);dist=-v.z;gl_Position=projectionMatrix*v;}`,
 fragmentShader:tint+`
 varying vec2 p; varying float dist; uniform sampler2D chunks;
 float cloudHash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.143,.159,.173));
 q+=dot(q,q.yzx+17.71);return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
 vec2 j=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(cloudHash(j),cloudHash(j+vec2(1.,0.)),f.x),mix(cloudHash(j+vec2(0.,1.)),cloudHash(j+1.),f.x),f.y);
 }
 void main(){
 vec2 xy=p*vec2(18.,9.);
 float billow=noise(xy)*.5+noise(xy*2.1)*.25+noise(xy*4.2)*.15+noise(xy*8.3)*.1;
 float n=texture2D(chunks,p+vec2(.045,.14)*(billow-.5)).a;
 n=smoothstep(.15,.65,n+billow*.49-.26);
 float edge=smoothstep(.01,.26,p.y)*smoothstep(.0,.08,p.x)*(1.-smoothstep(.94,1.,p.x));
 float lit=p.y-.18*p.x+.10*(1.-n)+.55*(billow-.45);
 vec3 rgb=mix(vec3(.61,.51,.73),vec3(1.,.84,.76),smoothstep(.22,.65,lit));
 rgb=mix(rgb,vec3(1.,.68,.63),smoothstep(.37,.42,lit)*.39);
 rgb=mix(rgb,vec3(1.,.87,.70),smoothstep(.56,.61,lit)*.73);
 float f=smoothstep(50.,320.,dist)*(1.-smoothstep(880.,2250.,dist));
 gl_FragColor=vec4(grade(rgb),edge*n*f*.39);
 }`}))
 const layers=[]
 for(let [x,y,z,rx,ry,rz] of banks){
 for(let j=0;j<10;j++){
 let a=j*2.4,d=Math.sqrt(j/10),gx=x+Math.sin(a)*rx*d*.82,gz=z+Math.cos(a)*rz*d*.82
 let q=new T.Mesh(geometry,mat[j%3])
 q.scale.set(rx*(.79+.43*rand()),ry*(1.73+.77*rand()),1)
 q.position.set(gx,y+(rand()-.5)*ry*.55,gz)
 scene.add(q);layers.push(q)
 }}
 const overlay=document.createElement('div')
 overlay.id='cloudMist'
 overlay.style.cssText='position:fixed;inset:0;pointer-events:none;opacity:0;'
 document.body.insertBefore(overlay,document.getElementById('hud'))
 const mistColor=new T.Color()
 let lastTone,lastAlpha=0
 return function(cam,t,tone){
 const v=cam.matrixWorldInverse.elements
 for(let m of layers){
 const {x,y,z}=m.position
 const depth=-(v[2]*x+v[6]*y+v[10]*z+v[14])
 m.visible=depth+.5*(m.scale.x+m.scale.y)>50&&depth-.5*(m.scale.x+m.scale.y)<2250
 if(!m.visible)continue
 m.lookAt(cam.position.x,m.position.y+(cam.position.y-m.position.y)*.42,cam.position.z)
 }
 if(lastTone!==tone){lastTone=tone;overlay.style.background=blendColor(mistColor,[0xffd7da,0xefc3ed,0xebf5ff,0x8793c0],tone).getStyle()}
 const alpha=.61*mist(cam.position)
 if(alpha!==lastAlpha){lastAlpha=alpha;overlay.style.opacity=String(alpha)}
 }
}
