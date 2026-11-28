/* Shared orthographic camera and depth-tested D10R5 view. */
(function(root){
"use strict";
const TAU=2*Math.PI,rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function camera(rot,tilt,mid,phase){
 const cr=Math.cos(rot),sr=Math.sin(rot),ct=Math.cos(tilt),st=Math.sin(tilt);
 function world(x,y,z){const q=x*cr-y*sr,v=x*sr+y*cr,a=z-mid;return [a*ct-q*st,v,a*st+q*ct]}
 function stock(r,a,z){a+=phase;return world(r*Math.cos(a),r*Math.sin(a),z)}
 return {world,stock};
}
function toolPoints(p,R){return {tip:[p.x,p.y,p.z],center:[p.x+R,p.y,p.z],end:[p.x+R+30,p.y,p.z]}}
function withinBlank(s,p,R){if(![p.x,p.y,p.z,R].every(Number.isFinite))return false;return Math.hypot(p.x+R,p.y)-R<s.d/2&&p.z+R>s.front-s.l&&p.z-R<s.front}
function indices(n,max){const step=Math.max(1,Math.ceil(n/max)),a=[];for(let i=0;i<n-1;i+=step)a.push(i);a.push(n-1);return a}
function mesh(s,p,opt,emit){
 const N=Math.min(s.nz,Math.max(2,Math.ceil(opt.shownL/s.dz))),zs=indices(N,145),as=[];const stride=Math.max(1,Math.ceil(s.na/185));for(let k=0;k<s.na;k+=stride)as.push(k);const A=as.length,rows=[],cam=opt.cam;
 const coord=j=>j===0?s.front:j===N-1?s.front-opt.shownL:s.front-(j+.5)*s.dz;
 for(const j of zs){const z=coord(j);rows.push(as.map(k=>cam.stock(s.outer[j*s.na+k],k*TAU/s.na,z)))}
 const shade=(t,hit)=>{const l=.53+.40*Math.max(0,Math.cos(t-.8))+.07*Math.max(0,Math.sin(t));return hit?[.44*l,.77*l,.82*l]:[.72*l,.82*l,.89*l]};
 for(let j=0;j<zs.length-1;j++)for(let k=0;k<A;k++){
 const n=(k+1)%A,q=as[k],q2=as[n],r0=zs[j]*s.na,r1=zs[j+1]*s.na;
 const hit=Math.min(s.outer[r0+q],s.outer[r0+q2],s.outer[r1+q],s.outer[r1+q2])<s.d/2-.02;
 const t=(q+(n===0?s.na:q2))/2*TAU/s.na+opt.phase+opt.rot;
 emit(rows[j][k],rows[j+1][k],rows[j+1][n],rows[j][n],shade(t,hit));
 }
 for(const j of [0,zs.length-1]){const row=zs[j],z=coord(row),col=j===0?[.65,.73,.79]:[.44,.52,.58];for(let k=0;k<A;k++){
 const n=(k+1)%A,q=as[k],q2=as[n],a=cam.stock(s.inner[row*s.na+q],q*TAU/s.na,z),b=cam.stock(s.inner[row*s.na+q2],q2*TAU/s.na,z);
 emit(rows[j][k],rows[j][n],b,a,col);
 if(s.inner[row*s.na+q]>0&&j===0){/* annular end face retained */}
 }}
 if(!opt.tool||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(p.y))return;
 const R=opt.tool/2,{center,end}=toolPoints(p,R),Q=24,ring=(x,r)=>Array.from({length:Q},(_,k)=>cam.world(x,p.y+r*Math.cos(k*TAU/Q),p.z+r*Math.sin(k*TAU/Q)));
 let rings=[];for(let j=0;j<=10;j++){let t=j*Math.PI/20;rings.push(ring(center[0]-R*Math.cos(t),R*Math.sin(t)))}rings.push(ring(center[0]+Math.min(15,R*3),R),ring(end[0],R));
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<Q;k++){const n=(k+1)%Q,t=(k+.5)*TAU/Q,l=.64+.32*Math.max(0,Math.cos(t-opt.rot));const col=j<10?[.98*l,.83*l,.49*l]:[.88*l,.78*l,.56*l];emit(rings[j][k],rings[j+1][k],rings[j+1][n],rings[j][n],col)}
 const cap=cam.world(...end);for(let k=0;k<Q;k++)emit(rings.at(-1)[k],rings.at(-1)[(k+1)%Q],cap,cap,[.66,.56,.39]);
}
let gpu=null,attempted=false;
function getGPU(){if(attempted)return gpu;attempted=true;try{
 const canvas=document.createElement("canvas"),gl=canvas.getContext("webgl",{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:true});if(!gl)return null;
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,"attribute vec3 p; attribute vec3 c; varying vec3 v; void main(){gl_Position=vec4(p,1.0);v=c;}"));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,"precision mediump float; varying vec3 v; void main(){gl_FragColor=vec4(v,1.0);}"));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gpu={canvas,gl,program,buffer:gl.createBuffer(),p:gl.getAttribLocation(program,"p"),c:gl.getAttribLocation(program,"c"),data:new Float32Array(0)};return gpu;
 }catch(_){return null}}
function render(g,w,h,d,s,p,opt){
 const cam=camera(opt.rot,opt.tilt,s.front-opt.shownL/2,opt.phase),R=s.d/2,shaft=opt.tool?45:0;
 const xExtent=opt.shownL*Math.cos(opt.tilt)/2+(R+shaft)*Math.sin(opt.tilt)+10,yExtent=R+shaft+12;
 const scale=Math.min((w-30)/(2*xExtent),(h-24)/(2*yExtent)),cx=w/2,cy=h*.52;
 const depthExtent=opt.shownL/2+R+shaft+100,params={...opt,cam};
 const G=getGPU();if(G&&!G.gl.isContextLost()){
 try{
 const {gl,canvas}=G,ww=Math.round(w*d),hh=Math.round(h*d);if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh}
 const capacity=6*6*(Math.min(s.nz,147)*Math.min(s.na,187)+1000);if(G.data.length<capacity)G.data=new Float32Array(capacity);let n=0;
 const push=(v,c)=>{if(n+6>G.data.length)throw Error("mesh capacity");G.data[n++]=2*(cx+v[0]*scale)/w-1;G.data[n++]=1-2*(cy-v[1]*scale)/h;G.data[n++]=-clamp(v[2]/depthExtent,-.99,.99);G.data[n++]=c[0];G.data[n++]=c[1];G.data[n++]=c[2]};
 mesh(s,p,params,(a,b,c,e,col)=>{push(a,col);push(b,col);push(c,col);push(a,col);push(c,col);push(e,col)});
 gl.viewport(0,0,ww,hh);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(G.program);gl.bindBuffer(gl.ARRAY_BUFFER,G.buffer);gl.bufferData(gl.ARRAY_BUFFER,G.data.subarray(0,n),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(G.p);gl.enableVertexAttribArray(G.c);gl.vertexAttribPointer(G.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(G.c,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,n/6);g.drawImage(canvas,0,0,w,h);return "WebGL · depth";
 }catch(_){gpu=null}
 }
 const faces=[];mesh(s,p,params,(a,b,c,e,col)=>faces.push({v:[a,b,c,e],z:(a[2]+b[2]+c[2]+e[2])/4,col}));faces.sort((a,b)=>a.z-b.z);
 for(const f of faces){g.beginPath();g.moveTo(cx+f.v[0][0]*scale,cy-f.v[0][1]*scale);for(let j=1;j<4;j++)g.lineTo(cx+f.v[j][0]*scale,cy-f.v[j][1]*scale);g.closePath();g.fillStyle="rgb("+f.col.map(v=>Math.round(v*255)).join(",")+")";g.fill()}
 return "Canvas · depth approx";
}
const api={camera,toolPoints,withinBlank,mesh,render};if(typeof module==="object"&&module.exports)module.exports=api;else root.BallView=api;
})(typeof globalThis!=="undefined"?globalThis:this);
