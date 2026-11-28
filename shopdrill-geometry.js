/* Geometric preview only: no Siemens internal cycle argument semantics are assumed. */
(function(root){
"use strict";
const TAU=Math.PI*2,rad=Math.PI/180,EPS=1e-8,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k), scale=(a,k)=>a.map(x=>x*k);
function finite(n,label){if(typeof n!=="number"||!Number.isFinite(n))throw Error("Укажи "+label);return n}
function between(n,lo,hi,label){finite(n,label);if(n<lo||n>hi)throw Error(label+": допустимо "+lo+"…"+hi);return n}
function pairs(plan){const out=[];for(let i=0;i<plan.calls.length-1;i++){const a=plan.calls[i],b=plan.calls[i+1];if(a.name==="F_DR"&&["F_PS_ROW","F_PS_CIR"].includes(b.name))out.push({drill:a,pattern:b});}return out}
function blank(stock){const R=between(stock.diameter,.1,1000,"Ø заготовки")/2,L=between(stock.length,.1,5000,"длина"),front=between(stock.front,-10000,10000,"Z торца"),bore=between(stock.bore,0,2*R-EPS,"Ø отверстия")/2;return {R,L,front,back:front-L,bore,holes:[]}}
function build(stock,rows){
const R=between(stock.diameter,.1,1000,"Ø заготовки")/2,L=between(stock.length,.1,5000,"длина"),front=between(stock.front,-10000,10000,"Z торца"),bore=between(stock.bore,0,2*R-EPS,"Ø отверстия")/2,back=front-L;
if(!Array.isArray(rows)||!rows.length)throw Error("Нет подтверждённых операций");
const holes=[];for(const row of rows){
const count=between(row.count,1,1000,"число позиций");if(!Number.isInteger(count)||holes.length+count>1000)throw Error("До 1000 отверстий на предпросмотр");
const h=between(row.diameter,.01,2*R,"Ø сверла")/2,depth=between(row.depth,.001,Math.max(L,2*R)*2,"глубина");
const a=between(row.a,-10000,10000,"начальная координата 1"),b=between(row.b,-10000,10000,"начальная координата 2"),da=between(row.da,-10000,10000,"шаг 1"),db=between(row.db,-10000,10000,"шаг 2");
for(let i=0;i<count;i++){let o,u,A=a+da*i,B=b+db*i;
switch(row.mode){
case "radial":{const t=B*rad;if(A<back-EPS||A>front+EPS)throw Error("Ряд "+row.line+": Z="+A+" вне заготовки");o=[R*Math.cos(t),R*Math.sin(t),A];u=[-Math.cos(t),-Math.sin(t),0];break}
case "sideY":{const t=B*rad,ref=between(row.xref,.001,1000,"X опорная (радиальная)"),off=between(row.yoff,-R+EPS,R-EPS,"Y смещение");if(A<back-EPS||A>front+EPS)throw Error("Ряд "+row.line+": Z вне заготовки");o=[ref*Math.cos(t)-off*Math.sin(t),ref*Math.sin(t)+off*Math.cos(t),A];u=[-Math.cos(t),-Math.sin(t),0];break}
case "face":if(Math.hypot(A,B)>R+EPS)throw Error("Ряд "+row.line+": центр за торцом");o=[A,B,front];u=[0,0,-1];break;
case "faceCircle":{const t=B*rad;if(A<0||A>R+EPS)throw Error("Ряд "+row.line+": радиус окружности вне заготовки");o=[A*Math.cos(t),A*Math.sin(t),front];u=[0,0,-1];break}
default:throw Error("Подтверди плоскость обработки");
}
holes.push({o,u,r:h,depth,line:row.line,tool:row.tool||"—",index:i+1,mode:row.mode});
}}
return {R,L,front,back,bore,holes};
}
// Ray intersection with a finite solid cylinder of arbitrary axis.
function interval(p,d,o,u,r,length){const q=add(p,o,-1),v=dot(q,u),w=dot(d,u),a=add(q,u,-v),b=add(d,u,-w),A=dot(b,b),B=dot(a,b),C=dot(a,a)-r*r;let lo=-Infinity,hi=Infinity;if(A<EPS){if(C>0)return null}else{let D=B*B-A*C;if(D<0)return null;let s=Math.sqrt(Math.max(0,D));lo=(-B-s)/A;hi=(-B+s)/A}
if(Math.abs(w)<EPS){if(v<0||v>length)return null}else{const t0=-v/w,t1=(length-v)/w;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1))}
return hi-lo>EPS?[lo,hi]:null;
}
function cutDepth(h,i,pos){const f=clamp(pos-i,0,1);return h.depth*clamp((f-.2)/.6,0,1)}
function removals(model,pos){const out=[];if(model.bore>0)out.push({o:[0,0,model.back],u:[0,0,1],r:model.bore,length:model.L});for(let i=0;i<Math.min(model.holes.length,Math.ceil(pos));i++){const h=model.holes[i],d=cutDepth(h,i,pos);if(d>EPS)out.push({o:h.o,u:h.u,r:h.r,length:d})}return out}
function inCylinder(p,c){const q=add(p,c.o,-1),v=dot(q,c.u);return v>=-EPS&&v<=c.length+EPS&&dot(q,q)-v*v<=c.r*c.r+EPS}
function stockCylinder(m){return {o:[0,0,m.back],u:[0,0,1],r:m.R,length:m.L}}
function material(m,p,pos){return inCylinder(p,stockCylinder(m))&&!removals(m,pos).some(c=>inCylinder(p,c))}
function firstHit(p,d,stock,cuts){const s=interval(p,d,stock.o,stock.u,stock.r,stock.length);if(!s)return null;let t=s[0],surface=stock;const spans=[];for(const c of cuts){let h=interval(p,d,c.o,c.u,c.r,c.length);if(h&&h[1]>s[0]&&h[0]<s[1])spans.push([h[0],h[1],c]);}spans.sort((a,b)=>a[0]-b[0]);for(const [lo,hi,c] of spans){if(lo>t+EPS)break;if(hi>t){t=hi;surface=c}if(t>=s[1]-EPS)return null}return {t,surface,inside:surface!==stock}}
function normal(p,c){const q=add(p,c.o,-1),v=dot(q,c.u);if(Math.abs(v)<1e-5)return scale(c.u,-1);if(Math.abs(v-c.length)<1e-5)return c.u;const a=add(q,c.u,-v),n=Math.hypot(...a);return n>EPS?scale(a,1/n):c.u}
function render(ctx,W,H,m,pos,angle=0,section=false,drawTool=true,marks=[]){
const w=Math.max(32,Math.min(270,Math.round(W*.72))),h=Math.max(28,Math.min(175,Math.round(H*.72))),image=ctx.createImageData(w,h),s=stockCylinder(m),cuts=removals(m,pos),az=angle*rad,tilt=section?0:.34,ct=Math.cos(tilt),st=Math.sin(tilt),u=[-Math.cos(az)*st,-Math.sin(az)*st,ct],v=[-Math.sin(az),Math.cos(az),0],d=[-Math.cos(az)*ct,-Math.sin(az)*ct,-st],center=[0,0,(m.front+m.back)/2],span=m.L*ct+2*m.R*Math.abs(st),ppu=Math.min((w-20)/Math.max(span,1),(h-20)/(2*m.R)),eye=3*(m.L+2*m.R);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w+x)*4;let p=add(add(center,u,(x-w/2)/ppu),v,(h/2-y)/ppu);let color=null;
if(section){if(inCylinder(p,s)&&!cuts.some(c=>inCylinder(p,c)))color=[130,167,177]}
else{p=add(p,d,-eye);const hit=firstHit(p,d,s,cuts);if(hit){const pt=add(p,d,hit.t),n=normal(pt,hit.surface),light=clamp(.25+.65*Math.abs(dot(n,scale(d,-1)))+.10*dot(n,v),.16,1);color=hit.inside?[Math.round(45*light),Math.round(150*light),Math.round(151*light)]:[Math.round(152*light),Math.round(182*light),Math.round(198*light)]}}
if(color){image.data[j]=color[0];image.data[j+1]=color[1];image.data[j+2]=color[2];image.data[j+3]=255}}
const scratch=ctx.canvas.ownerDocument.createElement("canvas");scratch.width=w;scratch.height=h;scratch.getContext("2d").putImageData(image,0,0);ctx.clearRect(0,0,W,H);ctx.fillStyle="#152632";ctx.fillRect(0,0,W,H);ctx.drawImage(scratch,0,0,W,H);
const project=p=>{const q=add(p,center,-1);return [(w/2+dot(q,u)*ppu)*W/w,(h/2-dot(q,v)*ppu)*H/h]};
if(!section&&marks.length){ctx.fillStyle="#73dfe3";for(const mark of marks){const t=mark.c*rad,rx=Math.sqrt(Math.max(0,m.R*m.R-mark.y*mark.y)),p=[rx*Math.cos(t)-mark.y*Math.sin(t),rx*Math.sin(t)+mark.y*Math.cos(t),mark.z];if(dot([p[0],p[1],0],d)>0)continue;const q=project(p);ctx.beginPath();ctx.arc(...q,2.5,0,TAU);ctx.fill()}}
if(drawTool&&pos<m.holes.length){const i=Math.floor(pos),hole=m.holes[i],f=pos-i,clear=Math.max(2,hole.r),travel=f<.2?-clear*(1-f/.2):f<.8?hole.depth*(f-.2)/.6:hole.depth-(hole.depth+clear)*(f-.8)/.2;const tip=add(hole.o,hole.u,travel),tail=add(tip,hole.u,-Math.max(5,hole.r*3)),a=project(tip),b=project(tail);ctx.strokeStyle="#eebd76";ctx.lineWidth=Math.max(2,Math.min(12,hole.r*ppu*W/w));ctx.beginPath();ctx.moveTo(...b);ctx.lineTo(...a);ctx.stroke();ctx.fillStyle="#ffe4a3";ctx.beginPath();ctx.arc(...a,3,0,TAU);ctx.fill()}
ctx.fillStyle="#d2e5eb";ctx.font="11px system-ui";ctx.fillText(section?"Сечение через ось · угол C "+Math.round(angle)+"°":"Объёмный геометрический предпросмотр",10,16);ctx.fillText("Ø "+(m.R*2)+" · L "+m.L+" мм",10,H-8);
}
const api={pairs,blank,build,interval,cutDepth,removals,material,firstHit,stockCylinder,render};if(typeof module==="object"&&module.exports)module.exports=api;else root.ShopDrillGeometry=api;
})(typeof globalThis!=="undefined"?globalThis:this);
