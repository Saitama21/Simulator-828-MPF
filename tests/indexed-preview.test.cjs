const assert=require('node:assert/strict'),I=require('../indexed-preview.js'),B=require('../ballmill.js');
const p=(x,z,c)=>({x,y:0,z,c,tool:'T5',mode:'mill',feed:100,s1:0,s2:4000,m1:0,m2:3});
const event=(a,b,kind='cut')=>({a,b,path:[[a.x,a.y,a.z,a.c],[b.x,b.y,b.z,b.c]],kind,line:1,seconds:1});
const base=[event(p(157.5,0,10),p(125,-10,10)),event(p(125,-10,10),p(125,-20,15)),event(p(125,-20,15),p(157.5,0,15),'rapid')];
const snap=JSON.stringify(base),v=I.create(base,12,30,260);
assert.equal(v.length,91);assert.equal(v.startOf(1),8);assert.equal(v.at(8).path[0][3],40);assert.equal(v.at(v.startOf(11)+1).path[1][3],345);assert.equal(v.status(v.length).done,12);assert.equal(v.status(3).done,1);assert.equal(v.status(3).transition,true);assert.equal(v.status(8).tooth,1);
for(let t=0;t<11;t++){let s=v.startOf(t);for(let j=3;j<8;j++){let e=v.at(s+j);assert.equal(e.kind,'rapid');assert.equal(e.synthetic,true);assert.deepEqual(v.at(s+j-1).path[1],e.path[0]);}assert.deepEqual(v.at(s+7).path[1],v.at(s+8).path[0]);}
assert.equal(v.timeAt(v.length),12*3+11*32);for(let i=1;i<=v.length;i++)assert.ok(v.timeAt(i)>v.timeAt(i-1));assert.equal(JSON.stringify(base),snap);
const stock=B.createStock(260,50,0,0);for(let i=0;i<v.length;i++)B.cut(stock,v.at(i),{kind:'ball',width:10},0,1);
const j=Math.floor(15/stock.dz);for(let t=0;t<12;t++){const k=Math.round((((-12.5-t*30)%360+360)%360)/360*stock.na)%stock.na;assert.ok(stock.outer[j*stock.na+k]<126)}
assert.ok(B.measure(stock).removed>0);assert.equal(I.create(base,1,30,260).length,3);assert.throws(()=>I.create(base,0,30,260));
console.log('Indexed sequence and twelve-sector accumulated material tests PASS');
