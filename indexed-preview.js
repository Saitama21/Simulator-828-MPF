/* Virtual indexed preview, no change to original NC. */
(function(root){
"use strict";
const finite=p=>p&&[p.x,p.y,p.z,p.c].every(Number.isFinite);
const shiftState=(p,c,f)=>({...p,x:p.x??f?.x??null,z:p.z??f?.z??null,c:(!finite(p)&&f?f.c:p.c)+c});
function create(events,count,step,diameter){
 if(!Array.isArray(events)||!events.length||!Number.isInteger(count)||count<1||count>24||!Number.isFinite(step)||Math.abs(step)>360||!Number.isFinite(diameter)||diameter<=0)throw Error("Некорректные параметры повторов");
 let first=null,last=null;for(const e of events){if(!first)first=finite(e.a)?e.a:finite(e.b)?e.b:null;if(finite(e.b))last=e.b}
 if(!first||!last)throw Error("Нет полной позиции X/Y/Z/C");
 const N=events.length,period=N+5,length=count*N+(count-1)*5;
 const base=new Float64Array(N+1);for(let i=0;i<N;i++){if(!(events[i].seconds>0)||!Number.isFinite(events[i].seconds))throw Error("Некорректное время кадра");base[i+1]=base[i]+events[i].seconds}
 const dur=[1,8,12,8,3],offset=[0,1,9,21,29,32],cutTime=base[N],cycle=cutTime+32,total=count*cutTime+(count-1)*32,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function index(i){i=clamp(Math.floor(i),0,length-1);const tooth=Math.min(count-1,Math.floor(i/period));return {tooth,j:i-tooth*period,shift:tooth*step}}
 function at(i){const {tooth,j,shift}=index(i);if(j<N){const e=events[j];if(!tooth)return e;return {...e,a:shiftState(e.a,shift,first),b:shiftState(e.b,shift,first),path:e.path.map(p=>[p[0],p[1],p[2],p[3]+shift])}}
 const old=shiftState(last,shift),next=shiftState(first,shift+step),safe=Math.max(diameter/2+20,old.x,next.x),retracted={...old,x:safe},returned={...retracted,c:first.c+shift},indexed={...returned,c:next.c},positioned={...indexed,y:next.y,z:next.z},points=[old,retracted,returned,indexed,positioned,next],k=j-N,a=points[k],b=points[k+1];
 return {a,b,path:[[a.x,a.y,a.z,a.c],[b.x,b.y,b.z,b.c]],kind:"rapid",seconds:dur[k],line:events.at(-1).line,synthetic:true,stage:["Условный отвод X","Условный возврат C","Условная индексация C","Условный возврат Z/Y","Условный подвод"][k]};}
 function timeAt(pos){pos=clamp(pos,0,length);if(pos===length)return total;const {tooth,j}=index(pos),f=pos-Math.floor(pos);if(j<N)return tooth*cycle+base[j]+f*(base[j+1]-base[j]);const k=j-N;return tooth*cycle+cutTime+offset[k]+f*dur[k]}
 function status(pos){pos=clamp(pos,0,length);if(pos===length)return {tooth:count-1,done:count,transition:false};const {tooth,j}=index(pos);return {tooth,done:tooth+(j>=N?1:0),transition:j>=N}}
 return {length,count,step,N,period,total,at,timeAt,status,startOf:t=>clamp(Math.floor(t),0,count-1)*period};
}
const api={create};if(typeof module==="object"&&module.exports)module.exports=api;else root.IndexedPreview=api;
})(typeof globalThis!=="undefined"?globalThis:this);
