/* Shared orthographic camera and depth-tested D10R5 view. */
(function(root){
"use strict";
const TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function orbit(basis,dx,dy,viewport){
 const distance=Math.hypot(dx,dy);
 if(!distance)return basis;
 const angle=distance*Math.PI/Math.max(1,viewport);
 const ax=dy/distance,ay=dx/distance,c=Math.cos(angle),s=Math.sin(angle),t=1-c;
 const axes=basis??[[1,0,0],[0,1,0],[0,0,1]];
 // Rotate about the screen-plane axis perpendicular to the drag.
 return axes.map(([x,y,z])=>{
  const along=(ax*x+ay*y)*t;
  return [x*c+ay*z*s+ax*along,y*c-ax*z*s+ay*along,z*c+(ax*y-ay*x)*s];
 });
}
function camera(rot,tilt,mid,phase,basis){
 const cr=Math.cos(rot),sr=Math.sin(rot),ct=Math.cos(tilt),st=Math.sin(tilt);
 function direction(x,y,z){
  const q=x*cr-y*sr,v=x*sr+y*cr,u=z*ct-q*st,w=z*st+q*ct;
  if(!basis)return [u,v,w];
  const [right,up,depth]=basis;
  return [
   u*right[0]+v*up[0]+w*depth[0],
   u*right[1]+v*up[1]+w*depth[1],
   u*right[2]+v*up[2]+w*depth[2]
  ];
 }
 function world(x,y,z){return direction(x,y,z-mid)}
 function stock(r,a,z){a+=phase;return world(r*Math.cos(a),r*Math.sin(a),z)}
 return {world,stock,direction};
}
function toolPoints(p,R){return {tip:[p.x,p.y,p.z],center:[p.x+R,p.y,p.z],end:[p.x+R+30,p.y,p.z]}}
function withinBlank(s,p,R){if(![p.x,p.y,p.z,R].every(Number.isFinite))return false;return Math.hypot(p.x+R,p.y)-R<s.d/2&&p.z+R>s.front-s.l&&p.z-R<s.front}
function indices(n,max){const step=Math.max(1,Math.ceil(n/max)),a=[];for(let i=0;i<n-1;i+=step)a.push(i);a.push(n-1);return a}
// Face normals derive from the actual mesh; highlights are illustrative lighting.
function metal(a,b,c,out,cut=false,tool=false){
 const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];let len=Math.hypot(...n);if(len<1e-10){n=out;len=Math.hypot(...out)||1}n=n.map(x=>x/len);if(n.reduce((s,x,i)=>s+x*out[i],0)<0)n=n.map(x=>-x);
 return lit(n,cut,tool);
}
function lit([x,y,z],cut=false,tool=false){
 const diffuse=Math.max(0,-.37*x+.59*y+.72*z),rim=Math.max(0,.76*x-.23*y+.61*z);
 const spec=Math.max(0,-.20*x+.34*y+.919*z)**18,stripe=Math.max(0,.16*x+.77*y+.617*z)**9;
 const reflection=(cut ? .18 : .36)*spec;
 const l=.21+.45*diffuse+.19*rim+reflection+.13*stripe;
 const base=tool?[.93,.88,.76]:cut?[.79,.84,.87]:[.70,.77,.83];
 return base.map(c=>clamp(c*l+.25*reflection,0,1));
}
function anglesForMesh(s,N,target,cutLimit){
 const stride=Math.max(1,Math.ceil(s.na/target)),count=Math.ceil(s.na/stride);
 const cut=new Uint8Array(count);
 let cutSpan=0;
 // Keep native angular samples around narrow cuts that can fall between coarse rays.
 for(let i=0;i<count;i++){
  const first=i*stride,end=Math.min(s.na,first+stride);
  for(let j=0;j<N&&!cut[i];j++){
   const row=j*s.na;
   for(let k=first;k<=end;k++){
    if(s.outer[row+k%s.na]>=cutLimit)continue;
    cut[i]=1;
    cutSpan+=end-first;
    break;
   }
  }
 }
 const fineStride=Math.max(1,Math.ceil(cutSpan/count)),angles=[];
 for(let i=0;i<count;i++){
  const first=i*stride,end=Math.min(s.na,first+stride),step=cut[i]?fineStride:stride;
  for(let k=first;k<end;k+=step)angles.push(k);
 }
 return angles;
}
function mesh(s,p,opt,emit){
 const N=Math.min(s.nz,Math.max(2,Math.ceil(opt.shownL/s.dz)));
 const live=opt.quality==="live",zs=indices(N,live?95:145);
 const cutLimit=Math.fround(s.d/2)-.0001,as=anglesForMesh(s,N,live?120:185,cutLimit);
 const A=as.length,rows=[],colors=[],cam=opt.cam,da=TAU/s.na;
 const angular=as.map(k=>{
  const a=k*da+opt.phase,cs=Math.cos(a),sn=Math.sin(a);
  return {cs,sn,plain:lit(cam.direction(cs,sn,0))};
 });
 const coord=j=>j===0?s.front:j===N-1?s.front-opt.shownL:s.front-(j+.5)*s.dz;
 for(const j of zs){
  const z=coord(j),row=j*s.na,front=Math.max(0,j-1),back=Math.min(N-1,j+1);
  rows.push(as.map(k=>cam.stock(s.outer[row+k],k*da,z)));
  colors.push(as.map((k,i)=>{
   const r=s.outer[row+k],{cs,sn,plain}=angular[i];
   if(r>=cutLimit)return plain;
   const left=s.outer[row+(k+s.na-1)%s.na],right=s.outer[row+(k+1)%s.na];
   const slopeA=(right-left)/(2*da*Math.max(1,r));
   const slopeZ=(s.outer[front*s.na+k]-s.outer[back*s.na+k])/((back-front)*s.dz);
   const len=Math.hypot(1,slopeA,slopeZ);
   return lit(cam.direction((cs+slopeA*sn)/len,(sn-slopeA*cs)/len,-slopeZ/len),true);
  }));
 }
 for(let j=0;j<zs.length-1;j++)for(let k=0;k<A;k++){
  const n=(k+1)%A;
  emit(rows[j][k],rows[j+1][k],rows[j+1][n],rows[j][n],
   colors[j][k],colors[j+1][k],colors[j+1][n],colors[j][n]);
 }
 for(const j of [0,zs.length-1]){
  const row=zs[j],z=coord(row),col=j===0?[.65,.73,.79]:[.44,.52,.58];
  const inner=as.map(k=>cam.stock(s.inner[row*s.na+k],k*da,z));
  for(let k=0;k<A;k++){
   const n=(k+1)%A;
   emit(rows[j][k],rows[j][n],inner[n],inner[k],col);
  }
 }
 if(!opt.tool||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(p.y))return;
 const R=opt.tool/2,{center,end}=toolPoints(p,R),Q=32,ring=(x,r,groove=0,helix=0)=>Array.from({length:Q},(_,k)=>{const a=k*TAU/Q,depth=groove*Math.pow(Math.max(0,Math.cos(2*(a-helix))),5),rr=r*(1-depth);return cam.world(x,p.y+rr*Math.cos(a),p.z+rr*Math.sin(a))});
 // Preserve the exact R hemisphere. Flutes on the displayed shaft are cosmetic, not cutter geometry for removal.
 let rings=[];for(let j=0;j<=12;j++){let t=j*Math.PI/24;rings.push(ring(center[0]-R*Math.cos(t),R*Math.sin(t)))}
 const fluteL=Math.min(15,R*3);for(let j=1;j<=16;j++){let f=j/16;rings.push(ring(center[0]+f*fluteL,R,.22*Math.sin(Math.PI*f)**.5,f*Math.PI*1.4))}
 rings.push(ring(end[0],R));
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<Q;k++){const n=(k+1)%Q,t=(k+.5)*TAU/Q,a=rings[j][k],b=rings[j+1][k],c=rings[j+1][n],e=rings[j][n],o=cam.world(p.x,p.y,p.z),r=cam.world(p.x,p.y+Math.cos(t),p.z+Math.sin(t));let out=r.map((x,i)=>x-o[i]);if(j<12){const tip=cam.world(p.x-1,p.y,p.z);out=out.map((x,i)=>x+Math.cos((j+.5)*Math.PI/24)*(tip[i]-o[i]))}emit(a,b,c,e,metal(a,b,c,out,false,true))}
 const cap=cam.world(...end);for(let k=0;k<Q;k++)emit(rings.at(-1)[k],rings.at(-1)[(k+1)%Q],cap,cap,[.66,.56,.39]);
}
let gpu=null,attempted=false;
function getGPU(){if(attempted)return gpu;attempted=true;try{
 const canvas=document.createElement("canvas"),gl=canvas.getContext("webgl",{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:true});if(!gl)return null;
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,"attribute vec3 p; attribute vec3 c; varying vec3 v; void main(){gl_Position=vec4(p,1.0);v=c;}"));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,"precision mediump float; varying vec3 v; void main(){gl_FragColor=vec4(v,1.0);}"));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gpu={canvas,gl,program,buffer:gl.createBuffer(),p:gl.getAttribLocation(program,"p"),c:gl.getAttribLocation(program,"c"),data:new Float32Array(0)};return gpu;
 }catch(_){return null}}
function render(g,w,h,d,s,p,opt){
 const cam=camera(opt.rot,opt.tilt,s.front-opt.shownL/2,opt.phase,opt.orbit),R=s.d/2,shaft=opt.tool?45:0;
 const xExtent=opt.shownL*Math.cos(opt.tilt)/2+(R+shaft)*Math.sin(opt.tilt)+10,yExtent=R+shaft+12;
 const scale=Math.min((w-30)/(2*xExtent),(h-24)/(2*yExtent))*clamp(Number.isFinite(opt.zoom)?opt.zoom:1,.75,2.5),cx=w/2,cy=h*.52;
 const depthExtent=opt.shownL/2+R+shaft+100,params={...opt,cam};
 const G=getGPU();if(G&&!G.gl.isContextLost()){
 try{
 const {gl,canvas}=G,ww=Math.round(w*d),hh=Math.round(h*d);if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh}
 const capacity=6*6*(Math.min(s.nz,147)*Math.min(s.na,187)+1600);if(G.data.length<capacity)G.data=new Float32Array(capacity);let n=0;
 const push=(v,c)=>{if(n+6>G.data.length){const data=new Float32Array(G.data.length*2);data.set(G.data);G.data=data;}G.data[n++]=2*(cx+v[0]*scale)/w-1;G.data[n++]=1-2*(cy-v[1]*scale)/h;G.data[n++]=-clamp(v[2]/depthExtent,-.99,.99);G.data[n++]=c[0];G.data[n++]=c[1];G.data[n++]=c[2]};
 mesh(s,p,params,(a,b,c,e,ca,cb=ca,cc=ca,ce=ca)=>{push(a,ca);push(b,cb);push(c,cc);push(a,ca);push(c,cc);push(e,ce)});
 gl.viewport(0,0,ww,hh);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(G.program);gl.bindBuffer(gl.ARRAY_BUFFER,G.buffer);gl.bufferData(gl.ARRAY_BUFFER,G.data.subarray(0,n),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(G.p);gl.enableVertexAttribArray(G.c);gl.vertexAttribPointer(G.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(G.c,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,n/6);g.drawImage(canvas,0,0,w,h);return "WebGL · depth";
 }catch(_){gpu=null}
 }
 const faces=[];mesh(s,p,params,(a,b,c,e,ca,cb=ca,cc=ca,ce=ca)=>faces.push({v:[a,b,c,e],z:(a[2]+b[2]+c[2]+e[2])/4,col:ca.map((v,i)=>(v+cb[i]+cc[i]+ce[i])/4)}));faces.sort((a,b)=>a.z-b.z);
 for(const f of faces){g.beginPath();g.moveTo(cx+f.v[0][0]*scale,cy-f.v[0][1]*scale);for(let j=1;j<4;j++)g.lineTo(cx+f.v[j][0]*scale,cy-f.v[j][1]*scale);g.closePath();g.fillStyle="rgb("+f.col.map(v=>Math.round(v*255)).join(",")+")";g.fill()}
 return "Canvas · depth approx";
}
const api={camera,orbit,toolPoints,withinBlank,mesh,render,metal};if(typeof module==="object"&&module.exports)module.exports=api;else root.BallView=api;
})(typeof globalThis!=="undefined"?globalThis:this);
