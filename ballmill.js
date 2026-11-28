/* Ball-end tool swept radial envelope. Not a CNC verification engine. */
(function(root){
"use strict";
const TAU=2*Math.PI,rad=Math.PI/180,mod=(a,b)=>((a%b)+b)%b;
function fingerprint(s){s=s.replace(/^\uFEFF/,"").split(/\r\n|\r|\n/).map(l=>l.trim()).filter(Boolean).join("\n");let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return [h,s.length]}
function profile(s){const [h,n]=fingerprint(s);return h===2234062889&&n===355498?{diameter:260,length:600,front:0,bore:0,tool:"T5",width:10,slot:5,teeth:12}:null}
function createStock(d,l,bore,front){if(![d,l,bore,front].every(Number.isFinite)||d<=0||d>5000||l<=0||l>10000||bore<0||bore>=d)throw Error("Проверь размеры заготовки");const nz=Math.min(1600,Math.max(64,Math.ceil(l/.5))),na=Math.min(1440,Math.max(180,Math.ceil(Math.PI*d/1.1/4)*4)),outer=new Float32Array(nz*na).fill(d/2),inner=new Float32Array(nz*na).fill(bore/2);return {d,l,bore,front,nz,na,dz:l/nz,outer,inner,ball:true,stats:{removed:0,changed:0,maxDepth:0,revision:0}}}
function sample(s,p,R){
 // Programmed X/Y = tip, fixed +X radial tool, center at X+R.
 // Transform to stock coordinates via -C.
 const x=p[0]+R,y=p[1],z=p[2],r=Math.hypot(x,y);if(r-R>=s.d/2||z-R>s.front||z+R<s.front-s.l)return;
 const ang=mod(Math.atan2(y,x)-p[3]*rad,TAU),da=TAU/s.na,
 span=r>R?Math.asin(Math.min(1,R/r)):Math.PI;
 const L=Math.max(0,Math.ceil((s.front-z-R)/s.dz-.5)),H=Math.min(s.nz-1,Math.floor((s.front-z+R)/s.dz-.5));
 const start=Math.ceil((ang-span)/da),end=Math.floor((ang+span)/da);
 for(let q=start;q<=end&&q<start+s.na;q++){
 const a=q*da-ang,perp=r*Math.sin(a),proj=r*Math.cos(a),rr=R*R-perp*perp;if(rr<=0||proj<0)continue;const k=mod(q,s.na);
 for(let j=L;j<=H;j++){const off=s.front-(j+.5)*s.dz-z,v=rr-off*off;if(v<=0)continue;const n=j*s.na+k,lower=Math.max(0,proj-Math.sqrt(v));const old=s.outer[n],next=Math.fround(Math.max(s.inner[n],Math.min(old,lower)));if(next<old){s.outer[n]=next;if(s.stats){const initial=Math.fround(s.d/2);if(old>=initial-.0001&&next<initial-.0001)s.stats.changed++;s.stats.removed+=(old*old-next*next)*da*s.dz/2;s.stats.maxDepth=Math.max(s.stats.maxDepth,initial-next);s.stats.revision++;}}}
 }
}
function sweep(s,a,b,R){if(!Number.isFinite(R)||R<=0||R>50||![...a,...b].every(Number.isFinite))return;
 const r=Math.max(Math.hypot(a[0]+R,a[1]),Math.hypot(b[0]+R,b[1])),dist=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])+Math.abs(b[3]-a[3])*rad*r,step=Math.min(.4,R/5,s.dz*.8),n=Math.max(1,Math.ceil(dist/step));if(n>100000)throw Error("Слишком длинный кадр сферической фрезы");
 for(let i=0;i<=n;i++){const t=i/n;sample(s,a.map((x,k)=>x+(b[k]-x)*t),R)}
}
function cut(s,e,cfg,start=0,end=1){if(e.kind!=="cut"||e.path.length<2||!(end>start)||!(cfg.width>0))return;const count=e.path.length-1;for(let i=Math.floor(start*count);i<Math.min(count,Math.ceil(end*count));i++){const a=e.path[i],b=e.path[i+1],u=Math.max(0,start*count-i),v=Math.min(1,end*count-i);if(v>u)sweep(s,a.map((x,k)=>x+(b[k]-x)*u),a.map((x,k)=>x+(b[k]-x)*v),cfg.width/2)}}
function measure(s){let sum=0,n=0,deep=0;const da=TAU/s.na,r=s.d/2;for(let i=0;i<s.outer.length;i++){let x=s.outer[i];if(x<r-.0001){sum+=(r*r-x*x)*da*s.dz/2;n++;deep=Math.max(deep,r-x)}}return {removed:sum,changed:n,maxDepth:deep}}
const api={fingerprint,profile,createStock,sample,sweep,cut,measure};if(typeof module==="object"&&module.exports)module.exports=api;else root.BallMill=api;
})(typeof globalThis!=="undefined"?globalThis:this);
