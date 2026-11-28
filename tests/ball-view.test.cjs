const assert=require('node:assert/strict'),V=require('../ball-view.js'),B=require('../ballmill.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b),eq=(a,b)=>a.forEach((v,i)=>near(v,b[i]));
for(let c=0;c<360;c+=30){const phase=c*Math.PI/180,cam=V.camera(.95,.3,-130,phase),p={x:119,y:0,z:-27},t=V.toolPoints(p,5);eq(cam.stock(119,-phase,-27),cam.world(...t.tip));near(t.center[0]-5,p.x);near(t.end[0]-t.center[0],30);const f=cam.world(0,0,0),b=cam.world(0,0,-260);assert.ok(f[0]>b[0]);assert.ok(f[2]>b[2]);const side=V.camera(0,.3,0,0);assert.ok(side.world(130,0,0)[0]<side.world(0,0,0)[0]);}
const s=B.createStock(260,600,0,0),p={x:119,y:0,z:-27};assert.ok(V.withinBlank(s,p,5));assert.equal(V.withinBlank(s,{...p,x:157.5},5),false);assert.equal(V.withinBlank(s,{...p,z:20},5),false);
let n=0;V.mesh(s,p,{shownL:260,phase:0,rot:.95,cam:V.camera(.95,.3,-130,0),tool:10},(...v)=>{for(const p of v.slice(0,4))assert.ok(p.every(Number.isFinite));n++});assert.ok(n>1000);
const calls={n:0};const g={beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){calls.n++}};assert.equal(V.render(g,500,300,1,s,p,{shownL:260,phase:0,rot:.95,tilt:.3,tool:10}),'Canvas · depth approx');assert.ok(calls.n>1000);
console.log('Camera, stock/tool registration, mesh and fallback tests PASS');

const viewPoint=(dx,dy)=>V.camera(0,0,0,0,V.orbit(null,dx,dy,300)).world(10,0,0);
assert.ok(viewPoint(40,0)[0]>0&&viewPoint(-40,0)[0]<0);
assert.ok(viewPoint(0,40)[1]<0&&viewPoint(0,-40)[1]>0);
const turned=V.orbit(null,80,50,300);
const restored=V.orbit(turned,-80,-50,300);
eq(V.camera(0,0,0,0,restored).world(10,20,30),[30,20,10]);
