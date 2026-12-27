import * as T from 'three'
export const V=(...a)=>new T.Vector3(...a), PI=Math.PI, tau=PI*2, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
export function face(h,p){return V(Math.sin(h)*Math.cos(p),Math.sin(p),-Math.cos(h)*Math.cos(p))}
export function aim(v){return [Math.atan2(v.x,-v.z),Math.atan2(v.y,Math.hypot(v.x,v.z))]}
export function glow(color,size,opacity=1){
 if(!glow.tex){let c=document.createElement('canvas');c.width=c.height=96;let g=c.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48)
 for(let [t,a] of [[0,1],[.16,.74],[.38,.29],[.7,.07],[1,0]])r.addColorStop(t,'rgba(255,255,255,'+a+')')
 g.fillStyle=r;g.fillRect(0,0,96,96);glow.tex=new T.CanvasTexture(c)}
 let o=new T.Sprite(new T.SpriteMaterial({map:glow.tex,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
 o.scale.setScalar(size);return o
}
// Static scenery is batched in a single vertex-coloured mesh.
export class Batch{
 pos=[];col=[]
 tri(a,b,c,t,s=1){
 let q=new T.Color(t).multiplyScalar(s)
 this.pos.push(...a,...b,...c);for(let i=0;i<3;i++)this.col.push(q.r,q.g,q.b)
 }
 quad(a,b,c,d,t,s=1){this.tri(a,b,c,t,s);this.tri(a,c,d,t,s)}
 box(x,y,z,w,h,d,t){
 let l=x-w/2,r=x+w/2,b=y-h/2,u=y+h/2,f=z+d/2,k=z-d/2
 let a=[l,b,f],A=[l,u,f],c=[r,b,f],C=[r,u,f],e=[r,b,k],E=[r,u,k],g=[l,b,k],G=[l,u,k]
 this.quad(a,c,C,A,t,.61);this.quad(c,e,E,C,t,.45);this.quad(e,g,G,E,t,.88);this.quad(g,a,A,G,t,1.14);this.quad(A,C,E,G,t,1.25);this.quad(a,c,e,g,t,.39)
 }
 pillar(x,y,z,r,R,h,n,t){
 let v=(i,d,H)=>[x+d*Math.sin(i*tau/n),H,z+d*Math.cos(i*tau/n)]
 for(let i=0;i<n;i++){let a=v(i,r,y),b=v(i+1,r,y),c=v(i+1,R,y+h),d=v(i,R,y+h)
 this.quad(a,b,c,d,t,.78-.31*Math.sin((i+.5)*tau/n+.5));if(R)this.tri(d,c,[x,y+h,z],t,1.15)}
 }
 mesh(){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))}
}
