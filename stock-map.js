/* Unwrapped stock radius grid and incremental material diagnostics. */
(function(root){
"use strict";
const TAU=Math.PI*2,rad=Math.PI/180,mod=(x,n)=>((x%n)+n)%n;
function layout(s,shownL,w,h){const N=Math.min(s.nz,Math.max(1,Math.ceil(shownL/s.dz)));return {N,L:N*s.dz,left:42,top:32,width:Math.max(1,w-55),height:Math.max(1,h-67)}}
function grid(s,N,w,h){
 const d=new Float32Array(w*h),R=s.d/2;let max=0;
 // Conservative maximum cut depth of cells covered by each display pixel.
 for(let y=0;y<h;y++){const k0=Math.floor(y*s.na/h),k1=Math.min(s.na,Math.max(k0+1,Math.ceil((y+1)*s.na/h)));
 for(let x=0;x<w;x++){const j0=Math.floor((w-1-x)*N/w),j1=Math.min(N,Math.max(j0+1,Math.ceil((w-x)*N/w)));let m=0;
 for(let j=j0;j<j1;j++)for(let k=k0;k<k1;k++)m=Math.max(m,R-s.outer[j*s.na+k]);d[y*w+x]=m;max=Math.max(max,m);}}
 return {d,max};
}
function cursor(p,s,l){if(!p||![p.x,p.y,p.z,p.c].every(Number.isFinite))return null;const z=p.z,angle=mod(Math.atan2(p.y,p.x)-p.c*rad,TAU)/TAU;return {angle,z,inView:z>=s.front-l.L&&z<=s.front,x:l.left+(z-(s.front-l.L))/l.L*l.width,y:l.top+angle*l.height}}
function label(stats,delta,kind){if(!stats)return "";if(kind==="rapid"||kind==="tool"||kind==="pause")return "Холостой / переход";if(kind!=="cut")return "Нет рабочего движения";if(delta>1e-7)return "Съём за последний шаг";return "Рабочий кадр · нового съёма нет"}
const cache=new WeakMap();
function render(g,w,h,s,p,shownL){
 const l=layout(s,shownL,w,h),W=Math.max(1,Math.min(640,Math.round(l.width))),H=Math.max(1,Math.min(360,Math.round(l.height)));
 const rev=s.stats?.revision;let c=cache.get(s);
 if(rev===undefined||!c||c.rev!==rev||c.W!==W||c.H!==H||c.N!==l.N){
 const {d,max}=grid(s,l.N,W,H),canvas=g.canvas.ownerDocument.createElement("canvas");canvas.width=W;canvas.height=H;const ctx=canvas.getContext("2d"),img=ctx.createImageData(W,H);
 const range=Math.max(1,max);for(let i=0;i<d.length;i++){const v=d[i],t=Math.min(1,v/range),j=i*4;if(v<.0001){img.data[j]=70;img.data[j+1]=87;img.data[j+2]=101}else{img.data[j]=Math.round(51+190*t);img.data[j+1]=Math.round(190-65*t);img.data[j+2]=Math.round(205-160*t)}img.data[j+3]=255}ctx.putImageData(img,0,0);c={rev,W,H,N:l.N,canvas,max};cache.set(s,c);
 }
 g.fillStyle="#111b25";g.fillRect(0,0,w,h);g.fillStyle="#c7dbe5";g.font="11px system-ui";g.fillText("Развёртка 360° · глубина съёма, мм",9,17);
 g.drawImage(c.canvas,l.left,l.top,l.width,l.height);
 g.font="10px system-ui";g.strokeStyle="#c0dce544";g.lineWidth=1;
 for(let i=0;i<=12;i++){const y=l.top+l.height*i/12;g.beginPath();g.moveTo(l.left,y);g.lineTo(l.left+l.width,y);g.stroke();if(i%2===0||i===12){g.fillStyle="#a8bfcb";g.fillText((i*30)+"°",4,y+3)}}
 for(let i=0;i<=4;i++){const x=l.left+l.width*i/4;g.beginPath();g.moveTo(x,l.top);g.lineTo(x,l.top+l.height);g.stroke();g.fillStyle="#a8bfcb";g.textAlign=i===0?"left":i===4?"right":"center";g.fillText((s.front-l.L+l.L*i/4).toFixed(0),x,l.top+l.height+14)}
 g.textAlign="start";g.fillStyle="#a8bfcb";g.fillText("Z, мм",l.left,h-5);
 const pos=cursor(p,s,l);if(pos?.inView){g.strokeStyle="#fff0b9";g.lineWidth=1.5;g.beginPath();g.moveTo(pos.x-6,pos.y);g.lineTo(pos.x+6,pos.y);g.moveTo(pos.x,pos.y-6);g.lineTo(pos.x,pos.y+6);g.stroke()}
 g.textAlign="right";g.fillStyle="#edc587";g.fillText("Макс. "+c.max.toFixed(2)+" мм",w-8,h-5);g.textAlign="start";
}
const api={layout,grid,cursor,label,render};if(typeof module==="object"&&module.exports)module.exports=api;else root.StockMap=api;
})(typeof globalThis!=="undefined"?globalThis:this);
