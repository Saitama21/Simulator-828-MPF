const assert=require('node:assert/strict'),V=require('../ball-view.js'),B=require('../ballmill.js');
const s=B.createStock(260,600,0,0),p={x:119,y:0,z:-27,c:0};
const cam=V.camera(.95,.3,-130,0);
let n=0,live=0;V.mesh(s,p,{shownL:260,phase:0,rot:.95,cam,tool:10,quality:'detail'},(a,b,c,d,col)=>{for(const q of [a,b,c,d])assert.ok(q.every(Number.isFinite));assert.ok(col.every(x=>Number.isFinite(x)&&x>=0&&x<=1));n++});
V.mesh(s,p,{shownL:260,phase:0,rot:.95,cam,tool:10,quality:'live'},()=>live++);assert.ok(n>live&&live>1000);
let first=null;const g={beginPath(){},moveTo(x,y){if(!first)first=[x,y]},lineTo(){},closePath(){},fill(){}};
V.render(g,500,300,1,s,p,{shownL:260,phase:0,rot:.95,tilt:.3,tool:10,zoom:1,quality:'live'});const a=first;first=null;
V.render(g,500,300,1,s,p,{shownL:260,phase:0,rot:.95,tilt:.3,tool:10,zoom:2,quality:'live'});assert.ok(Math.abs(first[0]-250)>Math.abs(a[0]-250));assert.equal(B.measure(s).removed,0);
assert.equal(V.toolPoints(p,5).center[0],124);

// This shallow groove lies between the old live mesh's angular rays (0 and 7).
const ray=3,angle=ray*2*Math.PI/s.na,c=-360*ray/s.na;
B.sweep(s,[129.96,0,-20,c],[129.96,0,-180,c],5);
const before=s.outer.slice(),metrics={...s.stats};
const level=V.camera(0,0,-130,0);
let found=false,interpolated=false;
V.mesh(s,p,{shownL:260,phase:0,cam:level,quality:'live'},(a,b,c,d,ca,cb,cc,cd)=>{
 if(!cd)return;
 for(const v of [a,b,c,d]){
  if(Math.abs(Math.atan2(v[1],v[2])-angle)<1e-8&&Math.hypot(v[1],v[2])<129.98)found=true;
 }
 if(ca!==cd&&ca.some((v,i)=>v!==cd[i]))interpolated=true;
});
assert.ok(found,'live mesh retains a cut between coarse angular rays');
assert.ok(interpolated,'neighboring vertices can carry different lighting');
assert.deepEqual(s.outer,before);
assert.deepEqual(s.stats,metrics);
console.log('Metal mesh, narrow groove, interpolated shading, zoom and unchanged material PASS');
