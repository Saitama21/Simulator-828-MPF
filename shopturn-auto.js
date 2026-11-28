/* Empirical preview profile for observed Siemens 4.95 export family.
   NOT a certified cycle decoder. No machine program is emitted. */
(function(root){
"use strict";
const n=x=>typeof x==="number"&&Number.isFinite(x);
function stock(plan){
 const h=plan.calls.find(x=>x.name==="F_HEAD"),a=h?.args||[];
 if(![80216063,348651519].includes(a[0])||a[3]!==null||!n(a[1])||!n(a[2])||!n(a[4])||a[1]<=0||a[1]>1000||a[4]>=a[2]||a[2]-a[4]>5000)return null;
 return {diameter:a[1],front:a[2],length:a[2]-a[4],bore:0,back:a[4],workEnd:n(a[18])?a[18]:null,line:h.line};
}
function decode(plan){
 const s=stock(plan);if(!s||plan.errors.length)return null;
 const calls=plan.calls;if(calls[0]?.name!=="F_HEAD"||calls.at(-1)?.name!=="F_END"||(calls.length-2)%2)return null;
 // Reject mixed NC, repeated machining and additional instructions.
 const callLines=new Set(calls.map(c=>c.line));
 if(plan.lines.some((l,i)=>!callLines.has(i+1)&&!(/^\s*(?:;.*|M30(?:\s*;.*)?)?$/i.test(l))))return null;
 const rows=[];
 for(let i=1;i<calls.length-1;i+=2){
 const d=calls[i],p=calls[i+1],a=d.args,b=p.args;
 if(d.name!=="F_DR"||p.name!=="F_PS_ROW"||a.length!==16||b.length!==18||
 a[0]!==1||a[1]!==0||a[2]!==0||typeof a[3]!=="string"||!a[3]||a[4]!==""||
 a[5]!==1||a[7]!==3||a[9]!==1||a[10]!==100001||a[12]!==91||a[14]!==1||a[15]!==8||
 !n(a[11])||a[11]<=0||
 b[0]!==1||b[1]!==0||b[2]!==0||b[3]!==1||b[6]!==90||b[8]!==90||b[10]!==90||b[11]!==90||
 b[14]!==0||b[15]!==null||b[17]!==1||!n(b[16])||
 ![b[4],b[5],b[7],b[9],b[12],b[13]].every(n)||b[5]<=0||Math.abs(b[7])>=s.diameter/2||
 !Number.isInteger(b[13])||b[13]<1||b[13]>100||b[13]>1&&b[12]===0)return null;
 const last=b[9]+b[12]*(b[13]-1);
 if(Math.max(b[9],last)>s.front||Math.min(b[9],last)<s.back)return null;
 rows.push({mode:"sideY",count:b[13],depth:a[11],a:b[9],b:b[4],da:b[12],db:0,xref:b[5],yoff:b[7],line:p.line,tool:a[3],extra:b[16]});
 }
 if(!rows.length||rows.reduce((v,r)=>v+r.count,0)>1000)return null;
 return {stock:s,rows,tools:[...new Set(rows.map(r=>r.tool))],count:rows.reduce((v,r)=>v+r.count,0)};
}
const api={stock,decode};if(typeof module==="object"&&module.exports)module.exports=api;else root.ShopTurnAuto=api;
})(typeof globalThis!=="undefined"?globalThis:this);
